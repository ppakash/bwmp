# Google login + arcade UI update

This update adds a working Supabase Google OAuth flow in the app code, first-login username selection, and distinct login-day tracking. It also introduces an arcade-inspired type system while keeping the existing cream / black / red / green / mustard palette and the single continuous game shell.

## Important: Supabase was not disabled

The movie-question and movie-autocomplete API routes already use the server-side Supabase client. The Google button was disabled in the previous UI because Google OAuth had not yet been wired into the app. The browser now uses only the public Supabase anon/publishable key; the server secret remains server-only.

## 1. Keep your existing server environment variables

Do not overwrite or share your `.env.local`. Keep the values you already use for the question bank:

```env
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SECRET_KEY=YOUR_EXISTING_SECRET_KEY
```

Add these two browser-safe variables to the same `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_OR_PUBLISHABLE_KEY
```

Use the same project URL as `SUPABASE_URL`. Get the anon/publishable key from Supabase Project Settings → API Keys. Never put the secret/service-role key in a `NEXT_PUBLIC_` variable.

## 2. Apply the new profile migration

In Supabase → SQL Editor, run:

`supabase/migrations/002_user_profiles_and_login_days.sql`

This creates `public.users`, with a unique username, user ID, distinct login-day count, and latest login date. The login-day count uses Asia/Kolkata calendar dates and increments at most once per date. It is not a consecutive-day streak.

## 3. Configure Google as an OAuth provider

1. In Google Cloud Console, create/select a project and configure the OAuth consent screen.
2. Create an OAuth Client ID with application type **Web application**.
3. Add this as an Authorized redirect URI in Google Cloud:
   `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`
4. Copy the Google Client ID and Client Secret.
5. In Supabase → Authentication → Sign In / Providers → Google, enable Google and paste the Client ID and Client Secret. Save.
6. In Supabase → Authentication → URL Configuration, add these redirect URLs:
   - `http://localhost:3000/auth/callback`
   - Your deployed site's exact callback, for example `https://your-domain.com/auth/callback`

Use the exact Supabase project reference in the Google redirect URI. Do not use the website callback URL as Google's Authorized redirect URI; Google redirects to Supabase, and Supabase redirects back to the app.

## 4. Restart the app

After saving `.env.local`, stop and restart the development server:

```bash
npm run dev
```

## User experience now wired

- Entry offers Continue with Google or Enter as a guest.
- Google sign-in returns to `/auth/callback`.
- First-time Google users choose a 3–20 character username.
- Returning users keep their Supabase session and can continue into the game.
- Guest play remains available without creating an account.
- Both paths enter the same mode → category → 10-question round → results flow.
- The existing 15-second timer, strict prefix autocomplete, and one-question-per-movie round selection remain intact.
- Account sign-out is available in the header.

## Current scope / not yet implemented

Authentication and profile/login-day tracking are wired. Persistent game history, saved scores, public leaderboards, and Fan Battles still need their own game-results schema and UI implementation. The current guest result remains session-only.

## Fonts

The UI uses Google Fonts: Righteous for display headings, Space Grotesk for body/UI text, and Press Start 2P for small arcade-style labels. These load from Google Fonts at runtime. If you prefer self-hosted fonts, we can bundle licensed font files locally in a later pass.
