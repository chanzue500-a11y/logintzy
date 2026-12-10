import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import LoginForm from './components/LoginForm';
import { useBearImages } from './hooks/useBearImages';
import { getSupabaseClient } from './lib/supabase';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    const loadSession = async () => {
      try {
        const { data, error } = await getSupabaseClient().auth.getSession();
        if (error) throw error;
        if (isActive) setUser(data.session?.user ?? null);
      } catch (error) {
        if (isActive) {
          setSessionError(
            error instanceof Error ? error.message : 'Could not load your session.',
          );
        }
      } finally {
        if (isActive) setIsCheckingSession(false);
      }
    };

    void loadSession();
    return () => {
      isActive = false;
    };
  }, []);

  const handleLogout = async () => {
    const { error } = await getSupabaseClient().auth.signOut({ scope: 'local' });
    if (error) throw error;
    setUser(null);
  };

  if (isCheckingSession) {
    return (
      <main className="auth-page flex min-h-dvh w-full items-center justify-center px-4 py-8">
        <p className="text-sm text-[#686a70]" role="status">Loading...</p>
      </main>
    );
  }

  if (user) {
    return <HomePage user={user} onLogout={handleLogout} />;
  }

  return (
    <main className="auth-page flex min-h-dvh w-full flex-col items-center justify-center px-4 py-8">
      {sessionError && (
        <p role="alert" className="mb-4 w-full max-w-[480px] rounded-md bg-[#fff1f0] px-3 py-2 text-sm text-[#a12a22]">
          {sessionError}
        </p>
      )}
      <LoginForm onAuthenticated={setUser} />
    </main>
  );
}

interface HomePageProps {
  user: User;
  onLogout: () => Promise<void>;
}

function HomePage({ user, onLogout }: HomePageProps) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const { watchBearImages } = useBearImages();
  const username = typeof user.user_metadata.username === 'string'
    ? user.user_metadata.username
    : user.email?.split('@')[0] ?? 'there';
  const displayName = `${username.charAt(0).toUpperCase()}${username.slice(1)}`;

  const handleLogoutClick = async () => {
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      await onLogout();
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Could not log out. Please try again.');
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
              {watchBearImages[0] ? (
                <img src={watchBearImages[0]} alt="" className="h-full w-full object-contain" />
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
            {isLoggingOut ? 'Logging out...' : 'Log out'}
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
            <h2 className="text-sm font-semibold text-[#44454a]">Profile</h2>
            <div className="mt-5 flex items-center gap-4">
              <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-[#cce08b] sm:h-[72px] sm:w-[72px]">
                {watchBearImages[0] ? (
                  <img src={watchBearImages[0]} alt="" className="h-full w-full object-contain" />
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
                <p className="text-xs font-medium text-[#85868c]">Username</p>
                <p className="mt-1 text-sm font-semibold text-[#34343b]">{username}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#85868c]">Account status</p>
                <p className="mt-1 text-sm font-semibold text-[#526b2d]">Signed in</p>
              </div>
            </div>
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
