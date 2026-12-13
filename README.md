# Vibe — Hang out with friends

Vibe is a casual, mobile-first chat web app where Instagram meets Discord — built for hanging out with friends, sharing 24-hour stories, and running private Hangouts (servers) on a **$0 budget** (GitHub + Vercel Hobby + Supabase Free Tier).

## Features

- **Demo Mode out of the box**: Works immediately with local demo data before connecting Supabase.
- **Auth & Onboarding**: Email/password + Google sign-in, plus first-time profile setup (`@username`, display name, avatar, short bio).
- **Hangouts (Servers) & Channels**: Create or join Hangouts via invite code with real-time `#general`, `#memes`, and custom text channels.
- **DMs & Group Chats**: 1:1 and small friend groups with live typing indicators, read receipts, and online presence via Supabase Realtime Presence & Broadcast.
- **Rich Messages**: Plain-text rendering (XSS-safe), `@mention` highlights, client-side compressed image uploads (under 500 KB), GIF links, replies, edit/delete own messages, and emoji reactions.
- **24-Hour Stories**: Horizontal ring-avatar row and full-screen viewer with photo/text stories and instant DM replies. Expiry is enforced by `expires_at` in SQL queries and RLS (zero cron jobs needed).
- **Instagram-Style Profiles**: 3-column photo grid, bio, friend count, and friend request / block controls.
- **Themes & PWA**: Dark (default), Light, and Neon themes, custom accent color picker, responsive mobile bottom tabs + desktop rail, and installable PWA support.

---

## Deploy for $0 (Step-by-Step)

### 1. Create a free Supabase project & run the schema
1. Go to [supabase.com](https://supabase.com) and create a free project (no credit card required).
2. Open **SQL Editor** → **New query**.
3. Copy the entire contents of `supabase/schema.sql` from this repo and click **Run**.
   - This creates all tables, indexes, strict Row Level Security (RLS) policies, storage buckets (`avatars`, `chat-media`, `stories`), and Realtime publications.

### 2. Enable Email & Google Auth providers
1. In your Supabase dashboard, go to **Authentication** → **Providers**.
2. Keep **Email** enabled.
3. (Optional) Enable **Google** by pasting your Google Cloud OAuth Client ID and Client Secret.

### 3. Configure Auth Redirect URLs
1. Go to **Authentication** → **URL Configuration**.
2. Set **Site URL** to your deployed Vercel URL (for example, `https://your-vibe-app.vercel.app`).
3. Under **Redirect URLs**, add both:
   - `http://localhost:3000/**` (for local development)
   - `https://your-vibe-app.vercel.app/**` (your production Vercel URL)

### 4. Push to GitHub
```bash
git init
git add .
git commit -m "Initial Vibe chat app"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/vibe-chat.git
git push -u origin main
```
*(Note: `.gitignore` excludes `.env*`, `node_modules`, and `dist` so secrets are never committed.)*

### 5. Deploy on Vercel (Hobby Free Tier)
1. Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
2. Vercel auto-detects Vite (`npm run build` → `dist/`) and uses `vercel.json` for SPA routing.
3. Add these two **Environment Variables** from Supabase (**Project Settings** → **API**):
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase `anon` public key
   - **Never** add or expose the `service_role` key in the frontend.
4. Click **Deploy**.

### 6. Free-Tier Inactivity Note
Supabase free-tier projects automatically pause after about **7 days of inactivity**. If your app stops loading data after a quiet week, open your Supabase dashboard and click **Resume project** — it wakes back up in one click with all data intact.

---

## Local Development

```bash
cp .env.example .env.local
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or leave blank for Demo Mode)
npm install
npm run dev
```

Scripts:
- `npm run dev` — start local dev server on port 3000
- `npm run build` — build static production bundle into `dist/`
- `npm run preview` — preview production build locally

---

## Privacy & Security

- **What data is stored**:
  - **Profile**: email (in Supabase Auth), `@username`, display name, bio, avatar image, theme, and accent color preference.
  - **Social graph**: friend requests, accepted friendships, and block lists.
  - **Content**: Hangout channels, DM/group messages, compressed images, reactions, 24-hour stories, profile grid photos, and safety reports you submit.
- **Access & Safety**:
  - All database reads/writes are gated by PostgreSQL Row Level Security (RLS) so only chat/server members can read messages, only authors can edit/delete their own messages, and blocked users cannot message you or view your stories.
  - All user text is rendered as plain text (no raw HTML injection) with length limits enforced both in UI and database constraints.
  - Every message and profile includes **Report** and **Block** controls.
- **How to delete your data**:
  - Open **Profile** → **Settings** → **Delete My Account & Data**.
  - This calls the `delete_my_account()` SQL function, permanently deleting your authentication record and cascading to your profile, friendships, messages, reactions, stories, and grid posts.
  - In Demo Mode, clicking **Delete My Account & Data** clears all local browser storage (`localStorage`).
