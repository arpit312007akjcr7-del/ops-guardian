-- Only replace the original, unused simulation fixtures. Never rewrite user history.
DO $$
BEGIN
  LOCK TABLE budgets, invoices, payments, agent_runs, policy_settings IN SHARE ROW EXCLUSIVE MODE;
  IF EXISTS (SELECT FROM budgets WHERE currency <> 'INR') THEN
    IF (SELECT count(*) FROM budgets) <> 4 OR
       (SELECT count(*) FROM budgets WHERE currency='USD' AND limit_amount=10000 AND
        (department,spent_amount) IN (('Engineering',1500),('Finance',3200),('Operations',9800),('Marketing',800))) <> 4 OR
       (SELECT count(*) FROM invoices) <> 15 OR
       (SELECT array_agg(amount ORDER BY id) FROM invoices) <> ARRAY[450,1800,650,650,700,900,400,100,12000,500,750,230,180,290,360]::numeric[] OR
       EXISTS (SELECT FROM invoices WHERE id NOT BETWEEN 1 AND 15 OR invoice_number <> 'INV-' || (CASE WHEN id=4 THEN 1044 ELSE 1041+id END)::text OR currency <> CASE WHEN id=2 THEN 'EUR' ELSE 'USD' END OR jsonb_array_length(line_items_json)<>1) OR
       (SELECT count(*) FROM payments) <> 2 OR
       EXISTS (SELECT FROM payments WHERE amount<>650 OR currency<>'USD' OR invoice_id NOT IN (3,4) OR status<>'scheduled') OR
       EXISTS (SELECT FROM run_steps) OR EXISTS (SELECT FROM agent_runs WHERE status<>'completed') OR
       (SELECT value FROM policy_settings WHERE key='low_max') IS DISTINCT FROM '1000'::jsonb OR
       (SELECT value FROM policy_settings WHERE key='medium_max') IS DISTINCT FROM '10000'::jsonb
    THEN RAISE EXCEPTION 'Custom ledger detected. Review before converting to INR.'; END IF;
    UPDATE budgets SET currency='INR',limit_amount=850000,spent_amount=CASE department
       WHEN 'Engineering' THEN 125000 WHEN 'Finance' THEN 270000 WHEN 'Operations' THEN 835000 ELSE 70000 END;
    UPDATE invoices SET currency='INR', amount=(ARRAY[45000,150000,55000,55000,60000,85000,35000,10000,1000000,40000,65000,20000,15000,25000,30000])[id];
    UPDATE invoices SET line_items_json=jsonb_set(line_items_json,'{0,amount}',to_jsonb(CASE WHEN id=5 THEN amount-5000 ELSE amount END));
    UPDATE payments SET currency='INR',amount=55000;
    UPDATE policy_settings SET value='85000' WHERE key='low_max';
    UPDATE policy_settings SET value='850000' WHERE key='medium_max';
  END IF;
END $$;
