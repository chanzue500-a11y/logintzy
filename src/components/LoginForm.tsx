import { FormEvent, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { useBearImages } from '../hooks/useBearImages';
import { useBearAnimation } from '../hooks/useBearAnimation';
import BearAvatar from './BearAvatar';
import Input from './Input';
import { waitForMinimumAuthTransition } from '../lib/authTiming';
import { getSupabaseClient, setRememberMePreference } from '../lib/supabase';
import EyeIconSrc from '/src/assets/icons/eye_on.svg';
import EyeOffIconSrc from '/src/assets/icons/eye_off.svg';
import GoogleIconSrc from '/src/assets/icons/google.svg';

const MAX_GMAIL_LENGTH = 40;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 12;

const isValidGmailAddress = (email: string) => {
  const normalizedEmail = email.trim();
  return normalizedEmail.length <= MAX_GMAIL_LENGTH && /^[^\s@]+@gmail\.com$/i.test(normalizedEmail);
};

const isValidPasswordLength = (password: string) =>
  password.length >= MIN_PASSWORD_LENGTH && password.length <= MAX_PASSWORD_LENGTH;
const isInvalidCredentialsError = (error: unknown) =>
  (typeof error === 'object'
    && error !== null
    && 'code' in error
    && error.code === 'invalid_credentials')
  || (error instanceof Error && error.message === 'Invalid login credentials');
const isInvalidOtpError = (error: unknown) =>
  typeof error === 'object'
  && error !== null
  && 'message' in error
  && typeof error.message === 'string'
  && /token has expired or is invalid/i.test(error.message);

let authAudioContext: AudioContext | null = null;

const prepareAuthSound = (onReady?: () => void) => {
  if (typeof window === 'undefined' || typeof window.AudioContext !== 'function') {
    return;
  }

  try {
    authAudioContext ??= new window.AudioContext();
    const ready = authAudioContext.state === 'suspended'
      ? authAudioContext.resume()
      : Promise.resolve();
    void ready
      .then(() => onReady?.())
      .catch((error: unknown) => {
        console.warn('Could not enable the authentication sound.', error);
      });
  } catch (error) {
    console.warn('Could not initialize the authentication sound.', error);
  }
};

const playAuthSound = () => {
  const context = authAudioContext;
  if (!context || context.state !== 'running') {
    return;
  }

  try {
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(587.33, now);
    oscillator.frequency.linearRampToValueAtTime(783.99, now + 0.12);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.33);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  } catch (error) {
    console.warn('Could not play the authentication sound.', error);
  }
};

const playSwitchSound = () => {
  const context = authAudioContext;
  if (!context || context.state !== 'running') {
    return;
  }

  try {
    const now = context.currentTime;
    const duration = 0.07;
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(900, now);
    oscillator.frequency.exponentialRampToValueAtTime(520, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.035, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  } catch (error) {
    console.warn('Could not play the tab-switch sound.', error);
  }
};

interface LoginFormProps {
  onAuthenticated: (user: User) => void;
}

export default function LoginForm({ onAuthenticated }: LoginFormProps) {
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState({ email: '', password: '' });
  const [profileValues, setProfileValues] = useState({
    firstName: '',
    lastName: '',
  });
  const [activeRegisterField, setActiveRegisterField] = useState<'firstName' | 'lastName' | 'email'>('firstName');
  const [registrationEmail, setRegistrationEmail] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [registerStep, setRegisterStep] = useState<'details' | 'otp'>('details');
  const [forgotStep, setForgotStep] = useState<'email' | 'otp' | 'reset' | null>(null);
  const [otp, setOtp] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [confirmPasswordFocused, setConfirmPasswordFocused] = useState(false);
  const [legalDocument, setLegalDocument] = useState<'terms' | 'privacy' | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [authMessage, setAuthMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const legalCloseButtonRef = useRef<HTMLButtonElement>(null);

  const { watchBearImages, hideBearImages, peakBearImages } =
    useBearImages();
  const isOtpStep = forgotStep === 'otp'
    || (activeTab === 'register' && registerStep === 'otp');
  const isRegisterNameField = activeTab === 'register'
    && registerStep === 'details'
    && activeRegisterField !== 'email';
  const watchTextLength = isOtpStep
    ? otp.length
    : forgotStep === 'email'
      ? resetEmail.length
      : activeTab === 'register'
        ? activeRegisterField === 'firstName'
          ? profileValues.firstName.length
          : activeRegisterField === 'lastName'
            ? profileValues.lastName.length
            : registrationEmail.length
        : values.email.length;
  const {
    currentBearImage,
    setCurrentFocus,
  } = useBearAnimation({
    watchBearImages,
    hideBearImages,
    peakBearImages,
    textLength: watchTextLength,
    watchImageOffset: isOtpStep
      ? 10
      : activeTab === 'register' && activeRegisterField === 'lastName' ? 12 : 0,
    watchProgressLength: isOtpStep
      ? 6
      : isRegisterNameField ? 25 : MAX_GMAIL_LENGTH,
    showPassword: confirmPasswordFocused ? showConfirmPassword : showPassword,
  });
  const showSuccessMessage = (text: string) => {
    setAuthMessage({ type: 'success', text });
    playAuthSound();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
  };

  const togglePassword = () => {
    setConfirmPasswordFocused(false);
    setCurrentFocus('PASSWORD');
    setShowPassword((prev) => !prev);
  };

  const toggleConfirmPassword = () => {
    setConfirmPasswordFocused(true);
    setCurrentFocus('PASSWORD');
    setShowConfirmPassword((prev) => !prev);
  };

  useEffect(() => {
    if (!legalDocument) {
      return;
    }

    const previousFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    legalCloseButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLegalDocument(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [legalDocument]);

  const switchTab = (tab: 'login' | 'register') => {
    if (isLoading) {
      return;
    }

    if (tab !== activeTab) {
      prepareAuthSound(playSwitchSound);
    }

    setActiveTab(tab);
    setRegisterStep('details');
    setForgotStep(null);
    setOtp('');
    setConfirmPassword('');
    setValues({ email: '', password: '' });
    setProfileValues({ firstName: '', lastName: '' });
    setActiveRegisterField('firstName');
    setRegistrationEmail('');
    setResetEmail('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setConfirmPasswordFocused(false);
    setCurrentFocus('EMAIL');
    setAuthMessage(null);
  };

  const handleGoogleSignIn = async () => {
    if (isLoading) return;

    const startedAt = Date.now();
    setIsLoading(true);
    setAuthMessage(null);
    try {
      await waitForMinimumAuthTransition(startedAt);
      const { error } = await getSupabaseClient().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error) throw error;
    } catch (error) {
      setAuthMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not sign in with Google.',
      });
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (isLoading) {
      return;
    }

    prepareAuthSound();
    setAuthMessage(null);

    try {
      const supabase = getSupabaseClient();

      if (forgotStep === 'email') {
        if (!resetEmail.trim()) {
          setAuthMessage({ type: 'error', text: 'Enter your email address to reset your password.' });
          emailRef.current?.focus();
          return;
        }
        if (!isValidGmailAddress(resetEmail)) {
          setAuthMessage({ type: 'error', text: 'Please enter a valid Email address.' });
          emailRef.current?.focus();
          return;
        }

        setIsLoading(true);
        const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim());
        if (error) throw error;

        setForgotStep('otp');
        setOtp('');
        showSuccessMessage(
          'If an account exists for this email, we’ll send a password reset code. Please check your inbox and spam folder.',
        );
        return;
      }

      if (forgotStep === 'otp') {
        if (otp.length !== 6) {
          setAuthMessage({ type: 'error', text: 'Enter the six-digit code from your email.' });
          return;
        }

        setIsLoading(true);
        const { error } = await supabase.auth.verifyOtp({
          email: resetEmail.trim(),
          token: otp,
          type: 'recovery',
        });
        if (error) throw error;

        setForgotStep('reset');
        setCurrentFocus('PASSWORD');
        showSuccessMessage('Email verified. You can now choose a new password.');
        return;
      }

      if (forgotStep === 'reset') {
        if (!isValidPasswordLength(values.password)) {
          setAuthMessage({ type: 'error', text: 'Password must be 8–12 characters long.' });
          passwordRef.current?.focus();
          return;
        }
        if (values.password !== confirmPassword) {
          setAuthMessage({ type: 'error', text: 'Your passwords do not match.' });
          return;
        }

        setIsLoading(true);
        const { error } = await supabase.auth.updateUser({ password: values.password });
        if (error) throw error;

        setForgotStep(null);
        setOtp('');
        setResetEmail('');
        setValues((prev) => ({ ...prev, password: '' }));
        setConfirmPassword('');
        setShowPassword(false);
        setShowConfirmPassword(false);
        setConfirmPasswordFocused(false);
        setCurrentFocus('EMAIL');
        showSuccessMessage('Your password has been updated. You can now log in.');
        return;
      }

      if (activeTab === 'register') {
        if (registerStep === 'details') {
          if (
            !profileValues.firstName.trim()
            || !profileValues.lastName.trim()
            || !registrationEmail.trim()
            || !values.password
            || !confirmPassword
          ) {
            setAuthMessage({ type: 'error', text: 'Please complete all sign-up fields.' });
            return;
          }
          if (!isValidGmailAddress(registrationEmail)) {
            setAuthMessage({ type: 'error', text: 'Please enter a valid Email address.' });
            emailRef.current?.focus();
            return;
          }
          if (!isValidPasswordLength(values.password)) {
            setAuthMessage({ type: 'error', text: 'Password must be 8–12 characters long.' });
            passwordRef.current?.focus();
            return;
          }
          if (values.password !== confirmPassword) {
            setAuthMessage({ type: 'error', text: 'Your passwords do not match.' });
            return;
          }

          setIsLoading(true);
          const { data, error } = await supabase.auth.signUp({
            email: registrationEmail.trim(),
            password: values.password,
            options: {
              data: {
                first_name: profileValues.firstName.trim(),
                last_name: profileValues.lastName.trim(),
                full_name: `${profileValues.firstName.trim()} ${profileValues.lastName.trim()}`,
              },
            },
          });
          if (error) throw error;

          if (data.session) {
            const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
            if (signOutError) throw signOutError;

            setAuthMessage({
              type: 'error',
              text: 'Email OTP is not enabled in Supabase. Turn on Email confirmations in Authentication settings and use a new email or remove this test account before trying again.',
            });
          } else {
            setRegisterStep('otp');
            setOtp('');
            showSuccessMessage('A verification code has been sent to your email.');
          }
          return;
        }

        if (otp.length !== 6) {
          setAuthMessage({ type: 'error', text: 'Enter the six-digit code from your email.' });
          return;
        }

        setIsLoading(true);
        const { data, error } = await supabase.auth.verifyOtp({
          email: registrationEmail.trim(),
          token: otp,
          type: 'signup',
        });
        if (error) throw error;

        if (data.session) {
          const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
          if (signOutError) throw signOutError;
        }

        setActiveTab('login');
        setRegisterStep('details');
        setOtp('');
        setValues((prev) => ({ ...prev, email: registrationEmail, password: '' }));
        setRegistrationEmail('');
        setConfirmPassword('');
        showSuccessMessage('Email verified. You can now log in.');
        return;
      }

      if (!values.email.trim() || !values.password) {
        setAuthMessage({ type: 'error', text: 'Please enter your email and password.' });
        return;
      }
      if (!isValidGmailAddress(values.email)) {
        setAuthMessage({ type: 'error', text: 'Please enter a valid Email address.' });
        emailRef.current?.focus();
        return;
      }
      setIsLoading(true);
      const startedAt = Date.now();
      setRememberMePreference(rememberMe);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: values.email.trim(),
        password: values.password,
      });
      if (error) throw error;

      await waitForMinimumAuthTransition(startedAt);
      showSuccessMessage('Logged in successfully.');
      onAuthenticated(data.user);
    } catch (error) {
      const isOtpVerification = forgotStep === 'otp'
        || (activeTab === 'register' && registerStep === 'otp');
      setAuthMessage({
        type: 'error',
        text: isOtpVerification && isInvalidOtpError(error)
          ? 'That code is incorrect or expired. Check your email for the latest code and try again.'
          : isInvalidCredentialsError(error)
            ? 'Wrong email or password. Please try again.'
            : error instanceof Error
              ? error.message
              : 'Authentication failed. Please try again.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const beginPasswordReset = () => {
    setForgotStep('email');
    setResetEmail('');
    setOtp('');
    setConfirmPassword('');
    setValues((prev) => ({ ...prev, password: '' }));
    setShowPassword(false);
    setShowConfirmPassword(false);
    setConfirmPasswordFocused(false);
    setCurrentFocus('EMAIL');
    setAuthMessage(null);
  };

  const cancelPasswordReset = () => {
    setForgotStep(null);
    setResetEmail('');
    setOtp('');
    setConfirmPassword('');
    setValues((prev) => ({ ...prev, password: '' }));
    setShowPassword(false);
    setShowConfirmPassword(false);
    setConfirmPasswordFocused(false);
    setCurrentFocus('EMAIL');
    setAuthMessage(null);
  };

  return (
    <form
      className="auth-card"
      onSubmit={handleSubmit}
    >
      <div className="flex shrink-0 flex-col items-center">
        <div className="auth-bear mb-2 flex h-[88px] w-[88px] items-center justify-center overflow-hidden rounded-full">
          {currentBearImage && (
            <BearAvatar
              currentImage={currentBearImage}
              size={88}
            />
          )}
        </div>
        <h1 className="text-lg font-bold tracking-[-0.03em] text-[#292831]">
          {forgotStep !== null
            ? 'Reset Password'
            : activeTab === 'login'
              ? 'Welcome Back'
              : 'Create Account'}
        </h1>
        <p className="mt-0.5 text-xs text-[#73736f]">
          {forgotStep !== null
            ? 'Follow the steps to reset your password'
            : activeTab === 'login'
              ? 'Please enter your details to sign in'
              : 'Join us and get started today'}
        </p>
      </div>

      {forgotStep === null ? (
      <div className="auth-tabs relative mt-3 grid h-9 shrink-0 grid-cols-2 rounded-full bg-[#f1f2f4] p-[3px]" role="tablist" aria-label="Account options">
        <span
          aria-hidden="true"
          className={`absolute inset-y-[3px] left-[3px] w-[calc(50%-3px)] rounded-full bg-[#779b28] shadow-[0_1px_3px_rgba(65,75,45,0.2)] transition-transform duration-300 ease-in-out motion-reduce:transition-none ${
            activeTab === 'register' ? 'translate-x-full' : 'translate-x-0'
          }`}
        />
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'login'}
          onClick={() => switchTab('login')}
          disabled={isLoading}
          className={`relative z-10 rounded-full text-sm font-semibold transition-colors duration-300 ${
            activeTab === 'login'
              ? 'text-white'
              : 'text-[#8d9098]'
          }`}
        >
          Log In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'register'}
          onClick={() => switchTab('register')}
          disabled={isLoading}
          className={`relative z-10 rounded-full text-sm font-semibold transition-colors duration-300 ${
            activeTab === 'register'
              ? 'text-white'
              : 'text-[#8d9098]'
          }`}
        >
          Register
        </button>
      </div>
      ) : (
        <div className="auth-tabs mt-4 h-9 shrink-0" aria-hidden="true" />
      )}

      {authMessage && (
        <p
          role={authMessage.type === 'error' ? 'alert' : 'status'}
          className={`auth-notice mt-3 rounded-md px-3 py-1.5 text-sm leading-5 ${
            authMessage.type === 'error'
              ? 'bg-[#fff1f0] text-[#a12a22]'
              : 'bg-[#f1f7e7] text-[#526b2d]'
          }`}
        >
          {authMessage.text}
        </p>
      )}

      <div
        key={
          forgotStep
            ? `forgot-${forgotStep}`
            : activeTab === 'register'
              ? `register-${registerStep}`
              : 'login'
        }
        className="auth-panel-enter min-h-0 flex-1"
      >
      {forgotStep === 'email' ? (
        <div className="mt-3">
          <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
          Email address
          </label>
          <Input
            id="forgot-email"
            placeholder="you@gmail.com"
            name="resetEmail"
            type="email"
            maxLength={MAX_GMAIL_LENGTH}
            ref={emailRef}
            autoFocus
            onFocus={() => setCurrentFocus('EMAIL')}
            autoComplete="email"
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            className="auth-field auth-field-email"
          />
          <p className="mt-3 text-xs leading-5 text-[#85838e]">
            We&apos;ll verify your email before you choose a new password.
          </p>
          <button type="submit" disabled={isLoading} className="auth-primary mt-4 w-full disabled:cursor-wait disabled:opacity-60">
            {isLoading ? 'Sending...' : 'Continue'}
          </button>
          <button type="button" disabled={isLoading} onClick={cancelPasswordReset} className="auth-secondary mt-3 w-full">
            Back to login
          </button>
        </div>
      ) : forgotStep === 'otp' ? (
        <div className="mt-3">
          <div className="mb-4 rounded-md border border-[#e7edda] bg-[#f7faef] px-3 py-3 text-sm leading-5 text-[#68636f]">
            Enter the 6-digit recovery code if you receive one at{' '}
            <span className="font-semibold text-[#526b2d]">{resetEmail}</span>.
          </div>
          <label htmlFor="forgot-otp" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
            6-digit OTP
          </label>
          <Input
            id="forgot-otp"
            placeholder="Enter the code from your email"
            name="otp"
            type="text"
            inputMode="numeric"
            maxLength={6}
            autoFocus
            onFocus={() => setCurrentFocus('EMAIL')}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="auth-field text-center tracking-[0.35em]"
          />
          <button type="submit" disabled={isLoading} className="auth-primary mt-4 w-full disabled:cursor-wait disabled:opacity-60">
            {isLoading ? 'Verifying...' : 'Verify code'}
          </button>
          <button type="button" disabled={isLoading} onClick={cancelPasswordReset} className="auth-secondary mt-3 w-full">
            Back to login
          </button>
        </div>
      ) : forgotStep === 'reset' ? (
        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor="reset-password" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
              New password
            </label>
            <div className="relative">
              <Input
                id="reset-password"
                placeholder="Enter your new password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                ref={passwordRef}
                autoFocus
                onFocus={() => {
                  setConfirmPasswordFocused(false);
                  setCurrentFocus('PASSWORD');
                }}
                autoComplete="new-password"
                maxLength={MAX_PASSWORD_LENGTH}
                value={values.password}
                onChange={handleInputChange}
                className="auth-field auth-field-password pr-10"
              />
              <button
                type="button"
                onClick={togglePassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 opacity-65 transition hover:opacity-100"
              >
                <img src={showPassword ? EyeOffIconSrc : EyeIconSrc} alt="" className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="reset-confirm-password" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
              Confirm new password
            </label>
            <div className="relative">
              <Input
                id="reset-confirm-password"
                placeholder="Re-enter your new password"
                type={showConfirmPassword ? 'text' : 'password'}
                onFocus={() => {
                  setConfirmPasswordFocused(true);
                  setCurrentFocus('PASSWORD');
                }}
                autoComplete="new-password"
                maxLength={MAX_PASSWORD_LENGTH}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="auth-field auth-field-password pr-10"
              />
              <button
                type="button"
                onClick={toggleConfirmPassword}
                aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 opacity-65 transition hover:opacity-100"
              >
                <img src={showConfirmPassword ? EyeOffIconSrc : EyeIconSrc} alt="" className="h-4 w-4" />
              </button>
            </div>
          </div>
          <button type="submit" disabled={isLoading} className="auth-primary w-full disabled:cursor-wait disabled:opacity-60">
            {isLoading ? 'Updating...' : 'Reset password'}
          </button>
          <button type="button" disabled={isLoading} onClick={cancelPasswordReset} className="auth-secondary mt-3 w-full">
            Back to login
          </button>
        </div>
      ) : activeTab === 'register' && registerStep === 'details' ? (
        <div className="mt-2 space-y-2">
          <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 min-[360px]:gap-3">
          <div>
            <label htmlFor="register-first-name" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
              First name
            </label>
            <Input
              id="register-first-name"
              placeholder="Enter your first name"
              type="text"
              maxLength={25}
              autoComplete="given-name"
              value={profileValues.firstName}
              onFocus={() => {
                setActiveRegisterField('firstName');
                setCurrentFocus('EMAIL');
              }}
              onChange={(e) => setProfileValues((prev) => ({
                ...prev,
                firstName: e.target.value.replace(/\p{N}/gu, ''),
              }))}
              className="auth-field auth-field-name"
            />
          </div>
          <div>
            <label htmlFor="register-last-name" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
              Last name
            </label>
            <Input
              id="register-last-name"
              placeholder="Enter your last name"
              type="text"
              maxLength={25}
              autoComplete="family-name"
              value={profileValues.lastName}
              onFocus={() => {
                setActiveRegisterField('lastName');
                setCurrentFocus('EMAIL');
              }}
              onChange={(e) => setProfileValues((prev) => ({
                ...prev,
                lastName: e.target.value.replace(/\p{N}/gu, ''),
              }))}
              className="auth-field auth-field-name"
            />
          </div>
          </div>
          <div>
            <label htmlFor="register-email" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
              Email address
            </label>
            <Input
              id="register-email"
              placeholder="you@gmail.com"
              name="email"
              type="email"
              maxLength={MAX_GMAIL_LENGTH}
              ref={emailRef}
              onFocus={() => {
                setActiveRegisterField('email');
                setCurrentFocus('EMAIL');
              }}
              autoComplete="email"
              value={registrationEmail}
              onChange={(e) => setRegistrationEmail(e.target.value)}
              className="auth-field auth-field-email"
            />
          </div>
          <div>
            <label htmlFor="register-password" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
              Password
            </label>
            <div className="relative">
              <Input
                id="register-password"
                placeholder="Enter your password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                ref={passwordRef}
                onFocus={() => {
                  setConfirmPasswordFocused(false);
                  setCurrentFocus('PASSWORD');
                }}
                autoComplete="new-password"
                maxLength={MAX_PASSWORD_LENGTH}
                value={values.password}
                onChange={handleInputChange}
                className="auth-field auth-field-password pr-10"
              />
              <button
                type="button"
                onClick={togglePassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 opacity-65 transition hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#829d43]"
              >
                <img src={showPassword ? EyeOffIconSrc : EyeIconSrc} alt="" className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
              Confirm password
            </label>
            <div className="relative">
              <Input
                id="confirm-password"
                placeholder="Re-enter your password"
                type={showConfirmPassword ? 'text' : 'password'}
                onFocus={() => {
                  setConfirmPasswordFocused(true);
                  setCurrentFocus('PASSWORD');
                }}
                autoComplete="new-password"
                maxLength={MAX_PASSWORD_LENGTH}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="auth-field auth-field-password pr-10"
              />
              <button
                type="button"
                onClick={toggleConfirmPassword}
                aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 opacity-65 transition hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#829d43]"
              >
                <img src={showConfirmPassword ? EyeOffIconSrc : EyeIconSrc} alt="" className="h-4 w-4" />
              </button>
            </div>
          </div>
          <button type="submit" disabled={isLoading} className="auth-primary flex w-full items-center justify-center gap-2 disabled:cursor-wait disabled:opacity-60">
            {isLoading ? 'Creating account...' : <>Create Account <span aria-hidden="true">→</span></>}
          </button>
          <p className="mt-2 text-center text-[11px] leading-4 text-[#666a62]">
            By creating an account, you agree to our{' '}
            <button
              type="button"
              onClick={() => setLegalDocument('terms')}
              className="font-medium text-[#526b2d] underline underline-offset-2"
            >
              Terms of Service
            </button>
            {' '}and{' '}
            <button
              type="button"
              onClick={() => setLegalDocument('privacy')}
              className="font-medium text-[#526b2d] underline underline-offset-2"
            >
              Privacy Policy
            </button>
            .
          </p>
        </div>
      ) : activeTab === 'register' ? (
        <div className="mt-3">
          <div className="mb-4 rounded-md border border-[#e7edda] bg-[#f7faef] px-3 py-3 text-sm leading-5 text-[#68636f]">
            Verification code for <span className="font-semibold text-[#526b2d]">{registrationEmail}</span>
          </div>
          <label htmlFor="otp" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
            6-digit OTP
          </label>
          <Input
            id="otp"
            placeholder="Enter the code from your email"
            name="otp"
            type="text"
            inputMode="numeric"
            maxLength={6}
            autoFocus
            onFocus={() => setCurrentFocus('EMAIL')}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="auth-field text-center tracking-[0.35em]"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="auth-primary mt-4 w-full disabled:cursor-wait disabled:opacity-60"
          >
            {isLoading ? 'Verifying...' : 'Verify email'}
          </button>
          <div className="mt-4 flex items-center justify-between text-xs">
            <button type="button" disabled={isLoading} onClick={() => setRegisterStep('details')} className="text-[#4f6b2b] hover:underline">
              Back to details
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
              Email address
            </label>
            <Input
              id="email"
              placeholder="you@gmail.com"
              name="email"
              type="email"
              maxLength={MAX_GMAIL_LENGTH}
              ref={emailRef}
              onFocus={() => setCurrentFocus('EMAIL')}
              autoComplete="email"
              value={values.email}
              onChange={handleInputChange}
              className="auth-field auth-field-email"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
              Password
            </label>
            <div className="relative">
              <Input
                id="password"
                placeholder="Enter your password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                ref={passwordRef}
                onFocus={() => {
                  setConfirmPasswordFocused(false);
                  setCurrentFocus('PASSWORD');
                }}
                autoComplete="current-password"
                maxLength={MAX_PASSWORD_LENGTH}
                value={values.password}
                onChange={handleInputChange}
                className="auth-field auth-field-password pr-10"
              />
              <button
                type="button"
                onClick={togglePassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 opacity-65 transition hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#829d43]"
              >
                <img
                  src={showPassword ? EyeOffIconSrc : EyeIconSrc}
                  alt=""
                  className="h-4 w-4"
                />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="flex cursor-pointer items-center gap-2 text-[#70727b]">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-3 w-3 rounded border-[#d5d7dc] text-[#829d43] focus:ring-[#eaf2d6]"
              />
              Remember me
            </label>
            <button
              type="button"
              onClick={beginPasswordReset}
              disabled={isLoading}
              className="font-semibold text-[#778d46] hover:underline"
            >
              Forgot Password?
            </button>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="auth-primary flex w-full items-center justify-center gap-2 disabled:cursor-wait disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
                Logging in...
              </>
            ) : <>Log In <span aria-hidden="true">→</span></>}
          </button>
        </div>
      )}

      </div>

      {forgotStep === null && activeTab === 'login' && (
        <div className="mt-4 shrink-0">
          <div className="mb-3 flex items-center gap-2 text-xs text-[#85847c]">
            <span className="h-px flex-1 bg-[#e6e3d9]" />
            <span>Or continue with</span>
            <span className="h-px flex-1 bg-[#e6e3d9]" />
          </div>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-full border border-[#deddd3] bg-white text-sm font-medium text-[#383936] shadow-sm transition hover:bg-[#fcfcfa] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#829d43] disabled:cursor-wait disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
                Connecting...
              </>
            ) : (
              <>
                <img src={GoogleIconSrc} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
                Google
              </>
            )}
          </button>
          <p className="mt-3 text-center text-xs text-[#74756e]">
            Don&apos;t have an account?{' '}
            <button
              type="button"
              onClick={() => switchTab('register')}
              disabled={isLoading}
              className="font-semibold text-[#526b2d] hover:underline"
            >
              Sign up for free
            </button>
          </p>
        </div>
      )}

      {legalDocument && (
        <div
          className="legal-overlay-enter fixed inset-0 z-50 flex items-center justify-center bg-[#20221c]/45 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setLegalDocument(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="legal-dialog-title"
            className="legal-dialog-enter max-h-[calc(100dvh-2rem)] w-full max-w-[540px] overflow-hidden rounded-[24px] border border-[#e8e9e2] bg-white p-5 shadow-[0_24px_70px_rgba(34,38,28,0.18)] sm:p-7"
          >
            <header className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#829d43]">
                  Account & security
                </p>
                <h2 id="legal-dialog-title" className="mt-1 text-xl font-bold tracking-tight text-[#292831] sm:text-2xl">
                  {legalDocument === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
                </h2>
                <p className="mt-1 text-sm text-[#777a72]">
                  The essentials about your account.
                </p>
              </div>
              <button
                ref={legalCloseButtonRef}
                type="button"
                onClick={() => setLegalDocument(null)}
                aria-label="Close dialog"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xl text-[#686a70] transition hover:bg-[#f1f2ed] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#829d43]"
              >
                ×
              </button>
            </header>

            {legalDocument === 'terms' ? (
              <div className="divide-y divide-[#eceee6]">
                <section className="border-l-2 border-[#c2d398] py-3 pl-4 first:pt-0">
                  <h3 className="text-sm font-semibold text-[#303139]">Your account</h3>
                  <p className="mt-1 text-[13px] leading-5 text-[#62655f]">
                    Keep your sign-in details private. Supabase Auth handles email sign-up, verification, and recovery. Google sign-in is available when configured.
                  </p>
                </section>
                <section className="border-l-2 border-[#d9c39d] py-3 pl-4 last:pb-0">
                  <h3 className="text-sm font-semibold text-[#303139]">Profiles & services</h3>
                  <p className="mt-1 text-[13px] leading-5 text-[#62655f]">
                    Your name is stored in Supabase Auth and profiles. Database policies limit profile access to you. Signing out ends your session, not your account; deletion is not available in-app. Google participates if selected.
                  </p>
                </section>
              </div>
            ) : (
              <div className="divide-y divide-[#eceee6]">
                <section className="border-l-2 border-[#c2d398] py-3 pl-4 first:pt-0">
                  <h3 className="text-sm font-semibold text-[#303139]">Information we use</h3>
                  <p className="mt-1 text-[13px] leading-5 text-[#62655f]">
                    Supabase Auth processes your email, password, and verification or recovery requests. Your name and user ID are stored in Auth metadata and profiles to support account access and profile display.
                  </p>
                </section>
                <section className="border-l-2 border-[#d9c39d] py-3 pl-4 last:pb-0">
                  <h3 className="text-sm font-semibold text-[#303139]">Sessions & storage</h3>
                  <p className="mt-1 text-[13px] leading-5 text-[#62655f]">
                    Sessions use local storage when “Remember me” is selected, otherwise session storage. Signing out clears the session, not backend data. Supabase and Google (if selected) process data; the project administrator manages retention.
                  </p>
                </section>
              </div>
            )}
          </section>
        </div>
      )}
    </form>
  );
}
