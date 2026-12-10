// Supabase Edge Function (Deno): staff account management for admins.
// Deploy:  supabase functions deploy admin-create-user
// The service-role key stays on the server; callers must be an active admin.
//
// Actions (POST JSON):
//   { action: 'create', username, password, full_name, role }
//   { action: 'set_password', user_id, password }
//   { action: 'set_active', user_id, active }

import { createClient } from 'npm:@supabase/supabase-js@2';

const LOGIN_DOMAIN = 'spg-pos.local'; // keep in sync with src/lib/auth.ts
const ROLES = ['admin', 'account', 'sales'];

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function toEmail(username: string) {
  const u = username.trim().toLowerCase();
  return u.includes('@') ? u : `${u}@${LOGIN_DOMAIN}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const jwt = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!jwt) return json({ error: 'Not signed in' }, 401);
  const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
  if (userErr || !userData.user) return json({ error: 'Not signed in' }, 401);

  const { data: me } = await admin.from('profiles').select('role, active').eq('id', userData.user.id).single();
  if (!me || me.role !== 'admin' || !me.active) return json({ error: 'Admins only' }, 403);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }

  switch (body.action) {
    case 'create': {
      const username = String(body.username ?? '').trim();
      const password = String(body.password ?? '');
      const role = String(body.role ?? '');
      const full_name = String(body.full_name ?? '').trim();
      if (!/^[a-zA-Z0-9._@-]{3,64}$/.test(username)) return json({ error: 'Username: 3+ letters/numbers' }, 400);
      if (password.length < 8) return json({ error: 'Password must be at least 8 characters' }, 400);
      if (!ROLES.includes(role)) return json({ error: 'Invalid role' }, 400);

      const { data, error } = await admin.auth.admin.createUser({
        email: toEmail(username),
        password,
        email_confirm: true,
        app_metadata: { role },
        user_metadata: { full_name },
      });
      if (error) return json({ error: error.message }, 400);
      return json({ id: data.user.id });
    }

    case 'set_password': {
      const password = String(body.password ?? '');
      if (password.length < 8) return json({ error: 'Password must be at least 8 characters' }, 400);
      const { error } = await admin.auth.admin.updateUserById(String(body.user_id), { password });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    case 'set_active': {
      const userId = String(body.user_id);
      const active = Boolean(body.active);
      // Profile first: the DB refuses to deactivate the last admin.
      const { error: pErr } = await admin.from('profiles').update({ active }).eq('id', userId);
      if (pErr) return json({ error: pErr.message }, 400);
      const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: active ? 'none' : '876000h' });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    default:
      return json({ error: 'Unknown action' }, 400);
  }
});
