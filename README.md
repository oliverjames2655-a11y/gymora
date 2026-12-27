# GymManagement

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

Open http://localhost:3000. The API listens on http://localhost:4400.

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

   Use `gym-owner` or `gym-desk` (a manager) for gym staff; the owner adds trainers in **Users**. Use `member` after adding the member with that email in the gym app. One Auth user can use both portals if linked to both. The command keeps their password unchanged. Re-run it for existing logins provisioned before account links were added; a matching email alone no longer grants access.
4. Open `/login` to sign in. Vendor owners/admins can provision more team logins from **Vendor → Team**. The production API requires Supabase Auth and a random `GATE_SECRET` of at least 32 characters.

For **Forgot password**, enable the Email provider and add your exact reset URL under Supabase **Authentication → URL Configuration → Redirect URLs**, e.g. `http://localhost:3000/reset-password` (and the equivalent deployed HTTPS URL). Open the emailed reset link in the browser that requested it.

Plans: Monthly Rs 6,000, Quarterly Rs 16,000, Annual Rs 55,000. 

## Attendance: entrance QR and location

The owner does two things once: **Settings → Gym location** (stand in the gym with a phone and press the button; it always saves, and a rough location can be corrected by pasting the exact point from Google Maps), and **Entrance QR** (scan the printed code stuck at the entrance; the screen can also make one to print). The scanned code is locked and works every day. To change it, unlock, then scan the new one; the old one expires at that moment.

After both are set, a member who signs in sees only the scan screen, and the API sends none of their data. A scan needs the active code and a location within 150 m of the gym (plus up to 100 m for the phone's own stated error, and up to 100 m for the saved gym location's, `backend/src/entrance.js`). It marks attendance and opens the portal until midnight, Pakistan time; a desk check-in opens it too. The member's location is checked, not stored. Both values live in `gyms.settings`, so `supabase/store-settings-migration.sql` must have been run. The camera and location need HTTPS, except on localhost.

## Landing page and signup

`/` is the public landing page. Its prices come from **Vendor → Plans** (`GET /api/plans`), so editing a plan there updates the page within about a minute. Plans taken off sale disappear from it.

`/signup` lets a visitor pick a plan, enter their gym and choose its look. `POST /api/signup` creates the gym on a 14-day trial of that plan and emails the owner's login. It takes no payment and makes no invoice: the chosen monthly or yearly billing is noted in **Vendor → Activity**, and the vendor collects payment and uses **Change plan** to convert the trial. The password goes only to the email address, an email that already has a login is refused, and signups are limited to 5 a day per visitor and 40 a day in total (`backend/src/vendor/signup.js`).

## Company details and policy pages

`/about`, `/contact`, `/terms`, `/privacy`, `/refund-policy` and `/service-policy` are the public pages a bank or payment gateway checks. The business name, address, phone, refund rule and time limits all come from `frontend/src/lib/company.ts`. A detail left as `null` shows on the site as a highlighted `[placeholder]`, so fill every one before publishing.

## Gym white labeling

Every gym has its own address: `http://localhost:3000/<gym-slug>` (for example `/gympulse-dha`). `/app` opens the live gym. In **Vendor → Gyms → Onboard gym** (or **Edit** on a gym page) set the address, upload a logo, and pick the primary and secondary colours (fixed swatches or a custom colour) and a surface palette. The owner and member apps at that address use the logo and colours, with a dark/light switch in the header. The vendor console keeps its own look and also has the switch.

For an existing Supabase project, run `supabase/branding-migration.sql` once in the SQL editor. It only adds columns and fills addresses from gym names.

Each gym has its own data: members, payments, check-ins, store items and requests carry a `gym_id`, and the API only reads and writes the rows of the gym whose address the app is open at. A gym user only gets in at their own gym's address; a member only at the gym they joined. A newly onboarded gym's portal opens right away with no members and the standard store price list (stock 0). For an existing Supabase project, run `supabase/gym-data-migration.sql` once: it adds the columns, gives every existing row to the live gym, and makes a mobile number unique per gym instead of across all gyms. It deletes no rows.

## Gym users, settings and store

A gym has three roles. An **owner** has every screen. A **manager** (`desk` in the database, called Staff before) sees every member. A **trainer** only sees the members the owner assigned to them in **Users → Assign members**, and cannot add members, renew plans or create app logins.

- **Permissions:** which screens managers and trainers get, one switch per screen and role, kept in `gyms.settings.permissions`. Only the owner has this screen until they switch it on for a role. Managers start with Dashboard, Members, Routines, Store and Payments; trainers with Members and Routines. A switched-off screen leaves the menu, and the API neither sends its data nor accepts its changes. A new screen goes into both `backend/src/permissions.js` and `frontend/src/lib/screens.ts`, and its routes use `screenOnly`.

- **Users:** the owner adds owners, managers or trainers with an email and password, changes roles, and turns access off. An email that already has a login is refused, and owners cannot change their own role or access.
- **Settings:** gym name, logo, theme and contacts, the timings/address/WhatsApp members see, membership fees, whether members can order, and the low stock limit. The web address does not change with the name.
- **Store:** owners and managers add products with a photo (shrunk in the browser, kept in `product_images`). **Out of stock** stops members buying; **Low stock** labels the item, and it also turns on by itself at the limit. Members can never order more than the units left. Hiding a product keeps past purchases.
- **Purchase history:** per member in **Store → History** and on the member's page. The API sends a member only their own.

For an existing Supabase project, run `supabase/roles-migration.sql` once: it allows the trainer role and adds each member's trainer. Until then everything else works, and adding a trainer is refused with a message naming the file.

Also run `supabase/store-settings-migration.sql` once. Until then the store and members keep working, but adding or editing products and saving new settings is refused with a message naming the file.

## Emails to members

When someone adds a member or gives them a login, the welcome mail goes from GymManagement's mailbox (`GYMORA_SMTP_USER`). Gmail does not let a mailbox send with another address in From, so the sender name shows the gym and its owner's sign-in email, like `Iron House (owner@gmail.com)`, and replies go to that owner.

A gym can send from its own Gmail or Google Workspace address instead: enter its **app password** in the signup form or in **Vendor → Gyms** (onboard or edit). The API signs in to Gmail to check it before saving, and keeps it encrypted in `gyms.settings` with a key made from `GATE_SECRET`. It never goes back to a browser. If Gmail later refuses it, the mail goes from GymManagement's mailbox and the person adding the member is told. Logins for gym users always come from GymManagement.

## Exercise routines

In the **Routines** tab the gym makes day-wise routines at three levels (beginner, advanced, pro): each day is a workout or an off day, and every exercise has sets, reps, rest and a tip. Start from a ready-made week or from scratch, then assign it to members from the routine or from a member's page. Editing a routine changes it for everyone on it; duplicate it first to change it for one member.

Members only see their own routine, in the **Workout** tab: the week, each day's exercises, and a step-by-step player with a rest timer. They can tick exercises for this week up to today, and the gym sees how many workouts they finished.

The **Workout** tab opens with a 3D body (three.js, `components/BodyMap.tsx`): the parts trained on the picked day are red and named, **All** shows the whole week, and tapping a part opens its exercises. The part comes from the exercise's name (`lib/muscles.ts`); the gym can change it under **Body part** in the routine form. The model, `public/models/body.glb`, is adapted from Z-Anatomy under CC BY-SA 4.0: keep the credit line under the body and `public/models/LICENSE.txt`.

A finished workout can be shared as a 9:16 story (`components/ShareStory.tsx`): the member turns the body, then shares a photo, or a turning video where the browser can record MP4, through the phone's own share menu. A website cannot post straight to a story, and the share menu needs HTTPS; without it the button saves the file. The streak counts workout days in a row, skipping rest days.

A routine can also be picked in the new member form, and **Edit** on a member's page changes their details and routine. The plan and dates only change through a renewal, and an email used to sign in cannot be edited.

For an existing Supabase project, run `supabase/routines-migration.sql` once. Until then the rest of the app works and routines stay empty.

## Vendor console

`/vendor` is the full-width console for the company selling GymPulse to gyms. It covers:

- **Overview:** MRR, collections, gyms running, sales across all gyms, gyms needing attention, renewals, and top gyms.
- **Gyms:** card or table view with filters. Each gym page has plan changes, renewals, suspend/reactivate, license cancellation, invoices, the account manager, and notes.
- **Subscriptions, Billing, Plans** (editable prices and limits), **Team** (add users, change roles, disable, remove), and **Activity** (audit log).

Roles: Owner and Admin can do everything. Account managers onboard gyms, change plans and record payments. Support can only add notes. Viewers are read-only. The API checks the role on every change.

"GymPulse DHA" is the demo gym app itself. Suspending or cancelling its license blocks the gym app at `/app` and makes its write endpoints return 403.

Without Supabase, vendor data lives in `backend/data/vendor.json`; delete it and restart the API to reset. With Supabase, the vendor tables come from the same `supabase/schema.sql`.

The “Signed in as” picker and mock member payment are local demo features only, when the API is started without Supabase. With Supabase enabled, the API uses the verified Auth session and linked account for all protected operations.
