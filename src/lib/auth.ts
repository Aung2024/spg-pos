/** Staff log in with a short username; Supabase Auth needs an email, so we map it. */
export const LOGIN_DOMAIN = 'spg-pos.local'; // keep in sync with supabase/functions/admin-create-user

export function toLoginEmail(input: string): string {
  const u = input.trim().toLowerCase();
  return u.includes('@') ? u : `${u}@${LOGIN_DOMAIN}`;
}

export function displayUsername(email: string | null | undefined): string {
  if (!email) return '';
  return email.endsWith('@' + LOGIN_DOMAIN) ? email.slice(0, -LOGIN_DOMAIN.length - 1) : email;
}
