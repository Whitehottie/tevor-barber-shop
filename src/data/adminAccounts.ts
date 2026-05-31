/** Documented static admin — created in Supabase via `npm run seed:admin` */
export interface AdminAccount {
  id: string;
  email: string;
  password: string;
  name: string;
  phone: string;
  role: 'admin';
}

export const staticAdminAccounts: AdminAccount[] = [
  {
    id: 'admin-trevors',
    email: 'admin@tevors.com',
    password: 'admin123',
    name: "Trevor's Shop Admin",
    phone: '555-0100',
    role: 'admin'
  }
];

export const DEFAULT_ADMIN = staticAdminAccounts[0];
