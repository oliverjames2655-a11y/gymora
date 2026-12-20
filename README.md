# Gymora

Mobile-first gym desk for memberships, check-ins, a small store, and payments. The Next.js app talks only to the Node API. The API stores data in Supabase, or in a local JSON file when Supabase is not configured.

## Run it locally

```bash
cd backend
npm install
npm run dev
```

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. The API listens on http://localhost:4000.

Without Supabase keys, the API seeds `backend/data/db.json` the first time it starts. Delete that file to reset the demo.

## Use Supabase

1. Create a project at https://supabase.com.
2. Open the SQL editor and run `supabase/schema.sql`.
3. Copy `backend/.env.example` to `backend/.env` and set:

```
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
GATE_SECRET=a-long-random-string
```

4. Restart the API. An empty database is seeded once with the demo gym.

Use the **service role** key only on the server. The browser never receives it. Row level security is enabled and the anon key has no policies, so the tables are not public.

## Sign in with Supabase

1. Apply the full `supabase/schema.sql` in the Supabase SQL Editor, even if you previously created the tables. The last statements add account links to existing tables without deleting data.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `frontend/.env.local` using the **same project** as the backend. Use the `sb_publishable_...` key (or legacy `anon` key), never the backend secret. Restart both dev servers to load the settings. `/api/health` should report `auth: true`.
3. In Supabase **Authentication → Users**, create an email/password user with **Auto Confirm User** selected. Link it to the app from `backend/`:

   ```sh
   npm run create-login -- --as vendor-owner --email you@example.com
   ```

   Use `gym-owner` or `gym-desk` for gym staff. Use `member` after adding the member with that email in the gym app. One Auth user can use both portals if linked to both. The command keeps their password unchanged. Re-run it for existing logins provisioned before account links were added; a matching email alone no longer grants access.
4. Open `/login` to sign in. Vendor owners/admins can provision more team logins from **Vendor → Team**. The production API requires Supabase Auth and a random `GATE_SECRET` of at least 32 characters.

For **Forgot password**, enable the Email provider and add your exact reset URL under Supabase **Authentication → URL Configuration → Redirect URLs**, e.g. `http://localhost:3000/reset-password` (and the equivalent deployed HTTPS URL). Open the emailed reset link in the browser that requested it.

Plans: Monthly Rs 6,000, Quarterly Rs 16,000, Annual Rs 55,000. The gate QR changes every 30 seconds. The member check-in page is `/check-in?code=...`.

## Gym white labeling

Every gym has its own address: `http://localhost:3000/<gym-slug>` (for example `/gympulse-dha`). `/` opens the live gym. In **Vendor → Gyms → Onboard gym** (or **Edit** on a gym page) set the address, upload a logo, and pick the primary and secondary colours (fixed swatches or a custom colour) and a surface palette. The owner and member apps at that address use the logo and colours, with a dark/light switch in the header. The vendor console keeps its own look and also has the switch.

For an existing Supabase project, run `supabase/branding-migration.sql` once in the SQL editor. It only adds columns and fills addresses from gym names.

Each gym has its own data: members, payments, check-ins, store items and requests carry a `gym_id`, and the API only reads and writes the rows of the gym whose address the app is open at. A gym user only gets in at their own gym's address; a member only at the gym they joined. A newly onboarded gym's portal opens right away with no members and the standard store price list (stock 0). For an existing Supabase project, run `supabase/gym-data-migration.sql` once: it adds the columns, gives every existing row to the live gym, and makes a mobile number unique per gym instead of across all gyms. It deletes no rows.

## Vendor console

`/vendor` is the full-width console for the company selling GymPulse to gyms. It covers:

- **Overview:** MRR, collections, gyms running, sales across all gyms, gyms needing attention, renewals, and top gyms.
- **Gyms:** card or table view with filters. Each gym page has plan changes, renewals, suspend/reactivate, license cancellation, invoices, the account manager, and notes.
- **Subscriptions, Billing, Plans** (editable prices and limits), **Team** (add users, change roles, disable, remove), and **Activity** (audit log).

Roles: Owner and Admin can do everything. Account managers onboard gyms, change plans and record payments. Support can only add notes. Viewers are read-only. The API checks the role on every change.

"GymPulse DHA" is the demo gym app itself. Suspending or cancelling its license blocks the gym app at `/` and makes its write endpoints return 403.

Without Supabase, vendor data lives in `backend/data/vendor.json`; delete it and restart the API to reset. With Supabase, the vendor tables come from the same `supabase/schema.sql`.

The “Signed in as” picker and mock member payment are local demo features only, when the API is started without Supabase. With Supabase enabled, the API uses the verified Auth session and linked account for all protected operations.
