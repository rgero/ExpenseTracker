# Expense Tracker

A React, TypeScript, Tailwind CSS, Supabase, and TanStack Query application for managing shared household expenses.

## Project layout

- `src/components/app/` contains the app entry and authentication gate.
- `src/components/dashboard/` contains balances and recent expense activity.
- `src/components/expenses/` contains expense forms and feature-local query hooks.
- `src/components/households/` contains household setup, the `/household` settings page, and feature-local query hooks.
- `src/components/profile/` contains profile settings and feature-local query hooks.
- `src/context/` contains shared authentication and React Query providers.
- `src/services/` contains Supabase access, database types, and profile/expense/household operations.
- `supabase/migrations/` contains versioned database schema, RLS policies, and transactional functions.

## Supabase setup

1. Create a Supabase project.
2. Open the SQL Editor in the Supabase dashboard and run `supabase/migrations/20261027000000_initial_schema.sql`.
3. Run `supabase/migrations/20261027010000_profile_preferences.sql` to enable editable display names and default currency, then `supabase/migrations/20261028000000_profile_theme_mode.sql` to enable saved light/dark mode preferences. For an existing database, run only migrations that have not yet been applied.
4. Create a Discord application in the Discord Developer Portal. Under OAuth2, add Supabase's callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`) as a redirect URI. Copy the Discord client ID and client secret into Supabase's Discord provider settings, then enable the provider.
5. Set the Supabase Site URL to `http://localhost:5173` and add `http://localhost:5173/**` to the allowed redirect URLs so invite query parameters survive Discord sign-in. Add the deployed app URL with `/**` before production use.
6. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project URL and publishable/anon key from Supabase.
7. Optionally set `VITE_AUTH_REDIRECT_URL=http://127.0.0.1:5173/` in your local `.env` or `.env.local` to override the return URL after Discord sign-in. Leave it blank to return to the current page. Household `join` invite parameters are preserved. In Supabase **Authentication > URL Configuration > Redirect URLs**, allow `http://127.0.0.1:5173/**` (or `http://localhost:5173/**` if that is the host you use). The hosts are not interchangeable. Supabase falls back to its Site URL when a requested redirect is not allowed, which can send local sign-ins to production. Restart Vite after changing environment values, and leave this override unset in production builds.

The app only uses the publishable/anon key in the browser. Never put a Supabase service-role key in a `VITE_` variable. Database reads are constrained by row-level security, and writes use authenticated database functions.

## Run locally

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Set the environment values in `.env.local` before signing in. The development server runs at `http://localhost:5173` by default.

## Verify

```powershell
npm run build
npm run lint
```

## Data behavior

- Each user can have one active household. Archived memberships and expense history are retained.
- Users can edit their display name and default currency in Profile settings. The default currency only prefills new expenses; existing expenses keep their saved currencies.
- Profile settings also includes a Dark mode switch. Save settings to apply the mode throughout the app and store it on your Supabase profile for future sessions and other devices. Existing and new profiles default to light mode; before a profile loads and while signed out, the app follows the device color scheme.
- Each expense stores integer minor units and its own three-letter currency code. Balances are shown separately by currency; no currency conversion is performed.
- Recent expenses use stacked cards on phones (below 600px) and a table on larger screens. Both layouts show the same details and edit/delete controls.
- Deleting an expense requires confirmation in an app dialog. Failed deletions keep the dialog open with an error so you can retry or cancel.
- Splits may be equal or explicit percentages totaling 100%. The database allocates any minor-unit remainder deterministically.
- Join codes are random, stored as hashes, expire after 30 days, and are shown only when created or regenerated.
- QR codes contain a public join URL with the invite token. Anyone holding that link can join while it remains valid; regenerating the invite invalidates the previous link. Treat invite links like passwords and share them only with intended household members.
- Household reads and writes are restricted by membership and role policies. Expense writes and their split rows are atomic database operations.