-- AVENZA migration 004: admin monitoring dashboard statistics
-- Run AFTER 002 and 003. Additive: creates one read-only function. Nothing is dropped.
-- Rollback: DROP FUNCTION IF EXISTS public.admin_dashboard_stats();

CREATE OR REPLACE FUNCTION public.admin_dashboard_stats()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r jsonb;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'not authorised' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'customers',        (SELECT count(*) FROM profiles WHERE role = 'customer'),
    'agents',           (SELECT count(*) FROM profiles WHERE role = 'agent'),
    'admins',           (SELECT count(*) FROM profiles WHERE role = 'super_admin'),
    'suspended',        (SELECT count(*) FROM profiles WHERE status = 'suspended'),
    'new_today',        (SELECT count(*) FROM profiles WHERE created_at >= date_trunc('day', now())),
    'new_7d',           (SELECT count(*) FROM profiles WHERE created_at >= now() - interval '7 days'),
    'wallet_customers', (SELECT coalesce(sum(wallet_balance), 0) FROM profiles WHERE role = 'customer'),
    'wallet_agents',    (SELECT coalesce(sum(wallet_balance), 0) FROM profiles WHERE role = 'agent'),
    'txn_total',        (SELECT count(*) FROM transactions),
    'txn_today',        (SELECT count(*) FROM transactions WHERE created_at >= date_trunc('day', now())),
    'txn_pending',      (SELECT count(*) FROM transactions WHERE status IN ('PENDING', 'PROCESSING')),
    'txn_failed',       (SELECT count(*) FROM transactions WHERE status = 'FAILED'),
    'txn_reversed',     (SELECT count(*) FROM transactions WHERE status = 'REVERSED'),
    'volume_today',     (SELECT coalesce(sum(amount), 0) FROM transactions WHERE status = 'SUCCESSFUL' AND created_at >= date_trunc('day', now())),
    'volume_30d',       (SELECT coalesce(sum(amount), 0) FROM transactions WHERE status = 'SUCCESSFUL' AND created_at >= now() - interval '30 days'),
    'tickets_open',     (SELECT count(*) FROM support_tickets WHERE status = 'open'),
    'webhooks_unprocessed', (SELECT count(*) FROM webhook_events WHERE processed = false),
    'providers_live',   (SELECT count(*) FROM provider_configs WHERE status IN ('sandbox', 'live')),
    'providers_total',  (SELECT count(*) FROM provider_configs),
    'services_active',  (SELECT count(*) FROM services_catalog WHERE is_active),
    'services_total',   (SELECT count(*) FROM services_catalog),
    'series', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('day', x.d, 'count', x.c, 'volume', x.v) ORDER BY x.d), '[]'::jsonb)
      FROM (
        SELECT g.d::date AS d, count(t.id) AS c,
               coalesce(sum(t.amount) FILTER (WHERE t.status = 'SUCCESSFUL'), 0) AS v
        FROM generate_series(current_date - 6, current_date, interval '1 day') AS g(d)
        LEFT JOIN transactions t ON t.created_at::date = g.d::date
        GROUP BY g.d
      ) x
    ),
    'by_category', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('category', s.service_category, 'count', s.n, 'volume', s.v) ORDER BY s.n DESC), '[]'::jsonb)
      FROM (
        SELECT service_category, count(*) AS n,
               coalesce(sum(amount) FILTER (WHERE status = 'SUCCESSFUL'), 0) AS v
        FROM transactions WHERE created_at >= now() - interval '30 days'
        GROUP BY service_category ORDER BY n DESC LIMIT 8
      ) s
    ),
    'top_agents', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('name', a.full_name, 'balance', a.wallet_balance) ORDER BY a.wallet_balance DESC), '[]'::jsonb)
      FROM (SELECT full_name, wallet_balance FROM profiles WHERE role = 'agent' ORDER BY wallet_balance DESC LIMIT 5) a
    ),
    'generated_at', now()
  ) INTO r;
  RETURN r;
END $$;

REVOKE ALL ON FUNCTION public.admin_dashboard_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_dashboard_stats() TO authenticated;
