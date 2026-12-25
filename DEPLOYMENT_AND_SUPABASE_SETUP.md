# ZeeeSite — Seasonal Event Management Backend Setup & Deployment Guide

This guide explains how to connect your existing website (`https://zeeesite.vercel.app/`) to **Supabase** so you can manage and switch seasonal campaigns (Black Friday, Christmas, New Year, Valentine's Day, Easter, Summer Sale, Halloween, Cyber Monday, Independence Day, and unlimited custom events like Eid Sale) from `/admin` in real time without redeploying.

---

## 1. Create Supabase Project & Run Database Migration
1. Go to [https://supabase.com](https://supabase.com) and create a new project.
2. Open **SQL Editor** in your Supabase dashboard.
3. Copy the entire contents of `supabase/migrations/001_seasonal_events.sql` and run it.
   - This creates `events`, `banners`, `promotional_posts`, `highlights`, `site_settings`, and `admin_users`.
   - Enforces a single active event at a time (`idx_events_single_active` + `activate_seasonal_event` RPC).
   - Enables Row Level Security (RLS), creates the `campaign-media` Storage bucket, enables Supabase Realtime, and seeds the 9 default seasonal events (all initially **inactive** so your original website remains untouched).

---

## 2. Create Your Admin Account
1. In Supabase Dashboard, go to **Authentication → Users → Add user** and create your admin user (email + password).
2. Copy that user's **User UID** from Authentication → Users.
3. Run this SQL in the Supabase SQL Editor to grant admin access:
   ```sql
   insert into public.admin_users (user_id, email, role)
   values ('PASTE_USER_UUID_HERE', 'your-admin@email.com', 'admin');
   ```
   *(Only users listed in `admin_users` can log into `/admin` or call `/api/admin/*`.)*

---

## 3. Configure Environment Variables

### On Vercel (Production)
In **Vercel Dashboard → Your Project → Settings → Environment Variables**, add:
- `SUPABASE_URL` — Project URL (e.g. `https://xxxx.supabase.co`)
- `SUPABASE_ANON_KEY` — Project `anon` public key
- `SUPABASE_SERVICE_ROLE_KEY` — Project `service_role` secret key *(server-side only; never exposed to browser)*

### On Localhost
Create `.env.local` in the project root (copy `.env.example`) and fill in the same 3 values, then run `node server.js` (`http://localhost:8080/admin`).

---

## 4. How Real-Time Switching Works
- When **no event is active**, the public website displays its exact original content (`index.html`).
- When you activate an event in `/admin`, `activate_seasonal_event` atomically turns off any previous event and activates the selected one.
- `seasonal-sync.js` listens to **Supabase Realtime** (`site_settings`, `events`, `banners`, `promotional_posts`, `highlights`) and immediately updates the hero slider, promotional grids, and highlights in the browser—**no Vercel redeployment required**.
