/**
 * Creates the static shop admin in Supabase Auth + profiles.
 *
 * Requires in .env:
 *   VITE_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * Run: npm run seed:admin
 */
import { createClient } from '@supabase/supabase-js';
import { loadEnv } from './load-env.mjs';

loadEnv();

const url = process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const SHOP_ADMIN = {
  email: 'admin@tevors.com',
  password: 'admin123',
  name: "Trevor's Shop Admin",
  phone: '555-0100',
  role: 'admin'
};

if (!url || !serviceRoleKey) {
  console.error(`
Missing environment variables.

Add to .env:

  VITE_SUPABASE_URL=https://yupxdvjkvmpvoipxyvfh.supabase.co
  SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

Get service_role from: Supabase Dashboard → Project Settings → API
`);
  process.exit(1);
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function findUserByEmail(email) {
  let page = 1;
  const perPage = 200;
  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const match = data.users.find(
      (u) => u.email?.toLowerCase() === email.toLowerCase()
    );
    if (match) return match;
    if (data.users.length < perPage) return null;
    page += 1;
  }
}

async function main() {
  const { email, password, name, phone, role } = SHOP_ADMIN;
  console.log(`\nSeeding static admin: ${email}\n`);

  let user = await findUserByEmail(email);

  if (!user) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name, phone, role }
    });
    if (error) throw new Error(`Create user: ${error.message}`);
    user = data.user;
    console.log('  Created auth user');
  } else {
    const { error } = await supabase.auth.admin.updateUserById(user.id, {
      password,
      user_metadata: { name, phone, role }
    });
    if (error) throw new Error(`Update user: ${error.message}`);
    console.log('  Updated existing auth user (password reset to admin123)');
  }

  const { error: profileError } = await supabase.from('profiles').upsert(
    { id: user.id, email, name, phone, role },
    { onConflict: 'id' }
  );
  if (profileError) throw new Error(`Profile: ${profileError.message}`);

  console.log(`
Done! Sign in at /signin

  Email:    ${email}
  Password: ${password}
`);
}

main().catch((err) => {
  console.error('\nSeed admin failed:', err.message);
  process.exit(1);
});
