const PROFILE_COLUMNS = 'id, first_name, last_name, created_at, updated_at';
const PROFILE_FIELDS = new Set(['first_name', 'last_name']);

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateProfileInput(body, partial = false) {
  if (!isRecord(body)) {
    return { error: 'Provide a JSON object with profile name fields.' };
  }

  const keys = Object.keys(body);
  if (keys.some((key) => !PROFILE_FIELDS.has(key))) {
    return { error: 'Only first_name and last_name can be changed.' };
  }
  if (partial ? keys.length === 0 : !keys.includes('first_name') || !keys.includes('last_name')) {
    return {
      error: partial
        ? 'Provide at least one profile name field to update.'
        : 'Both first_name and last_name are required.',
    };
  }

  const values = {};
  for (const field of keys) {
    const value = body[field];
    if (
      typeof value !== 'string'
      || value.trim().length === 0
      || value.trim().length > 25
      || /\p{N}/u.test(value)
    ) {
      return {
        error: `${field} must be 1–25 characters and cannot contain numbers.`,
      };
    }
    values[field] = value.trim();
  }

  return { values };
}

export async function getMyProfile(req, res) {
  const { data, error } = await req.supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', req.user.id)
    .maybeSingle();

  if (error) throw error;
  return res.json({ profile: data });
}

export async function createMyProfile(req, res) {
  const { values, error: validationError } = validateProfileInput(req.body);
  if (validationError) return res.status(400).json({ error: validationError });

  const { data, error } = await req.supabase
    .from('profiles')
    .insert({
      id: req.user.id,
      first_name: values.first_name,
      last_name: values.last_name,
    })
    .select(PROFILE_COLUMNS)
    .single();

  if (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'A profile already exists for this account.' });
    }
    throw error;
  }

  return res.status(201).json({ profile: data });
}

export async function replaceMyProfile(req, res) {
  const { values, error: validationError } = validateProfileInput(req.body);
  if (validationError) return res.status(400).json({ error: validationError });

  const { data, error } = await req.supabase
    .from('profiles')
    .update(values)
    .eq('id', req.user.id)
    .select(PROFILE_COLUMNS)
    .maybeSingle();

  if (error) throw error;
  if (!data) return res.status(404).json({ error: 'Profile not found.' });
  return res.json({ profile: data });
}

export async function updateMyProfile(req, res) {
  const { values, error: validationError } = validateProfileInput(req.body, true);
  if (validationError) return res.status(400).json({ error: validationError });

  const { data, error } = await req.supabase
    .from('profiles')
    .update(values)
    .eq('id', req.user.id)
    .select(PROFILE_COLUMNS)
    .maybeSingle();

  if (error) throw error;
  if (!data) return res.status(404).json({ error: 'Profile not found.' });
  return res.json({ profile: data });
}

export async function deleteMyProfile(req, res) {
  const { data, error } = await req.supabase
    .from('profiles')
    .delete()
    .eq('id', req.user.id)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) return res.status(404).json({ error: 'Profile not found.' });
  return res.status(204).end();
}
