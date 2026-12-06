// Starts a wallet funding payment. Called by the signed-in customer.
import { adminClient, cors, json, paystack } from '../_shared/paystack.ts';

const MIN_NAIRA = 100;        // confirm these limits with your Paystack account and business rules
const MAX_NAIRA = 500000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const admin = adminClient();
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: auth } = await admin.auth.getUser(token);
    const user = auth?.user;
    if (!user?.email) return json({ error: 'Please sign in again.' }, 401);

    const { amount } = await req.json().catch(() => ({ amount: NaN }));
    const naira = Number(amount);
    if (!Number.isInteger(naira) || naira < MIN_NAIRA || naira > MAX_NAIRA) {
      return json({ error: `Enter a whole amount between ₦${MIN_NAIRA.toLocaleString()} and ₦${MAX_NAIRA.toLocaleString()}.` }, 400);
    }

    const { data: profile } = await admin.from('profiles').select('status').eq('id', user.id).maybeSingle();
    if (!profile) return json({ error: 'Account not found.' }, 404);
    if (profile.status !== 'active') return json({ error: 'This account cannot add money. Contact support.' }, 403);

    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count } = await admin.from('payments').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since);
    if ((count ?? 0) >= 8) return json({ error: 'Too many attempts. Please wait a few minutes.' }, 429);

    const reference = `AVZ-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`.toUpperCase();
    const kobo = naira * 100;
    const { error: insErr } = await admin.from('payments').insert({ reference, user_id: user.id, amount: naira, amount_kobo: kobo, currency: 'NGN' });
    if (insErr) return json({ error: 'Could not start the payment. Try again.' }, 500);

    const site = (Deno.env.get('SITE_URL') ?? '').replace(/\/$/, '');
    const r = await paystack('/transaction/initialize', {
      method: 'POST',
      body: JSON.stringify({
        email: user.email, amount: kobo, currency: 'NGN', reference,
        callback_url: site ? `${site}/?tab=fund` : undefined,
        metadata: { user_id: user.id, purpose: 'WALLET_FUNDING' },
      }),
    });
    if (!r.ok || !r.body?.data?.authorization_url) {
      await admin.rpc('apply_payment', { p_reference: reference, p_status: 'failed', p_amount_kobo: null, p_currency: null, p_provider_reference: null, p_gateway_response: 'Could not start at Paystack', p_channel: null });
      return json({ error: 'The payment service did not respond. Nothing was charged. Try again.' }, 502);
    }
    return json({ authorization_url: r.body.data.authorization_url, reference });
  } catch (e) {
    console.error('paystack-init', (e as Error).message);
    return json({ error: 'Something went wrong. Nothing was charged.' }, 500);
  }
});
