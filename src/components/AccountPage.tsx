import { useEffect, useState, type FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import { useBearImages } from '../hooks/useBearImages';
import { useBearAnimation } from '../hooks/useBearAnimation';
import { createProfile, getProfile, updateProfile, type Profile } from '../lib/profiles';
import { getSupabaseClient } from '../lib/supabase';
import BearAvatar from './BearAvatar';
import Input from './Input';

interface AccountPageProps {
  user: User;
  onLogout: () => Promise<void>;
}

export default function AccountPage({ user, onLogout }: AccountPageProps) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [firstName, setFirstName] = useState(
    typeof user.user_metadata.first_name === 'string' ? user.user_metadata.first_name : '',
  );
  const [lastName, setLastName] = useState(
    typeof user.user_metadata.last_name === 'string' ? user.user_metadata.last_name : '',
  );
  const [activeNameField, setActiveNameField] = useState<'firstName' | 'lastName'>('firstName');
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isCreatingProfile, setIsCreatingProfile] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const { watchBearImages, hideBearImages, peakBearImages } = useBearImages();
  const isEditingName = isCreatingProfile || isEditingProfile;
  const { currentBearImage } = useBearAnimation({
    watchBearImages,
    hideBearImages,
    peakBearImages,
    textLength: isEditingName
      ? activeNameField === 'firstName' ? firstName.length : lastName.length
      : 0,
    watchImageOffset: isEditingName && activeNameField === 'lastName' ? 12 : 0,
    watchProgressLength: 25,
    showPassword: false,
  });

  useEffect(() => {
    let isActive = true;

    const loadProfile = async () => {
      try {
        const loadedProfile = await getProfile();
        if (isActive) {
          if (loadedProfile) {
            setProfile(loadedProfile);
            setFirstName(loadedProfile.first_name);
            setLastName(loadedProfile.last_name);
          } else {
            setIsCreatingProfile(true);
          }
        }
      } catch (error) {
        if (isActive) {
          setProfileError(getErrorMessage(error, 'Could not load your profile.'));
        }
      } finally {
        if (isActive) setIsLoadingProfile(false);
      }
    };

    void loadProfile();
    return () => {
      isActive = false;
    };
  }, [user.id]);

  const displayName = profile
    ? `${profile.first_name} ${profile.last_name}`.trim()
    : user.email?.split('@')[0] ?? 'there';

  const handleProfileSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSavingProfile(true);
    setProfileError(null);

    try {
      const saveProfile = isCreatingProfile ? createProfile : updateProfile;
      const savedProfile = await saveProfile({ firstName, lastName });
      if (!savedProfile) throw new Error('Profile API did not return the saved profile.');
      setProfile(savedProfile);
      setFirstName(savedProfile.first_name);
      setLastName(savedProfile.last_name);
      setIsCreatingProfile(false);
      setIsEditingProfile(false);

      const { error: metadataError } = await getSupabaseClient().auth.updateUser({
        data: {
          first_name: savedProfile.first_name,
          last_name: savedProfile.last_name,
          full_name: `${savedProfile.first_name} ${savedProfile.last_name}`,
        },
      });
      if (metadataError) {
        setProfileError(
          `Profile saved, but the authentication display name could not be updated: ${metadataError.message}`,
        );
      }
    } catch (error) {
      setProfileError(getErrorMessage(error, 'Could not save your profile.'));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const startEditingProfile = () => {
    if (!profile) return;
    setFirstName(profile.first_name);
    setLastName(profile.last_name);
    setProfileError(null);
    setIsCreatingProfile(false);
    setIsEditingProfile(true);
  };

  const cancelProfileEdit = () => {
    if (profile) {
      setFirstName(profile.first_name);
      setLastName(profile.last_name);
    }
    setProfileError(null);
    setIsEditingProfile(false);
  };

  const handleLogoutClick = async () => {
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      await onLogout();
    } catch (error) {
      setLogoutError(getErrorMessage(error, 'Could not log out. Please try again.'));
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <main className="home-page flex min-h-dvh w-full flex-col">
      <header className="border-b border-[#e7e9e2] bg-white/90">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-[#cce08b]">
              {currentBearImage ? (
                <BearAvatar currentImage={currentBearImage} size={40} />
              ) : (
                <span aria-hidden="true" className="font-bold text-[#526b2d]">
                  {displayName.charAt(0)}
                </span>
              )}
            </div>
            <span className="text-sm font-bold tracking-[-0.01em] text-[#303139]">
              My account
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogoutClick}
            disabled={isLoggingOut}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#d9dce0] bg-white px-4 text-sm font-semibold text-[#4f6b2b] transition hover:border-[#afc28a] hover:bg-[#fbfdf7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#829d43] disabled:cursor-wait disabled:opacity-60"
          >
            {isLoggingOut ? (
              <>
                <span aria-hidden="true" className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
                Logging out...
              </>
            ) : 'Log out'}
          </button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#73786a]">
            Account overview
          </p>
          <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-3xl font-bold tracking-[-0.04em] text-[#292831] sm:text-4xl">
                Welcome back, {displayName}.
              </h1>
              <p className="mt-2 text-sm text-[#70727b] sm:text-base">
                Your account is ready. Here&apos;s your profile at a glance.
              </p>
            </div>
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[#edf5df] px-3 py-1.5 text-xs font-semibold text-[#526b2d]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#829d43]" />
              Active now
            </span>
          </div>
        </div>

        <div className="mt-8 grid gap-5 md:mt-10 md:grid-cols-[1.5fr_1fr]">
          <section className="rounded-2xl border border-[#e7e9e2] bg-white p-5 shadow-[0_8px_24px_rgba(34,38,28,0.04)] sm:p-7">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-sm font-semibold text-[#44454a]">
                {isCreatingProfile ? 'Create profile' : 'Profile'}
              </h2>
              {profile && !isEditingProfile && (
                <button
                  type="button"
                  onClick={startEditingProfile}
                  className="text-sm font-semibold text-[#526b2d] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#829d43]"
                >
                  Edit profile
                </button>
              )}
            </div>
            {profileError && profile && !isEditingProfile && !isCreatingProfile && (
              <p className="mt-5 text-sm text-[#a12a22]" role="alert">{profileError}</p>
            )}

            {isLoadingProfile ? (
              <p className="mt-5 text-sm text-[#70727b]" role="status">Loading profile...</p>
            ) : profileError && !profile && !isCreatingProfile ? (
              <p className="mt-5 text-sm text-[#a12a22]" role="alert">{profileError}</p>
            ) : isCreatingProfile || isEditingProfile ? (
              <form className="mt-5 space-y-4" onSubmit={handleProfileSubmit}>
                <div>
                  <label htmlFor="profile-first-name" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
                    First name
                  </label>
                  <Input
                    id="profile-first-name"
                    type="text"
                    autoComplete="given-name"
                    maxLength={25}
                    required
                    value={firstName}
                    onFocus={() => setActiveNameField('firstName')}
                    onChange={(event) => setFirstName(event.target.value.replace(/\p{N}/gu, ''))}
                    className="auth-field"
                  />
                </div>
                <div>
                  <label htmlFor="profile-last-name" className="mb-1.5 block text-xs font-semibold text-[#34343b]">
                    Last name
                  </label>
                  <Input
                    id="profile-last-name"
                    type="text"
                    autoComplete="family-name"
                    maxLength={25}
                    required
                    value={lastName}
                    onFocus={() => setActiveNameField('lastName')}
                    onChange={(event) => setLastName(event.target.value.replace(/\p{N}/gu, ''))}
                    className="auth-field"
                  />
                </div>
                {profileError && <p className="text-sm text-[#a12a22]" role="alert">{profileError}</p>}
                <div className="flex gap-3">
                  <button type="submit" disabled={isSavingProfile} className="auth-primary flex-1 disabled:cursor-wait disabled:opacity-60">
                    {isSavingProfile ? 'Saving...' : isCreatingProfile ? 'Create profile' : 'Save profile'}
                  </button>
                  {profile && (
                    <button type="button" disabled={isSavingProfile} onClick={cancelProfileEdit} className="auth-secondary flex-1">
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            ) : profile ? (
              <>
                <div className="mt-5 flex items-center gap-4">
                  <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-[#cce08b] sm:h-[72px] sm:w-[72px]">
                    {currentBearImage ? (
                      <BearAvatar currentImage={currentBearImage} size={64} />
                    ) : (
                      <span aria-hidden="true" className="text-2xl font-bold text-[#526b2d]">
                        {displayName.charAt(0)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold text-[#292831]">{displayName}</p>
                    {user.email && (
                      <p className="mt-1 break-all text-sm text-[#70727b]">{user.email}</p>
                    )}
                  </div>
                </div>
                <div className="mt-6 grid gap-3 border-t border-[#eceef1] pt-5 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-[#85868c]">Full name</p>
                    <p className="mt-1 text-sm font-semibold text-[#34343b]">{displayName}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#85868c]">Account status</p>
                    <p className="mt-1 text-sm font-semibold text-[#526b2d]">Signed in</p>
                  </div>
                </div>
              </>
            ) : null}
          </section>

          <section className="flex flex-col justify-between rounded-2xl border border-[#e7e9e2] bg-white p-5 shadow-[0_8px_24px_rgba(34,38,28,0.04)] sm:p-7">
            <div>
              <h2 className="text-sm font-semibold text-[#44454a]">Session</h2>
              <div className="mt-5 flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#edf5df] text-sm font-bold text-[#526b2d]" aria-hidden="true">
                  ✓
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#29351a]">You&apos;re securely signed in</p>
                  <p className="mt-1 text-sm leading-5 text-[#777a7e]">
                    You can log out from this device whenever you&apos;re finished.
                  </p>
                </div>
              </div>
            </div>
            {logoutError && (
              <p role="alert" className="mt-5 text-sm text-[#a12a22]">{logoutError}</p>
            )}
            <p className="mt-7 border-t border-[#eceef1] pt-4 text-xs leading-5 text-[#85868c]">
              Your session stays active until you log out.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (
    typeof error === 'object'
    && error !== null
    && 'message' in error
    && typeof error.message === 'string'
  ) {
    return error.message;
  }
  return fallback;
}
