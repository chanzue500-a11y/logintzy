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

const PROFILE_COLUMNS = 'id, first_name, last_name, created_at, updated_at';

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

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function createProfile(
  userId: string,
  input: ProfileNameInput,
): Promise<Profile> {
  const firstName = normalizeName(input.firstName, 'First name');
  const lastName = normalizeName(input.lastName, 'Last name');

  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .insert({ id: userId, first_name: firstName, last_name: lastName })
    .select(PROFILE_COLUMNS)
    .single();

  if (error) throw error;
  return data;
}

export async function updateProfile(
  userId: string,
  input: ProfileNameInput,
): Promise<Profile> {
  const firstName = normalizeName(input.firstName, 'First name');
  const lastName = normalizeName(input.lastName, 'Last name');

  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .update({ first_name: firstName, last_name: lastName })
    .eq('id', userId)
    .select(PROFILE_COLUMNS)
    .single();

  if (error) throw error;
  return data;
}
