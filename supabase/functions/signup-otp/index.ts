import { handleSignup } from './handler.ts';

const env = (key: string) => Deno.env.get(key) ?? '';
const config = {
  url: env('SUPABASE_URL'),
  serviceKey: env('SUPABASE_SERVICE_ROLE_KEY'),
  secret: env('SIGNUP_OTP_SECRET'),
  resendKey: env('RESEND_API_KEY'),
  from: env('SIGNUP_FROM'),
  origins: env('SIGNUP_ORIGINS').split(',').map((value) => value.trim()).filter(Boolean),
};

Deno.serve((request) => handleSignup(request, config));
