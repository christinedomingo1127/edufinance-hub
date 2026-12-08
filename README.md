# EduFinance Hub

A responsive educational-finance community website built with React, Vite, and Supabase.

## Features
- Email/password registration and sign-in
- Student, educator, and finance professional profiles
- Shared discussions stored in PostgreSQL
- Comments and likes
- Search and category filtering
- Articles, future trends, resources, and About pages
- Row Level Security (RLS) policies in the included SQL schema

## 1. Create the Supabase backend
1. Create a project at https://supabase.com/.
2. Open **SQL Editor** in the Supabase dashboard.
3. Paste and run `supabase/schema.sql`.
4. Open **Project Settings → API** (or the API keys page).
5. Copy the Project URL and the anon/public publishable key.

## 2. Configure the website
1. Install Node.js (LTS) from https://nodejs.org/.
2. Extract this project ZIP and open its folder in a terminal.
3. Run `npm install`.
4. Copy `.env.example` to `.env`.
5. Add your Supabase URL and anon/publishable key to `.env`:
   ```
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
   ```
6. Run `npm run dev` and open the local address shown in the terminal.

## 3. Publish online with Vercel
1. Push the project folder to a private or public GitHub repository.
2. Import that repository at https://vercel.com/.
3. Set the build command to `npm run build` and output directory to `dist`.
4. Add the two environment variables from `.env` in Vercel project settings.
5. Deploy.
6. In Supabase Authentication URL Configuration, add your deployed website URL to **Site URL** and **Redirect URLs**.

## Important security notes
- Only use the Supabase anon/publishable key in the frontend. Never put a Supabase service-role key in browser code or commit it to Git.
- Keep Row Level Security enabled. The included SQL creates policies for public reading and authenticated user-owned writes.
- Before a public launch, add moderation/reporting, spam protection, email verification, backups, and a clear privacy policy/community guidelines.
- The app currently supports sign-in, sign-up, posting, comments, and likes. Admin moderation and password reset flows are not yet implemented.
