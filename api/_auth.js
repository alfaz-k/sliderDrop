import { timingSafeEqual } from 'node:crypto';

// Password is checked only on the server. Change it by setting ADMIN_PASSWORD in Vercel.
const PASSWORD = process.env.ADMIN_PASSWORD || '8181';

export async function isValid(input) {
  if (typeof input === 'string') {
    const a = Buffer.from(input);
    const b = Buffer.from(PASSWORD);
    if (a.length === b.length && timingSafeEqual(a, b)) return true;
  }
  // Small delay on a wrong password to slow down guessing
  await new Promise((r) => setTimeout(r, 700));
  return false;
}