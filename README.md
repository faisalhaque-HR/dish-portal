# One Dish Party portal

A small, free-tier-friendly web app for office "one dish party" events. Employees sign in with their company email, say what dish they will bring and what they would like to eat, and everyone sees a live list. Admins create events, close or reopen sign-ups, remove entries and export an XLSX.

Reusable for any potluck-style event (create a new event from the admin view).

## Features
- Company-email-only access (one allowed domain)
- Event admin: create, close/reopen, delete, remove entries, **XLSX export** (Dishes + Summary sheets)
- Mandatory office-location dropdown, with a filter to see who brings what per office
- Live list, dish-type emoji, wish list with votes, "I'll bring it" button, admin summary
- Light on the database: one `/api/state` request, 10 s server cache, polling only while the tab is visible

## Stack
Next.js (App Router, plain JS), React, Neon Postgres (`@neondatabase/serverless`), Neon Auth / Managed Better Auth (`@neon/auth`), `exceljs`. Designed for Vercel + Neon free plans.

## Setup
1. **Neon:** create a project. In the SQL Editor run [`schema.sql`](schema.sql).
2. **Neon Auth:** enable Auth for the project (Managed Better Auth) and make sure Email OTP sign-in is available. Copy the Auth URL into `NEON_AUTH_BASE_URL`.
3. **Environment variables:** see [`.env.example`](.env.example). Required: `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `ALLOWED_DOMAIN`, `ADMIN_EMAILS`, `NEXT_PUBLIC_OFFICE_LOCATIONS`.
4. **Run locally:** `npm install`, then `npm run dev`, open http://localhost:3000. (Add `http://localhost:3000` as a trusted origin in Neon Auth if sign-in is refused.)
5. **Deploy (Vercel):** import the repo, add the same environment variables, deploy. Then add your deployed URL (and any alias) as a **trusted origin** in Neon Auth, otherwise sign-in fails.
6. Open the site, sign in with an admin email (you get a 6-digit code by email), and create an event.

`NEXT_PUBLIC_OFFICE_LOCATIONS` is baked in at build time: redeploy after changing it.

## Sign-in model and security notes
- **Default:** everyone signs in with an emailed 6-digit code (Neon Auth).
- **Optional `QUICK_LOGIN=1`:** non-admin users sign in with only their company email and **no code**. Only for low-stakes internal use: nothing proves the email belongs to the person typing it, so someone could act under a colleague's name. Admin emails are never allowed through this path; they always need the emailed code, and the admin check is by `ADMIN_EMAILS`.
- All data access and admin actions are checked on the server. IDs are validated, the XLSX export guards against spreadsheet formula injection, and the location is validated against the allowed list.
- Neon Auth's shared development email sender can be slow or land in spam. For a real rollout configure your own email provider.
- Never commit `.env*` files or real secrets.

## Cleaning up after an event
Export the XLSX first, then delete the event (entries and votes are removed with it), or delete the Neon/Vercel projects if you no longer need the portal.

## Status
Built for one internal event. The app builds and was used in production for that event. These setup steps are written from that deployment and have not been re-run on a brand-new project.

## License
MIT, see [LICENSE](LICENSE).
