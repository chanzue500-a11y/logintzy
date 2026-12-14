# Tunnel Bear Login Animation

A delightful login form implementation inspired by [The Tunnel Bear](https://www.tunnelbear.com/account/login) by Kadri Jibraan. This project recreates the charming bear animation that responds to user input and focus states.

## Features

- Interactive bear animation that responds to email input length
- Playful hide animation when focusing on the password field
- Supabase-backed profile creation, reading, and name updates
- Clean, modern UI with Tailwind CSS

## Project Structure

The app UI, hooks, reusable data helpers, and Supabase schema are kept in focused folders:

```
.
├── src/
│   ├── app.tsx
│   ├── components/       # Login, account, and shared UI
│   ├── hooks/            # Bear animation and image loading
│   ├── lib/              # Supabase client and profile queries
│   └── assets/           # Icons and bear animation images
└── supabase/
    └── schema.sql        # Profiles table, policies, and triggers
```

## Technical Details

- Built with React 19 and TypeScript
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

On registration, Supabase Auth handles the email and password; the password is not copied into the `profiles` table. A database trigger creates each profile with the first name and last name from signup metadata. If a profile row is missing, the signed-in user can create one. Users can read and update only their own profile; row-level security and column grants protect other rows and immutable fields. Account deletion is not exposed by the app.

On the login form, **Remember me** keeps the Supabase session in local storage across browser restarts. When unchecked, the session uses session storage and ends when the browser tab/session closes.

After login or signup email verification, the app shows a simple home screen with the signed-in user's name and email. The **Log out** button ends the current local session.

## Credits

This project is a React implementation inspired by [The Tunnel Bear](https://www.tunnelbear.com/account/login) login form created by Kadri Jibraan. All bear animations and design concepts are credited to the original work.

## License

This project is for educational purposes only. The original design and animations are property of TunnelBear.
