# Expense Tracker

A website for tracking and splitting shared household expenses. It replaces our Google Spreadsheet, which became unwieldy as the data grew.

## Features

- Sign in with Discord.
- Create a household or join one with an invite link or QR code.
- Add, edit, and delete expenses, split equally or by percentage.
- Per-currency balances showing what you are owed, what you owe, and your net position.
- Search expenses by name or description, and filter by payer and date range.
- Household and profile settings, including a light/dark theme.

## Tech stack

React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, and Supabase (Postgres, auth, and row-level security).

## Repository layout

| Path | Contents |
| --- | --- |
| [`Tracker/`](./Tracker) | The web app. See its [README](./Tracker/README.md) for setup, scripts, and deployment. |
| [`Planning.md`](./Planning.md) | Original requirements and design notes. |

## Quick start

```powershell
cd Tracker
npm install
Copy-Item .env.example .env.local   # then fill in your Supabase values
npm run dev
```

The Supabase project, Discord login, and environment variables must be configured first. See [Tracker/README.md](./Tracker/README.md#supabase-setup).

## About this project

I also use this project to experiment with AI tools and learn to use them more effectively. It is largely written by Copilot.