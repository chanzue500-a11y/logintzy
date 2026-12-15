import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import AccountPage from './components/AccountPage';
import LoginForm from './components/LoginForm';
import GarlandSrc from './assets/img/holiday-garland-corner.png';
import { waitForMinimumAuthTransition } from './lib/authTiming';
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
    const startedAt = Date.now();
    const { error } = await getSupabaseClient().auth.signOut({ scope: 'local' });
    if (error) throw error;
    await waitForMinimumAuthTransition(startedAt);
    setUser(null);
  };

  if (isCheckingSession) {
    return (
      <main className="auth-page flex min-h-dvh w-full items-center justify-center px-4 py-8">
        <img src={GarlandSrc} alt="" aria-hidden="true" className="auth-decoration" />
        <p className="text-sm text-[#686a70]" role="status">Loading...</p>
      </main>
    );
  }

  if (user) {
    return <AccountPage user={user} onLogout={handleLogout} />;
  }

  return (
    <main className="auth-page flex min-h-dvh w-full flex-col items-center justify-center px-4">
      <img src={GarlandSrc} alt="" aria-hidden="true" className="auth-decoration" />
      {sessionError && (
        <p role="alert" className="mb-4 w-full max-w-[480px] rounded-md bg-[#fff1f0] px-3 py-2 text-sm text-[#a12a22]">
          {sessionError}
        </p>
      )}
      <LoginForm onAuthenticated={setUser} />
    </main>
  );
}
