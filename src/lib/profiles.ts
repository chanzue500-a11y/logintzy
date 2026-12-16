import { getSupabaseClient } from './supabase';

export interface Profile {
  id: string;
  first_name: string;
  last_name: string;
  created_at: string;
  updated_at: string;
}

interface ProfileNameInput {
  firstName: string;
  lastName: string;
}

const API_BASE_URL = import.meta.env.VITE_API_URL?.replace(/\/+$/, '') || '/api';

function normalizeName(value: string, label: string): string {
  const name = value.trim();
  if (!name) {
    throw new Error(`${label} is required.`);
  }
  if (name.length > 25) {
    throw new Error(`${label} must be 25 characters or fewer.`);
  }
  if (/\p{N}/u.test(name)) {
    throw new Error(`${label} cannot contain numbers.`);
  }
  return name;
}

function isProfile(value: unknown): value is Profile {
  if (typeof value !== 'object' || value === null) return false;
  return 'id' in value
    && typeof value.id === 'string'
    && 'first_name' in value
    && typeof value.first_name === 'string'
    && 'last_name' in value
    && typeof value.last_name === 'string'
    && 'created_at' in value
    && typeof value.created_at === 'string'
    && 'updated_at' in value
    && typeof value.updated_at === 'string';
}

function getApiError(response: unknown, status: number): string {
  if (
    typeof response === 'object'
    && response !== null
    && 'error' in response
    && typeof response.error === 'string'
  ) {
    return response.error;
  }
  return `Profile API request failed (${status}).`;
}

async function requestProfile(
  method: 'GET' | 'POST' | 'PUT',
  input?: ProfileNameInput,
): Promise<Profile | null> {
  const { data, error: sessionError } = await getSupabaseClient().auth.getSession();
  if (sessionError) throw sessionError;
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error('Sign in again to access your profile.');

  const response = await fetch(
    `${API_BASE_URL}${method === 'GET' ? '/profiles/me' : '/profiles'}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(input ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(input ? { body: JSON.stringify({
        first_name: normalizeName(input.firstName, 'First name'),
        last_name: normalizeName(input.lastName, 'Last name'),
      }) } : {}),
    },
  );

  if (response.status === 204) return null;
  const responseBody: unknown = await response.json();
  if (!response.ok) throw new Error(getApiError(responseBody, response.status));

  if (
    typeof responseBody !== 'object'
    || responseBody === null
    || !('profile' in responseBody)
    || (responseBody.profile !== null && !isProfile(responseBody.profile))
  ) {
    throw new Error('Profile API returned an invalid response.');
  }
  return responseBody.profile;
}

export function getProfile(): Promise<Profile | null> {
  return requestProfile('GET');
}

export function createProfile(input: ProfileNameInput): Promise<Profile | null> {
  return requestProfile('POST', input);
}

export function updateProfile(input: ProfileNameInput): Promise<Profile | null> {
  return requestProfile('PUT', input);
}
