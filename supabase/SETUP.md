# PawBook — Supabase setup guide

## Part 1: Create your Supabase project

1. Go to [https://supabase.com](https://supabase.com) and sign in (or create an account).
2. Click **New project**.
3. Fill in:
   - **Name**: `pawbook` (or any name)
   - **Database password**: choose a strong password and save it somewhere safe
   - **Region**: pick the closest region to you
4. Click **Create new project** and wait ~2 minutes for provisioning.

## Part 2: Run the database schema

1. In your project, open **SQL Editor** (left sidebar).
2. Click **New query**.
3. Open `supabase/schema.sql` from this repo, copy **all** of it, paste into the editor.
4. Click **Run** (or Ctrl+Enter).
5. You should see **Success** — tables, RLS policies, and sample services/vets are created.

### Barber-owned client records

Run [add_barber_client_records.sql](migrations/add_barber_client_records.sql) and [add_barber_owned_client_records.sql](migrations/add_barber_owned_client_records.sql) first if they have not been applied. Then run [add_admin_barber_record_roster.sql](migrations/add_admin_barber_record_roster.sql) in the Supabase SQL Editor.

Create barber logins in **Manage Users → Barbers**. In **Barber Records → Add barber**, select an existing account and choose when recording starts. Removing a barber from **Barber Records** deletes their daily entries. Their login and appointments remain available.

In **My Client Records**, enter the daily walk-in count for each service. Select **Edit** to correct a saved day. Each saved service keeps its original rate. Completed appointments count automatically on their completion date, using the service price in the catalog. Clearing all walk-ins asks for confirmation and leaves appointments intact.

Older manual records remain unchanged until edited. When correcting an older record, enter the full walk-in breakdown for that day. Saving replaces the old manual totals. Only completed appointments count toward the new booked total.

### Dashboard notifications

For an existing shop with feedback and walk-in records, run only [in_app_notifications.sql](migrations/in_app_notifications.sql) in **Supabase → SQL Editor → New query**. For a new project, first install the barber records migrations above and [add_appointment_feedback.sql](migrations/add_appointment_feedback.sql).

Run the full file as the project database administrator. It adds the inbox table to Realtime, installs event triggers, and schedules two Supabase Cron jobs. No private key is needed in the web app. If the project requires enabling Cron manually, enable the `pg_cron` extension in Supabase and run the file again.

Check both jobs after installation.

```sql
select jobname, schedule, active from cron.job
where jobname in ('shop-appointment-reminders', 'shop-notification-expiry');

select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications';
```

Both jobs should be active and the publication should contain `notifications`. The inbox starts with new events. Existing confirmed appointments are eligible for reminders. The assigned barber needs a linked `barbers.user_id`. Reminders use Philippine time and run once per confirmed slot during the final 30 minutes before the appointment. The inbox hides items after 30 days and the daily job deletes expired rows.

To check live delivery, open separate browser sessions for a client, their barber and an admin. Book an appointment and check all three bells. Confirm as the barber and check the client's inbox. Mark the alert as read, refresh and verify that it stays read. To check reminders, confirm a future slot less than 30 minutes away and wait for the next minute. Only the client and assigned barber should receive that reminder. These alerts appear inside the app.

### Shop-wide Realtime

If notifications and barber-owned records already work, apply only [shop_realtime.sql](migrations/shop_realtime.sql) in the Supabase SQL Editor before deploying the new frontend. The migration expects the existing barber availability and session columns. It installs the PostgreSQL `btree_gist` extension, keeps existing RLS policies, and publishes `public.shop_changes` to Supabase Realtime. No API key changes are needed.

The migration builds reservations for active bookings. If two existing bookings for the same barber overlap, PostgreSQL rolls back the migration. Check conflicting records with the query below, resolve the dates or times in Appointments, then rerun the migration. No client records are automatically cancelled or removed.

```sql
with active as (
  select a.id, a.barber_id, tsrange(a.date::date + a.time::time,
    a.date::date + a.time::time + make_interval(mins => greatest(s.duration, 1)), '[)') as slot
  from public.appointments a join public.services s on s.id = a.service_id
  where a.status in ('pending','upcoming','confirmed','checked-in')
)
select a.id, b.id, a.barber_id, a.slot, b.slot
from active a join active b on a.barber_id = b.barber_id and a.id < b.id and a.slot && b.slot;
```

The reservation keeps the service duration at booking time. Changing a service's duration affects new and rescheduled bookings. Cancelling or deleting a booking releases its reservation. The client reads busy minutes through a restricted function. Other clients' appointment details stay private.

Each session subscribes to one revision table. Each change updates the revisions visible to the affected roles or accounts. The browser reads changed IDs through the original table permissions, removing rows that were deleted or reassigned. A new subscription, reconnect or restored tab checks revisions to recover missed changes. Multiple missed revisions trigger a fresh snapshot of that resource.

Verify publication membership after running the migration.

```sql
select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shop_changes';
```

Check live delivery in separate browser profiles or devices using test accounts.

1. Keep Admin Dashboard, Barber Schedule and Client My Appointments open. On another client account, open the same barber's time picker.
2. Book a slot. Verify the dashboards, notifications and blocked time range. Confirm, reassign, cancel and rebook. Check the old barber loses access after reassignment.
3. Check service and availability edits, feedback, client details, walk-in corrections and reports across sessions. Mark an alert read and verify another session for that same account.
4. Disconnect one device, change two records elsewhere, then reconnect. Verify both changes appear once without refreshing. Sign out and verify that the previous account's data is gone.

Automated database checks are in [shop_realtime.sql](tests/shop_realtime.sql). Run them in a disposable test database only. The test uses separate JWT subjects and rolls back its fixtures.

### Admin deletions

Run [admin_deletions.sql](migrations/admin_deletions.sql) once in the Supabase SQL Editor.
For an existing project with the barbers table, run only this migration.
Re-run the updated migration if you previously installed only barber deletion.
It installs admin-only functions for deleting client and barber logins with their profiles and prevents self-assignment of the admin role.
Client deletion is blocked when appointments or a barber profile are linked to the account.
Editing a client updates the profile name and phone. The login email and role stay unchanged.
Review existing admin profiles before enabling account deletion. The migration preserves their roles.
Barber accounts with linked appointments must stay in the database until those links are resolved.

### One active appointment per client

For an existing project, run [one_active_appointment_per_client.sql](migrations/one_active_appointment_per_client.sql) in the Supabase SQL Editor. The unique index prevents simultaneous bookings for the same client across all dates and barbers. Completed and cancelled appointments stay in history and do not block a new booking.

If the index fails because of duplicate bookings, run the first query separately to identify affected clients. Review their appointments and resolve the conflicts before retrying. The migration does not change or delete existing appointments.

### Customer appointment history

For an existing project, run [add_client_appointment_history_visibility.sql](migrations/add_client_appointment_history_visibility.sql) in the Supabase SQL Editor. Customers can then remove completed or cancelled bookings from their own history. The barber and admin can still see the appointment records.

### Account profile pictures

Run [add_barber_avatar.sql](migrations/add_barber_avatar.sql) to create the profile picture bucket. Then run [add_account_avatar_policies.sql](migrations/add_account_avatar_policies.sql) so customers can upload, replace, and remove their own photo.

### Appointment completion time

For an existing project, run the latest [add_appointment_completion_time.sql](migrations/add_appointment_completion_time.sql) in the Supabase SQL Editor. The daily barber summary uses the recorded completion time, with the booking date as a fallback for older records. If an older record was completed today, open its details and choose **Record as completed today** to add it to today's summary.

### Appointment queue numbers

For an existing project, run [add_appointment_queue_number.sql](migrations/add_appointment_queue_number.sql) in the Supabase SQL Editor. It adds a daily sequential `queue_number` (`Q-001`, `Q-002`, ...) to `public.appointments`, backfills existing bookings ordered by creation time per date, and assigns numbers automatically on new bookings (and when a booking is rescheduled to a different date).

## Part 3: Configure authentication (required)

### Email and password sign-up

1. Under **Authentication → Sign In / Providers**, enable **Email** and **Allow new users to sign up**.
2. Turn **Confirm email** off for immediate sign-in after registration. This allows users to register without proving access to their inbox.
3. Save the changes. Test **Create Account** with an email you control. The phone field is optional. A successful signup opens the client dashboard.
4. Admins can create barbers in **Manage Users**. The app registers a barber with a separate, temporary Supabase session so the admin stays signed in.

The active app uses Supabase Auth directly. The former signup OTP migration and Edge Function are unnecessary for this flow. If you previously installed the OTP database objects, [the optional cleanup script](rollbacks/signup_email_otp.sql) removes pending codes and send counters while preserving the admin role protections.

## Part 4: Connect the React app

1. In the project folder, copy the env template:

   ```bash
   copy .env.example .env
   ```

2. In Supabase: **Project Settings** → **API**.
3. Copy into `.env`:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon public** key → `VITE_SUPABASE_ANON_KEY`
   - **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` (only for seed script — never commit or use in frontend)

4. Install and run:

   ```bash
   npm install
   npm run dev
   ```

5. Open [http://localhost:5173](http://localhost:5173).

## Part 5: Seed demo accounts (recommended)

From `pawbookV2_lataest_april-19`:

```bash
npm run seed:demo
```

This creates:

| Role     | Email                      | Password    |
|----------|----------------------------|-------------|
| Admin    | admin@pawbook.com          | admin123    |
| Admin    | clinic.manager@pawbook.com | manager123  |
| Provider | vet@pawbook.com            | vet123      |

Then sign in at `/signin`.

## Manual alternative (no seed script)

1. **Authentication** → **Users** → **Add user** → create `admin@pawbook.com` with a password.
2. **SQL Editor**:

   ```sql
   update public.profiles set role = 'admin' where email = 'admin@pawbook.com';
   ```

Repeat for other accounts, or use `npm run seed:demo` instead.

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Yellow “Supabase not configured” banner | Add `.env` with URL + anon key, restart `npm run dev` |
| “Invalid email or password” | Run `npm run seed:demo` or check user exists under Authentication → Users |
| New registrations are disabled | Enable email signup and review Part 3 |
| RLS / permission errors | Re-run `supabase/schema.sql` in SQL Editor |
| Seed script fails | Ensure `SUPABASE_SERVICE_ROLE_KEY` is in `.env` (not the anon key) |

## Security note

- **anon key** → safe in the React app (with RLS).
- **service_role key** → server/seed only; bypasses RLS. Never put it in `VITE_*` variables or commit `.env`.
