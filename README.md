# Tunnel Bear Login Animation

A delightful login form implementation inspired by [The Tunnel Bear](https://www.tunnelbear.com/account/login) by Kadri Jibraan. This project recreates the charming bear animation that responds to user input and focus states.

## Features

- Interactive bear animation that responds to email input length
- Playful hide animation when focusing on the password field
- Supabase-backed profile creation, reading, and name updates
- Clean, modern UI with Tailwind CSS

## Project Structure

The app UI, Express API, reusable data helpers, and Supabase schema are kept in focused folders:

```
.
├── src/
│   ├── app.tsx
│   ├── components/        # Login, account, and shared UI
│   ├── hooks/             # Bear animation and image loading
│   ├── lib/               # Supabase Auth and API client
│   └── assets/            # Icons and bear animation images
├── server/
│   ├── controllers/       # Auth and profile request handlers
│   ├── middleware/        # Supabase access-token verification
│   └── routes/            # Express REST routes
└── supabase/
    └── schema.sql         # Profiles table, policies, and triggers
```

## Technical Details

- Built with React 19 and TypeScript
- Express 5 REST API backed by Supabase Auth and PostgreSQL
- Styled using Tailwind CSS
- Vite for fast development and building
- Modular architecture with custom hooks for state management
- Optimized image loading and sorting

## Development

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Build for production:
```bash
npm run build
```

## Node.js API

The existing React app continues to use Supabase Auth for signup, email verification, login, and password recovery. Account profile reads and writes go through the separate Express API. The API verifies Supabase access tokens with Supabase Auth and forwards them to PostgreSQL so the existing row-level security policies remain active.

1. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, and `SUPABASE_ANON_KEY` in `.env` to your project values. `SUPABASE_URL` and `SUPABASE_ANON_KEY` are server-only names; the server can also fall back to the existing `VITE_` values. The anon/publishable key is public; do not put a service-role key in the frontend or this API.
2. Run `supabase/schema.sql` in the Supabase SQL Editor to apply the profile table, row-level policies, and signup triggers.
3. Start the API in one terminal:
```bash
npm run server
```
4. Start Vite in another terminal:
```bash
npm run dev
```
Vite proxies `/api` requests to `http://127.0.0.1:3000`. For a deployed frontend, set `HOST=0.0.0.0` if the host requires binding to all interfaces, set `VITE_API_URL` to the API base URL, and configure `CORS_ORIGINS` as a comma-separated list of exact frontend origins (for example, `https://app.example.com`). Requests without an Origin header, such as Postman requests, are allowed.

### API endpoints

Public authentication endpoints (all require JSON bodies):

Signup: `POST http://127.0.0.1:3000/api/auth/register`
```json
{
  "email": "you@gmail.com",
  "password": "TestPass123",
  "first_name": "Test",
  "last_name": "User"
}
```

If email confirmations are enabled, use the code from your email to verify: `POST http://127.0.0.1:3000/api/auth/verify`
```json
{
  "email": "you@gmail.com",
  "token": "123456"
}
```

Then log in: `POST http://127.0.0.1:3000/api/auth/login`
```json
{
  "email": "you@gmail.com",
  "password": "TestPass123"
}
```

Profile endpoints require `Authorization: Bearer <Supabase access_token>`. To try them in Postman, copy `access_token` from the login response into the `Authorization` tab as **Bearer Token**:

- `GET /api/profiles/me` — read your profile.
- `POST /api/profiles` — create your profile. Signup normally creates it automatically; an existing profile returns `409`.
- `PUT /api/profiles/me` — replace both profile names.
- `PATCH /api/profiles/me` — update either or both names.
- `DELETE /api/profiles/me` — delete only your profile row; it does not delete your Supabase Auth account. Run the SQL schema above to enable the matching RLS policy and grant.

Example profile body:
```json
{
  "first_name": "Test",
  "last_name": "User"
}
```

Names must be 1–25 characters and cannot contain numbers. Profile IDs are always taken from the verified access token, never from request data.

## Supabase authentication setup

The login, registration, and password reset flows use Supabase Auth. Real email OTPs require a Supabase project:

1. Create a project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. In **Authentication → Providers → Email**, enable email confirmations.
3. In **Authentication → Email Templates**, configure the confirmation and password recovery templates to show the numeric code with `{{ .Token }}`. The app expects six-digit email OTPs.
4. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from **Project Settings → API**.
5. In the Supabase Dashboard, open **SQL Editor** and run `supabase/schema.sql`. It creates or updates the profiles table, removes the unused username and address columns, and limits first and last names to 25 characters without numbers.
6. Restart the Vite development server after editing `.env`.

If signup immediately reports that the account is ready instead of showing the OTP step, email confirmations are disabled. Enable them before testing; an account created during that attempt may already be confirmed, so remove that test account or use a different email afterward.

The anon/publishable key is intended for client applications; never put a service-role key or SMTP password in a `VITE_` variable. Supabase Auth sends and verifies the emails, and project email-delivery settings and limits apply.

On registration, Supabase Auth handles the email and password; the password is not copied into the `profiles` table. A database trigger creates each profile with the first name and last name from signup metadata. If a profile row is missing, the signed-in user can create one. Users can read, update, and delete only their own profile; row-level security and column grants protect other rows and immutable fields. The API's profile-delete endpoint does not delete the Supabase Auth account; account deletion is not exposed by the app.

On the login form, **Remember me** keeps the Supabase session in local storage across browser restarts. When unchecked, the session uses session storage and ends when the browser tab/session closes.

After login or signup email verification, the app shows a simple home screen with the signed-in user's name and email. The **Log out** button ends the current local session.

## Credits

This project is a React implementation inspired by [The Tunnel Bear](https://www.tunnelbear.com/account/login) login form created by Kadri Jibraan. All bear animations and design concepts are credited to the original work.

## License

This project is for educational purposes only. The original design and animations are property of TunnelBear.
