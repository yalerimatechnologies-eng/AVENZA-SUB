-- Undo migration 003. Run only if needed. Ledger data is dropped, so export it first.
DROP FUNCTION IF EXISTS public.admin_set_service(UUID, BOOLEAN, NUMERIC, NUMERIC);
DROP FUNCTION IF EXISTS public.admin_set_role(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_set_account_status(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_adjust_wallet(UUID, NUMERIC, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_audit(TEXT, TEXT, TEXT, JSONB);
DROP TABLE IF EXISTS public.webhook_events, public.provider_configs, public.announcements, public.support_tickets, public.wallet_ledger;
DROP FUNCTION IF EXISTS public.block_mutation();
