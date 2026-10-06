# Aaslema — Tunisia Travel Guide

Community travel guide for backpackers and bikepackers exploring Tunisia: city guides
for all 24 governorates, an AI trip planner (Gemini), and a nomad community forum.

## Stack

- **Frontend**: React 19 + Vite + Tailwind CSS 4 + motion
- **Backend**: Express (serves the SPA + Gemini API proxy in `server.ts`)
- **Database / Auth / Storage**: [Supabase](https://supabase.com) (project `Aaslema`, `ppgcxxerezykivzfdktx`, eu-west-1)
  - Postgres with Row Level Security on every table
  - Like/comment counters maintained by DB triggers (no client-side increments)
  - `images` storage bucket (public URLs, per-user upload folders)
  - Auth: Google OAuth + email magic links

## Run locally

1. `npm install`
2. Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` (the AI planner
   falls back to a built-in offline itinerary generator without it)
3. `npm run dev` → http://localhost:3000

`npm run build` + `npm start` for production.

## Supabase notes

- Client config lives in [src/lib/supabase.ts](src/lib/supabase.ts) (publishable key —
  safe in the browser; RLS guards all data). Override via `VITE_SUPABASE_URL` /
  `VITE_SUPABASE_ANON_KEY`.
- **Google sign-in**: enable the Google provider in the Supabase dashboard
  (Authentication → Providers → Google) with your Google OAuth client ID/secret.
  Until then, email magic-link sign-in works out of the box.
- **When deploying**: set the Site URL and redirect URLs in
  Authentication → URL Configuration to your production domain.

### Tables

`profiles`, `posts`, `post_likes`, `comments` (replies via `parent_id`),
`comment_likes`, `city_stats`, `city_likes`, `moments`, `ai_plans`, `reports`.
A trigger on `auth.users` auto-creates the profile row on signup.
