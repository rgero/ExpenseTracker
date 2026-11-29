# Expense Tracker

A React, TypeScript, Tailwind CSS, Supabase, and TanStack Query application for managing shared household expenses.

## Project layout

- `src/components/app/` contains the app entry and authentication gate.
- `src/components/header/` contains the shared header, profile dropdown, and individually separated menu options.
- `src/components/dashboard/` contains the dashboard page and balance cards.
- `src/components/expenses/` contains the expense list, search/filters, dialogs, utilities, and feature-local query hooks.
- `src/components/households/` contains household setup, the `/household` settings page, and feature-local query hooks.
- `src/components/profile/` contains profile settings and feature-local query hooks.
- `src/components/ui/` contains shared Tailwind-based primitives (buttons, fields, modal, alerts, icons).
- `src/context/` contains shared authentication and React Query providers.
- `src/services/` contains Supabase access, database types, and profile/expense/household operations.
- `supabase/migrations/` contains versioned database schema, RLS policies, and transactional functions.

## Supabase setup

1. Create a Supabase project.
2. Open the SQL Editor in the Supabase dashboard and run `supabase/migrations/20261027000000_initial_schema.sql`.
3. Run `supabase/migrations/20261027010000_profile_preferences.sql` to enable editable display names and default currency, then `supabase/migrations/20261028000000_profile_theme_mode.sql` to enable saved light/dark mode preferences. Run `supabase/migrations/20261108000000_preserve_profile_display_name.sql` to keep Discord profile updates from overwriting a user's chosen display name. For an existing database, run only migrations that have not yet been applied.
4. Create a Discord application in the Discord Developer Portal. Under OAuth2, add Supabase's callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`) as a redirect URI. Copy the Discord client ID and client secret into Supabase's Discord provider settings, then enable the provider.
5. Set the Supabase Site URL to `http://localhost:5173` and add `http://localhost:5173/**` to the allowed redirect URLs so invite query parameters survive Discord sign-in. Add the deployed app URL with `/**` before production use.
6. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project URL and publishable/anon key from Supabase.
7. Optionally set `VITE_AUTH_REDIRECT_URL=http://127.0.0.1:5173/` in your local `.env` or `.env.local` to override the return URL after Discord sign-in. Leave it blank to return to the current page. Household `join` invite parameters are preserved. In Supabase **Authentication > URL Configuration > Redirect URLs**, allow `http://127.0.0.1:5173/**` (or `http://localhost:5173/**` if that is the host you use). The hosts are not interchangeable. Supabase falls back to its Site URL when a requested redirect is not allowed, which can send local sign-ins to production. Restart Vite after changing environment values, and leave this override unset in production builds.

The app only uses the publishable/anon key in the browser. Never put a Supabase service-role key in a `VITE_` variable. Database reads are constrained by row-level security, and writes use authenticated database functions.

Before deploying the sortable expense list, apply `supabase/migrations/20261111000000_profile_expense_sort.sql`. It adds per-user sort column and direction preferences, defaulting existing and new profiles to Date descending. Apply this migration before the frontend update because profile queries select these columns. Existing profile row-level security continues to limit preference updates to the signed-in user.

Before deploying three-decimal expense storage, apply `supabase/migrations/20261129000000_three_decimal_minor_units.sql`. It converts existing expense and split totals from legacy currency-specific minor units into the new thousandth-unit scale. Deploy it before the updated frontend so old totals are not interpreted with the wrong scale.

## Run locally

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Set the environment values in `.env.local` before signing in. The development server runs at `http://localhost:5173` by default.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server. |
| `npm run build` | Type-check and create a production build in `dist/`. |
| `npm run lint` | Lint with oxlint. |
| `npm run preview` | Serve the production build locally. |
| `npm test` | Run the test suite once (Vitest). |
| `npm run test:watch` | Re-run tests on change. |
| `npm run coverage` | Run tests with a v8 coverage report (`coverage/`). |

Run `npm run build`, `npm run lint` and `npm test` before committing. There is no CI; checks run locally.

## Testing

Tests live in `test/` (outside `src/`) and use Vitest, jsdom and React Testing Library. Supabase is never contacted: services are tested against a fake client, and component tests mock the service modules.

| Path | Covers |
| --- | --- |
| `test/services/` | Service layer (expenses, households, profiles, Supabase client setup). |
| `test/context/` | `AuthProvider` and `AppThemeProvider`. |
| `test/components/**/hooks/` | TanStack Query hooks (queries, mutations, cache invalidation). |
| `test/components/` | UI primitives, expense, dashboard, household, profile and app components. |
| `test/utils/` | Shared helpers: data factories, fake Supabase client, `renderWithProviders`. |

SQL migrations and real RLS/RPC behavior are not covered; they need a live Supabase project.

## Deployment

The `Dockerfile` builds the app and serves `dist/` with `serve` on port 8475; `serve.json` rewrites all routes to `index.html` for client-side routing. `dockerBuild.sh` builds and pushes the image, and `docker-compose.yml` runs it behind Traefik using environment values from `.env`.

`VITE_` values are embedded at build time, so provide them in `.env` before building the image.

## Data behavior

- Each user can have one active household. Archived memberships and expense history are retained.
- Users can edit their display name and default currency in Profile settings. The default currency only prefills new expenses; existing expenses keep their saved currencies.
- Profile settings also includes a Dark mode switch. Save settings to apply the mode throughout the app and store it on your Supabase profile for future sessions and other devices. Existing and new profiles default to light mode; before a profile loads and while signed out, the app follows the device color scheme.
- Each expense stores integer thousandth units and its own three-letter currency code. Balances are shown separately by currency; no currency conversion is performed. Display precision remains specific to the currency.
- Expenses show the first 10 in the selected order, defaulting to the latest 10. Click Expense, Date, Paid by, or Amount to sort; click the active header again to reverse direction. Phones have a column selector and direction button. Changing columns starts ascending. Sorting is saved automatically to your profile and restored on other devices when the profile loads; failed saves show a retry option.
- Sorting applies to all matching expenses before the ten-item limit. Search by name or description and filter by payer and date range to see every match without that limit; balances always cover all expenses. Amount sorting compares numeric currency units using each currency's decimal precision, without exchange-rate conversion.
- Expenses use stacked cards on phones (below 640px) and a table on larger screens. Both layouts show the same details and edit/delete controls.
- Deleting an expense requires confirmation in an app dialog. Failed deletions keep the dialog open with an error so you can retry or cancel.
- Splits may be equal or explicit percentages totaling 100%. The database allocates any minor-unit remainder deterministically.
- Join codes are random, stored as hashes, expire after 30 days, and are shown only when created or regenerated.
- QR codes contain a public join URL with the invite token. Anyone holding that link can join while it remains valid; regenerating the invite invalidates the previous link. Treat invite links like passwords and share them only with intended household members.
- Household reads and writes are restricted by membership and role policies. Expense writes and their split rows are atomic database operations.
- The top-right profile button opens the same menu on desktop and mobile for household/dashboard navigation, Profile settings, and Sign out. Select an option, click outside, or press Escape to close it. Keyboard users can open with Enter, Space, or the arrow keys, move with arrows or Home/End, and Tab out.