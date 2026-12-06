import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { mapStatus } from './sig.ts';

export const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('SITE_URL') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

/** Service-role client. Server only: this key never leaves the Edge Function. */
export const adminClient = (): SupabaseClient =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

export const secretKey = () => Deno.env.get('PAYSTACK_SECRET_KEY') ?? '';

export async function paystack(path: string, init: RequestInit = {}) {
  const key = secretKey();
  if (!key) throw new Error('Paystack is not configured on the server.');
  const res = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok && body?.status === true, status: res.status, body };
}

/**
 * Asks Paystack (server to server) what really happened to this reference, then lets the database
 * decide. A browser redirect or a webhook alone never credits a wallet.
 */
export async function verifyAndApply(admin: SupabaseClient, reference: string) {
  const r = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (!r.ok) {
    // Not found at Paystack yet (customer has not paid) or a temporary error: leave the payment as it is.
    return { status: 'PENDING', credited: false, note: String(r.body?.message ?? 'Not confirmed yet') };
  }
  const d = r.body.data ?? {};
  if (d.reference !== reference) throw new Error('Reference mismatch from Paystack');
  const { data, error } = await admin.rpc('apply_payment', {
    p_reference: reference,
    p_status: mapStatus(d.status),
    p_amount_kobo: Number.isFinite(Number(d.amount)) ? Number(d.amount) : null,
    p_currency: d.currency ?? null,
    p_provider_reference: d.id != null ? String(d.id) : null,
    p_gateway_response: d.gateway_response ? String(d.gateway_response).slice(0, 200) : null,
    p_channel: d.channel ? String(d.channel) : null,
  });
  if (error) throw new Error(error.message);
  return data as { status: string; credited: boolean; balance?: number };
}
