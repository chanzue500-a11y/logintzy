import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let supabaseClient: SupabaseClient | null = null;
let activeStorage: Storage | null = null;

const authStorage = {
  getItem(key: string) {
    if (typeof window === 'undefined') {
      return null;
    }

    const localStorage = window.localStorage;
    const sessionStorage = window.sessionStorage;
    if (activeStorage) {
      const otherStorage = activeStorage === localStorage ? sessionStorage : localStorage;
      return activeStorage.getItem(key) ?? otherStorage.getItem(key);
    }

    const sessionValue = sessionStorage.getItem(key);
    if (sessionValue !== null) {
      activeStorage = sessionStorage;
      return sessionValue;
    }

    const localValue = localStorage.getItem(key);
    if (localValue !== null) {
      activeStorage = localStorage;
    }
    return localValue;
  },
  setItem(key: string, value: string) {
    if (typeof window === 'undefined') {
      return;
    }

    const targetStorage = activeStorage ?? window.sessionStorage;
    const otherStorage = targetStorage === window.localStorage
      ? window.sessionStorage
      : window.localStorage;
    activeStorage = targetStorage;
    targetStorage.setItem(key, value);
    otherStorage.removeItem(key);
  },
  removeItem(key: string) {
    if (typeof window === 'undefined') {
      return;
    }

    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  },
};

export function setRememberMePreference(rememberMe: boolean): void {
  if (typeof window !== 'undefined') {
    activeStorage = rememberMe ? window.localStorage : window.sessionStorage;
  }
}

export function getSupabaseClient(): SupabaseClient {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      'Supabase configuration is missing. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the project .env file, then restart the Vite server.',
    );
  }

  if (!supabaseClient) {
    supabaseClient = createClient(url, anonKey, {
      auth: { storage: authStorage },
    });
  }

  return supabaseClient;
}
