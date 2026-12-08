import { timingSafeEqual } from 'node:crypto';

// Passwords are checked only on the server.
// Change them by setting ADMIN_PASSWORD / VIEW_PASSWORD in Vercel.
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '8181';
const VIEW_PASSWORD = process.env.VIEW_PASSWORD || '010705';

function same(input, expected) {
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function check(input, allowed) {
  if (typeof input === 'string' && allowed.some((p) => same(input, p))) return true;
  // Small delay on a wrong password to slow down guessing
  await new Promise((r) => setTimeout(r, 700));
  return false;
}

// Upload / delete / admin unlock
export const isValid = (input) => check(input, [ADMIN_PASSWORD]);

// Viewing and downloading (the admin password works here too)
export const canView = (input) => check(input, [VIEW_PASSWORD, ADMIN_PASSWORD]);
