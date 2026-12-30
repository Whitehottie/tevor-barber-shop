# Phase 1 — Supabase setup (yupxdvjkvmpvoipxyvfh)

Project URL: https://yupxdvjkvmpvoipxyvfh.supabase.co

## A. Database (SQL Editor)

Open: **Supabase Dashboard** → your project → **SQL Editor** → **New query**

### Step 1 — Main schema (required, run once)

1. Open `supabase/schema.sql` in this repo.
2. Copy **the entire file** into the SQL Editor.
3. Click **Run**.
4. Expect **Success** (creates tables, RLS, Hair cut service, sample barbers).

If you see errors like `relation already exists`, the schema was already applied — skip to Step 2.

### Step 2 — Extra migrations (run once each, in order)

Only needed if Step 1 ran on an **older** copy of schema, or you want service cleanup:

| Order | File | Purpose |
|-------|------|---------|
| 1 | `migrations/optional_nullable_pet_id.sql` | Safe if `pet_id` already nullable |
| 2 | `migrations/barber_system_fixes.sql` | Provider RLS + availability columns |
| 3 | `migrations/reset_barber_services.sql` | Remove legacy vet services |
| 4 | `migrations/add_veterinarian_availability_columns.sql` | Only if availability columns missing (legacy filename; alters `barbers` after rename) |
| 5 | `migrations/rename_veterinarians_to_barbers.sql` | **Run once** if your DB still has `veterinarians` / `veterinarian_id` |
| 6 | `migrations/add_barber_session_schedule.sql` | Slot interval + session start/end columns |
| 7 | `migrations/add_appointment_delete_policies.sql` | Assigned barbers can delete appointments |
| 8 | `migrations/add_barber_client_records.sql` | Admin barber walk-in / online daily records |
| 9 | `migrations/add_appointment_feedback.sql` | Client ratings & feedback for landing page |
| 10 | `migrations/add_client_appointment_history_visibility.sql` | Customers can remove closed appointments from their own history |
| 11 | `migrations/add_barber_avatar.sql` | Barber profile pictures (storage + avatar_url) |
| 12 | `migrations/add_account_avatar_policies.sql` | Customers can manage their own profile pictures |
| 13 | `migrations/add_appointment_completion_time.sql` | Record when an appointment is completed |
| 14 | `migrations/add_barber_owned_client_records.sql` | Give barbers ownership of their daily records |
| 15 | `migrations/add_admin_barber_record_roster.sql` | Let admins add and remove existing staff in Barber Records |

**Fresh project after current `schema.sql`:** Step 1 alone is usually enough. Run Step 2 files only if something still fails in the app.

## B. Authentication (required for sign-in)

1. **Authentication** → **Sign In / Providers** → **Email**
2. Turn **ON** / **Enable** the Email provider (if you see “Email logins are disabled”, this is off)
3. Enable **Allow new users to sign up** and turn off **Confirm email** for immediate sign-in.
4. Save and follow the [email and password signup guide](SETUP.md#email-and-password-sign-up).

## C. Local app (.env)

Already configured in project root `.env`:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Test locally:

```bash
npm install
npm run dev
```

Open http://localhost:5173

## D. Verify tables

**Table Editor** should show: `profiles`, `services`, `barbers`, `appointments`, `pets`

**services** should include **Hair cut**.

## E. Static admin account

Add `SUPABASE_SERVICE_ROLE_KEY` to `.env` (Settings → API → **service_role**), then:

```bash
npm run seed:admin
```

Sign in at `/signin`:

| Email | Password |
|-------|----------|
| `admin@tevors.com` | `admin123` |

Or run `npm run seed:demo` for admin + demo barber.

## F. Production later (Vercel)

Use the same two `VITE_*` variables in Vercel → Settings → Environment Variables, then redeploy.

**Authentication** → **URL configuration** → add your Vercel URL when you have it.
