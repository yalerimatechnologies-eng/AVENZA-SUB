-- Rolls back migration 005. Wallet balances and ledger rows already created are NOT touched.
DROP FUNCTION IF EXISTS public.apply_payment(TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT);
DROP TABLE IF EXISTS public.payments;
