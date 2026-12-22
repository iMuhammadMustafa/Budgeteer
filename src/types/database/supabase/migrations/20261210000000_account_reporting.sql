BEGIN;

ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS excludefromstats boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS excludedreports integer NOT NULL DEFAULT 0;

-- PostgreSQL requires replacement views to retain the existing column order and types.
-- Project the new aggregate by name so older deployments keep their public interface.
CREATE OR REPLACE FUNCTION pg_temp.install_report(view_name text, query_sql text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  projection text;
BEGIN
  SELECT string_agg(format('r.%I::%s AS %I', attname, format_type(atttypid, atttypmod), attname),
                    ', ' ORDER BY attnum)
    INTO projection
    FROM pg_attribute
   WHERE attrelid = to_regclass(format('public.%I', view_name))
     AND attnum > 0 AND NOT attisdropped;

  EXECUTE format('CREATE OR REPLACE VIEW public.%I WITH (security_invoker) AS SELECT %s FROM (%s) r',
                 view_name, coalesce(projection, 'r.*'), query_sql);
END $$;

SELECT pg_temp.install_report('stats_includedaccountbalance', $report$
SELECT SUM(balance) AS totalbalance, tenantid
FROM public.accounts
WHERE NOT isdeleted AND NOT excludefromstats AND (excludedreports & 1) = 0
GROUP BY tenantid
$report$);

-- Each view applies its report's account selection before aggregation.
DO $$
DECLARE
  report record;
BEGIN
  FOR report IN SELECT * FROM (VALUES
      ('stats_monthlytransactionstypes', 2048),
      ('stats_monthlytransactionstypes_income', 2),
      ('stats_monthlytransactionstypes_spending', 4),
      ('stats_monthlytransactionstypes_netflow', 8),
      ('stats_monthlytransactionstypes_savingsrate', 16)
  ) AS reports(view_name, mask) LOOP
    PERFORM pg_temp.install_report(report.view_name, format($view$
  SELECT
  type,
  date_trunc('month', COALESCE(date::timestamp, NOW()))::date as date,
  coalesce(sum(amount), 0) as sum,
  tenantid
  FROM (SELECT t.* FROM transactions t
        JOIN accounts a ON a.id = t.accountid AND NOT a.excludefromstats AND (a.excludedreports & %s) = 0) transactions
  WHERE isdeleted = false
  AND isvoid = false
  GROUP BY
  type,
  date_trunc('month', COALESCE(date::timestamp, NOW()))::date,
  tenantid
  ORDER BY
  date_trunc('month', COALESCE(date::timestamp, NOW()))::date, type
    $view$, report.mask));
  END LOOP;
END $$;

SELECT pg_temp.install_report('stats_monthlyaccountstransactions', $report$
SELECT
  a.id AS accountid,
  a.name AS account,
  a.tenantid,
  date_trunc('month', COALESCE(t.date::timestamp, NOW()))::date as date,
  coalesce(sum(t.amount), 0) as sum
  FROM Accounts a
  LEFT OUTER JOIN transactions t ON t.accountid = a.id
    AND t.isdeleted = false
    AND t.isvoid = false
  WHERE NOT a.excludefromstats AND a.isdeleted = false
  GROUP BY
  a.id,
  a.name,
  a.tenantid,
  date_trunc('month', COALESCE(t.date::timestamp, NOW()))::date
  ORDER BY
  date_trunc('month', COALESCE(t.date::timestamp, NOW()))::date,
  a.name
$report$);

-- Each view applies its report's account selection before aggregation.
DO $$
DECLARE
  report record;
BEGIN
  FOR report IN SELECT * FROM (VALUES
      ('stats_monthlycategoriestransactions', 256),
      ('stats_monthlycategoriestransactions_groups', 512),
      ('stats_monthlycategoriestransactions_summary', 4096)
  ) AS reports(view_name, mask) LOOP
    PERFORM pg_temp.install_report(report.view_name, format($view$
  SELECT
  tg.id as groupid,
  tc.id as categoryid,
  tg.name AS groupname,
  t.type,
  tg.budgetamount AS groupbudgetamount,
  tg.budgetfrequency AS groupbudgetfrequency,
  tg.icon AS groupicon,
  tg.color AS groupcolor,
  tg.displayorder AS groupdisplayorder,
  tc.name AS categoryname,
  tc.budgetamount AS categorybudgetamount,
  tc.budgetfrequency AS categorybudgetfrequency,
  tc.icon AS categoryicon,
  tc.color AS categorycolor,
  tc.displayorder AS categorydisplayorder,
  date_trunc('month', t.date::timestamp)::date as date,
  COALESCE(sum(t.amount), 0) as sum,
  t.tenantid
  FROM transactions t
  JOIN accounts a ON a.id = t.accountid AND NOT a.excludefromstats AND (a.excludedreports & %s) = 0
  INNER JOIN transactioncategories tc ON tc.id = t.categoryid AND tc.isdeleted = false
  INNER JOIN transactiongroups tg ON tg.id = tc.groupid AND tg.isdeleted = false
  WHERE t.isdeleted = false AND t.isvoid = false
  AND t.type NOT IN ('Transfer')
  GROUP BY
  tg.id, tc.id, tg.name, t.type,
  tg.budgetamount, tg.budgetfrequency, tg.icon, tg.color, tg.displayorder,
  tc.name, tc.budgetamount, tc.budgetfrequency, tc.icon, tc.color, tc.displayorder,
  t.tenantid,
  date_trunc('month', t.date::timestamp)::date
  ORDER BY
  date_trunc('month', t.date::timestamp)::date,
  tg.displayorder,
  tc.displayorder
    $view$, report.mask));
  END LOOP;
END $$;

-- Each view applies its report's account selection before aggregation.
DO $$
DECLARE
  report record;
BEGIN
  FOR report IN SELECT * FROM (VALUES
      ('stats_dailytransactions', 64),
      ('stats_dailytransactions_week', 32),
      ('stats_dailytransactions_calendarsummary', 128)
  ) AS reports(view_name, mask) LOOP
    PERFORM pg_temp.install_report(report.view_name, format($view$
  SELECT
  t.type,
  date_trunc('day', t.date)::date AS date,
  sum(t.amount) AS sum,
  t.tenantid
  FROM transactions t
  JOIN accounts a ON a.id = t.accountid AND NOT a.excludefromstats AND (a.excludedreports & %s) = 0
  WHERE t.isdeleted = false AND t.isvoid = false
  GROUP BY
  t.type,
  t.tenantid,
  date_trunc('day', t.date)::date
  ORDER BY date_trunc('day', t.date)::date, t.type
    $view$, report.mask));
  END LOOP;
END $$;

SELECT pg_temp.install_report('stats_networthgrowth', $report$
WITH calendar AS (
    SELECT DISTINCT date_trunc('month', date) AS month
    FROM TransactionsView t
    JOIN accounts a ON a.id = t.accountid AND NOT a.excludefromstats AND (a.excludedreports & 1024) = 0
  ),

  latest_per_account_monthly AS (
    SELECT
      date_trunc('month', c.month) AS month,
      t.tenantid,
      t.accountid,
      t.RunningBalance,
      ROW_NUMBER() OVER (
        PARTITION BY c.month, t.tenantid, t.accountid
        ORDER BY t.date DESC, t.createdat DESC, t.updatedat DESC, t.type DESC, t.id DESC
      ) AS rn
    FROM calendar c
    JOIN TransactionsView t
      ON t.date <= c.month + INTERVAL '1 month - 1 day'
    JOIN accounts a ON a.id = t.accountid AND NOT a.excludefromstats AND (a.excludedreports & 1024) = 0
    WHERE t.isvoid = false
  )
  SELECT
    month,
    SUM(RunningBalance) AS total_net_worth,
    tenantid
  FROM latest_per_account_monthly
  WHERE rn = 1
  GROUP BY tenantid, month
  ORDER BY tenantid, month
$report$);


DO $$
DECLARE
  original_query text := rtrim(pg_get_viewdef('public.view_accounts_with_runningbalance'::regclass), ';');
BEGIN
  IF EXISTS (SELECT 1 FROM pg_attribute
             WHERE attrelid = 'public.view_accounts_with_runningbalance'::regclass
               AND attname = 'excludedreports' AND NOT attisdropped) THEN
    RETURN;
  END IF;
  EXECUTE format(
    'CREATE OR REPLACE VIEW public.view_accounts_with_runningbalance WITH (security_invoker) AS
     SELECT v.*, a.excludefromstats, a.excludedreports FROM (%s) v JOIN public.accounts a ON a.id = v.id',
    original_query
  );
END $$;

DROP FUNCTION pg_temp.install_report(text, text);
COMMIT;
