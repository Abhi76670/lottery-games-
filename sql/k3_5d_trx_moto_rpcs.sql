-- ============================================================================
-- Yaarwin K3 / 5D / TRX WinGo / Moto Race — Supabase Tables & Atomic RPCs
-- Compatible with existing 36 K3/5D/TRX tables + adds 12 MotoRace tables (RLS ON).
-- Security: SECURITY DEFINER, SET search_path = '', service_role ONLY.
-- ============================================================================

-- MotoRace tables (new — original repo had no SQL tables for MotoRace)
CREATE TABLE IF NOT EXISTS public.gelluonduhogu_moto   (LIKE public.gelluonduhogu INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.gelluonduhogu_moto3  (LIKE public.gelluonduhogu INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.gelluonduhogu_moto5  (LIKE public.gelluonduhogu INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.gelluonduhogu_moto10 (LIKE public.gelluonduhogu INCLUDING ALL);

CREATE TABLE IF NOT EXISTS public.bajikattuttate_moto   (LIKE public.bajikattuttate INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.bajikattuttate_moto3  (LIKE public.bajikattuttate INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.bajikattuttate_moto5  (LIKE public.bajikattuttate INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.bajikattuttate_moto10 (LIKE public.bajikattuttate INCLUDING ALL);

CREATE TABLE IF NOT EXISTS public.gellaluhogiondu_moto   (LIKE public.gellaluhogiondu_phalitansa INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.gellaluhogiondu_moto3  (LIKE public.gellaluhogiondu_phalitansa INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.gellaluhogiondu_moto5  (LIKE public.gellaluhogiondu_phalitansa INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.gellaluhogiondu_moto10 (LIKE public.gellaluhogiondu_phalitansa INCLUDING ALL);

ALTER TABLE public.gelluonduhogu_moto    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gelluonduhogu_moto3   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gelluonduhogu_moto5   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gelluonduhogu_moto10  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bajikattuttate_moto   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bajikattuttate_moto3  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bajikattuttate_moto5  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bajikattuttate_moto10 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gellaluhogiondu_moto   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gellaluhogiondu_moto3  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gellaluhogiondu_moto5  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gellaluhogiondu_moto10 ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.gelluonduhogu_moto, public.gelluonduhogu_moto3, public.gelluonduhogu_moto5, public.gelluonduhogu_moto10,
  public.bajikattuttate_moto, public.bajikattuttate_moto3, public.bajikattuttate_moto5, public.bajikattuttate_moto10,
  public.gellaluhogiondu_moto, public.gellaluhogiondu_moto3, public.gellaluhogiondu_moto5, public.gellaluhogiondu_moto10
TO service_role;

CREATE OR REPLACE FUNCTION public.sb_lottery_tables(p_type_id INTEGER)
RETURNS TABLE(issue_table TEXT, bet_table TEXT, result_table TEXT)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
BEGIN
  RETURN QUERY
  SELECT * FROM (VALUES
    -- K3 (result table preserves existing DB spelling `kemeru`)
    (9,  'gelluonduhogu_kemuru',      'bajikattuttate_kemuru',      'gellaluhogiondu_kemeru_phalitansa'),
    (10, 'gelluonduhogu_kemuru_drei', 'bajikattuttate_kemuru_drei', 'gellaluhogiondu_kemeru_phalitansa_drei'),
    (11, 'gelluonduhogu_kemuru_funf', 'bajikattuttate_kemuru_funf', 'gellaluhogiondu_kemeru_phalitansa_funf'),
    (12, 'gelluonduhogu_kemuru_zehn', 'bajikattuttate_kemuru_zehn', 'gellaluhogiondu_kemeru_phalitansa_zehn'),
    -- 5D
    (5,  'gelluonduhogu_aidudi',      'bajikattuttate_aidudi',      'gellaluhogiondu_aidudi_phalitansa'),
    (6,  'gelluonduhogu_aidudi_drei', 'bajikattuttate_aidudi_drei', 'gellaluhogiondu_aidudi_phalitansa_drei'),
    (7,  'gelluonduhogu_aidudi_funf', 'bajikattuttate_aidudi_funf', 'gellaluhogiondu_aidudi_phalitansa_funf'),
    (8,  'gelluonduhogu_aidudi_zehn', 'bajikattuttate_aidudi_zehn', 'gellaluhogiondu_aidudi_phalitansa_zehn'),
    -- TRX WinGo
    (13, 'gelluonduhogu_trx',         'bajikattuttate_trx',         'gellaluhogiondu_trx'),
    (14, 'gelluonduhogu_trx3',        'bajikattuttate_trx3',        'gellaluhogiondu_trx3'),
    (15, 'gelluonduhogu_trx5',        'bajikattuttate_trx5',        'gellaluhogiondu_trx5'),
    (16, 'gelluonduhogu_trx10',       'bajikattuttate_trx10',       'gellaluhogiondu_trx10'),
    -- Moto Race (10-bike ranking race)
    (17, 'gelluonduhogu_moto',        'bajikattuttate_moto',        'gellaluhogiondu_moto'),
    (18, 'gelluonduhogu_moto3',       'bajikattuttate_moto3',       'gellaluhogiondu_moto3'),
    (19, 'gelluonduhogu_moto5',       'bajikattuttate_moto5',       'gellaluhogiondu_moto5'),
    (20, 'gelluonduhogu_moto10',      'bajikattuttate_moto10',      'gellaluhogiondu_moto10')
  ) AS t(tid, itbl, btbl, rtbl)
  WHERE t.tid = p_type_id;
END;
$$;

-- 1) Atomic place bet (deducts wallet with row lock + records round entry)
CREATE OR REPLACE FUNCTION public.sb_lottery_place_bet(
  p_type_id      INTEGER,
  p_user_id      BIGINT,
  p_issue_number TEXT,
  p_game_type    TEXT,
  p_select_type  TEXT,
  p_unit_amount  NUMERIC,
  p_bet_count    INTEGER,
  p_total_amount NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tables     RECORD;
  v_balance    NUMERIC(18,4);
  v_net_stake  NUMERIC(18,4);
  v_bet_id     BIGINT;
BEGIN
  IF p_unit_amount <= 0 OR p_bet_count <= 0 OR p_total_amount <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 7, 'msg', 'Invalid bet amount');
  END IF;

  SELECT * INTO v_tables FROM public.sb_lottery_tables(p_type_id);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 7, 'msg', 'Invalid typeId');
  END IF;

  SELECT motta INTO v_balance
  FROM public.shonu_kaichila
  WHERE balakedara = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 142, 'msg', 'Wallet not found');
  END IF;

  IF v_balance < p_total_amount THEN
    RETURN jsonb_build_object('ok', false, 'code', 142, 'msg', 'Balance is not enough');
  END IF;

  v_net_stake := ROUND(p_total_amount * 0.98, 2);

  UPDATE public.shonu_kaichila
  SET motta = ROUND(motta - p_total_amount, 4)
  WHERE balakedara = p_user_id
  RETURNING motta INTO v_balance;

  EXECUTE format(
    'INSERT INTO public.%I (byabaharkarta, kalaparichaya, prakar, ojana, menge, wettanzahl, ketebida, phalaphala, sesabida, tiarikala)
     VALUES ($1, $2, $3, $4, $5, $6, $7, ''perte'', $8, NOW())
     RETURNING parichaya',
    v_tables.bet_table
  )
  INTO v_bet_id
  USING p_user_id, p_issue_number, p_game_type, p_select_type, p_unit_amount, p_bet_count, p_total_amount, v_net_stake;

  EXECUTE format(
    'INSERT INTO public.%I (atadaaidi, dinankavannuracisi)
     SELECT $1, NOW()
     WHERE NOT EXISTS (SELECT 1 FROM public.%I WHERE atadaaidi = $1)',
    v_tables.issue_table,
    v_tables.issue_table
  )
  USING p_issue_number;

  RETURN jsonb_build_object('ok', true, 'code', 0, 'msg', 'Succeed', 'betId', v_bet_id, 'balance', v_balance);
END;
$$;

-- 2) Idempotent issue settlement (inserts result once + updates bets + credits winners)
CREATE OR REPLACE FUNCTION public.sb_lottery_settle_issue(
  p_type_id             INTEGER,
  p_issue_number        TEXT,
  p_phalitansa          TEXT,
  p_phalitansadaprakara TEXT,
  p_bele                TEXT,
  p_banna               TEXT,
  p_bh                  TEXT,
  p_hash                TEXT,
  p_settlements         JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tables     RECORD;
  v_exists     BOOLEAN;
  v_item       JSONB;
  v_bet_id     BIGINT;
  v_user_id    BIGINT;
  v_payout     NUMERIC(18,4);
  v_won        BOOLEAN;
  v_settled    INTEGER := 0;
BEGIN
  SELECT * INTO v_tables FROM public.sb_lottery_tables(p_type_id);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid typeId: %', p_type_id;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_type_id::text || ':' || p_issue_number));

  EXECUTE format('SELECT EXISTS(SELECT 1 FROM public.%I WHERE kalaparichaya = $1)', v_tables.result_table)
  INTO v_exists
  USING p_issue_number;

  IF v_exists THEN
    RETURN jsonb_build_object('ok', true, 'settled', 0, 'alreadySettled', true);
  END IF;

  EXECUTE format(
    'INSERT INTO public.%I (kalaparichaya, phalitansa, phalitansadaprakara, bele, banna, bh, hash, dinankavannuracisi)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())',
    v_tables.result_table
  )
  USING p_issue_number, p_phalitansa, p_phalitansadaprakara, p_bele, p_banna, p_bh, p_hash;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_settlements, '[]'::jsonb)) LOOP
    v_bet_id := (v_item->>'parichaya')::BIGINT;
    v_payout := ROUND(COALESCE((v_item->>'payout')::NUMERIC, 0), 2);
    v_won := COALESCE((v_item->>'won')::BOOLEAN, false) AND v_payout > 0;

    EXECUTE format(
      'UPDATE public.%I
       SET phalaphala = $1,
           sesabida   = CASE WHEN $2 THEN $3 ELSE sesabida END,
           ergebnis   = $4,
           zufallig   = $5
       WHERE parichaya = $6 AND ergebnis IS NULL
       RETURNING byabaharkarta',
      v_tables.bet_table
    )
    INTO v_user_id
    USING
      CASE WHEN v_won THEN 'gagner' ELSE 'perte' END,
      v_won,
      v_payout,
      COALESCE(v_item->>'ergebnis', p_phalitansa),
      COALESCE(v_item->>'zufallig', p_bele),
      v_bet_id;

    IF v_user_id IS NOT NULL THEN
      v_settled := v_settled + 1;
      IF v_won THEN
        UPDATE public.shonu_kaichila
        SET motta = ROUND(motta + v_payout, 4)
        WHERE balakedara = v_user_id;
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'settled', v_settled, 'alreadySettled', false);
END;
$$;

REVOKE ALL ON FUNCTION public.sb_lottery_tables(INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sb_lottery_place_bet(INTEGER, BIGINT, TEXT, TEXT, TEXT, NUMERIC, INTEGER, NUMERIC) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sb_lottery_settle_issue(INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.sb_lottery_tables(INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.sb_lottery_place_bet(INTEGER, BIGINT, TEXT, TEXT, TEXT, NUMERIC, INTEGER, NUMERIC) TO service_role;
GRANT EXECUTE ON FUNCTION public.sb_lottery_settle_issue(INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO service_role;
