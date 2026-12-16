import { supabase } from '../supabase.js';

function isValidName(value) {
  return typeof value === 'string'
    && value.trim().length > 0
    && value.trim().length <= 25
    && !/\p{N}/u.test(value);
}

export async function register(req, res) {
  const { email, password, first_name: firstName, last_name: lastName } = req.body ?? {};

  if (
    typeof email !== 'string'
    || !email.trim()
    || typeof password !== 'string'
    || password.length < 8
    || password.length > 12
    || !isValidName(firstName)
    || !isValidName(lastName)
  ) {
    return res.status(400).json({
      error: 'Provide an email, a password of 8–12 characters, and first and last names of 1–25 characters without numbers.',
    });
  }

  const normalizedFirstName = firstName.trim();
  const normalizedLastName = lastName.trim();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        first_name: normalizedFirstName,
        last_name: normalizedLastName,
        full_name: `${normalizedFirstName} ${normalizedLastName}`,
      },
    },
  });

  if (error) throw error;

  return res.status(201).json({
    user: data.user,
    session: data.session,
    needsEmailVerification: !data.session,
  });
}

export async function verifySignup(req, res) {
  const { email, token } = req.body ?? {};
  if (typeof email !== 'string' || !email.trim() || typeof token !== 'string' || !token.trim()) {
    return res.status(400).json({ error: 'Provide the signup email and verification code.' });
  }

  const { data, error } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token: token.trim(),
    type: 'signup',
  });

  if (error) throw error;

  return res.json({ user: data.user, session: data.session });
}

export async function login(req, res) {
  const { email, password } = req.body ?? {};
  if (
    typeof email !== 'string'
    || !email.trim()
    || typeof password !== 'string'
    || !password
  ) {
    return res.status(400).json({ error: 'Provide an email and password.' });
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) throw error;

  return res.json({ user: data.user, session: data.session });
}
