// Checks a payment with Paystack and credits the wallet if (and only if) it really succeeded.
// A customer can check their own payments. The Super Administrator (two-factor session) can check any.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { adminClient, cors, json, verifyAndApply } from '../_shared/paystack.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const admin = adminClient();
    const authHeader = req.headers.get('Authorization') ?? '';
    const { data: auth } = await admin.auth.getUser(authHeader.replace(/^Bearer\s+/i, ''));
    const user = auth?.user;
    if (!user) return json({ error: 'Please sign in again.' }, 401);

    const { reference } = await req.json().catch(() => ({ reference: '' }));
    if (typeof reference !== 'string' || !/^[A-Za-z0-9_-]{6,80}$/.test(reference)) return json({ error: 'Invalid reference.' }, 400);

    const { data: pay } = await admin.from('payments').select('user_id,status').eq('reference', reference).maybeSingle();
    if (!pay) return json({ error: 'Payment not found.' }, 404);

    if (pay.user_id !== user.id) {
      // Not theirs: allow only the Super Administrator, judged by the database with the caller's own token.
      const asCaller = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
        global: { headers: { Authorization: authHeader } }, auth: { persistSession: false },
      });
      const { data: isAdmin } = await asCaller.rpc('is_super_admin');
      if (isAdmin !== true) return json({ error: 'Payment not found.' }, 404);
    }

    const result = await verifyAndApply(admin, reference);
    return json(result);
  } catch (e) {
    console.error('paystack-verify', (e as Error).message);
    return json({ error: 'Could not confirm the payment right now. Try again shortly.' }, 500);
  }
});
