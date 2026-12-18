CREATE TABLE users (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    name text NOT NULL,
    email text UNIQUE NOT NULL CHECK(email=lower(email)),
    password_hash text NOT NULL,
    role text NOT NULL CHECK (role IN ('requester',
    'approver',
    'admin'))
);
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE TABLE vendors (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    name text NOT NULL UNIQUE,
    email text,
    tax_id text UNIQUE,
    bank_account_last4 char(4),
    bank_details_hash text,
    bank_changed_at timestamptz,
    status text NOT NULL CHECK (status IN ('active',
    'blocked',
    'pending_review'))
);
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;

CREATE TABLE vendor_bank_history (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    vendor_id bigint NOT NULL REFERENCES vendors,
    old_value jsonb NOT NULL,
    new_value jsonb NOT NULL,
    changed_at timestamptz DEFAULT now()
);
ALTER TABLE vendor_bank_history ENABLE ROW LEVEL SECURITY;
CREATE INDEX ON vendor_bank_history (vendor_id);

CREATE TABLE budgets (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    department text NOT NULL,
    category text NOT NULL,
    period date NOT NULL,
    limit_amount numeric(18,2) NOT NULL CHECK(limit_amount>=0),
    spent_amount numeric(18,2) NOT NULL DEFAULT 0 CHECK(spent_amount>=0),
    currency char(3) NOT NULL,
    UNIQUE(department,category,period)
);
ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;

CREATE TABLE invoices (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    vendor_id bigint NOT NULL REFERENCES vendors,
    invoice_number text NOT NULL,
    amount numeric(18,2) NOT NULL CHECK(amount>0),
    currency char(3) NOT NULL,
    due_date date,
    line_items_json jsonb,
    raw_text text,
    source_file_url text,
    uploaded_by bigint REFERENCES users,
    status text NOT NULL CHECK (status IN ('received',
    'validated',
    'scheduled',
    'paid',
    'voided',
    'rejected'))
);
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE INDEX ON invoices (vendor_id,invoice_number);
CREATE INDEX ON invoices (uploaded_by);

CREATE TABLE agent_runs (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    user_id bigint NOT NULL REFERENCES users,
    kind text NOT NULL CHECK(kind IN ('finance','incident')),
    goal text NOT NULL,
    plan_json jsonb,
    final_summary text,
    adk_session_id text,
    injection_detected boolean NOT NULL DEFAULT false,
    halted_by bigint REFERENCES users,
    status text NOT NULL CHECK (status IN ('planning',
    'running',
    'awaiting_approval',
    'completed',
    'failed',
    'halted'))
);
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
CREATE INDEX ON agent_runs (user_id,created_at);
CREATE INDEX ON agent_runs (status);

CREATE TABLE payments (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    invoice_id bigint NOT NULL REFERENCES invoices,
    amount numeric(18,2) NOT NULL CHECK(amount>0),
    currency char(3) NOT NULL,
    scheduled_for date NOT NULL,
    created_by_run_id bigint NOT NULL REFERENCES agent_runs,
    status text NOT NULL CHECK (status IN ('scheduled',
    'voided'))
);
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
CREATE INDEX ON payments (invoice_id);
CREATE INDEX ON payments (created_by_run_id);
CREATE INDEX ON payments (created_at);

CREATE TABLE incidents (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    title text NOT NULL,
    source_alert_json jsonb,
    severity text,
    created_by bigint REFERENCES users,
    linked_run_id bigint REFERENCES agent_runs,
    status text NOT NULL CHECK (status IN ('open',
    'investigating',
    'awaiting_approval',
    'resolved',
    'halted'))
);
ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;
CREATE INDEX ON incidents (linked_run_id);
CREATE INDEX ON incidents (status);

CREATE TABLE service_logs (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    service text NOT NULL,
    level text NOT NULL,
    message text NOT NULL,
    ts timestamptz NOT NULL DEFAULT now(),
    commit_sha text
);
ALTER TABLE service_logs ENABLE ROW LEVEL SECURITY;
CREATE INDEX ON service_logs (service,ts);
CREATE INDEX ON service_logs (commit_sha);

CREATE TABLE github_fixtures (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    ref text NOT NULL,
    payload_json jsonb NOT NULL,
    UNIQUE(kind,ref),
    kind text NOT NULL CHECK (kind IN ('commit',
    'diff'))
);
ALTER TABLE github_fixtures ENABLE ROW LEVEL SECURITY;

CREATE TABLE run_steps (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    run_id bigint NOT NULL REFERENCES agent_runs,
    step_index integer NOT NULL,
    agent_name text NOT NULL,
    description text,
    tool_name text,
    tool_input_json jsonb,
    tool_output_json jsonb,
    risk_level text CHECK(risk_level IN ('LOW','MEDIUM','HIGH')),
    risk_reasons_json jsonb,
    duration_ms integer,
    error text,
    UNIQUE(run_id,step_index),
    UNIQUE(run_id,id),
    status text NOT NULL CHECK (status IN ('pending',
    'running',
    'done',
    'failed',
    'skipped',
    'awaiting_approval',
    'rejected',
    'undone'))
);
ALTER TABLE run_steps ENABLE ROW LEVEL SECURITY;

CREATE TABLE approvals (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    run_id bigint NOT NULL,
    step_id bigint NOT NULL,
    FOREIGN KEY(run_id,step_id) REFERENCES run_steps(run_id,id),
    tool_name text NOT NULL,
    args_hash text NOT NULL,
    requested_role text NOT NULL CHECK(requested_role IN ('admin','approver')),
    decided_by bigint REFERENCES users,
    comment text,
    edited_input_json jsonb,
    decided_at timestamptz,
    status text NOT NULL CHECK (status IN ('pending',
    'approved',
    'rejected',
    'consumed'))
);
ALTER TABLE approvals ENABLE ROW LEVEL SECURITY;
CREATE INDEX ON approvals (status,run_id,tool_name,args_hash);

CREATE TABLE audit_log (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    ts timestamptz NOT NULL DEFAULT now(),
    actor_id text,
    run_id bigint REFERENCES agent_runs,
    event_type text NOT NULL,
    payload_json jsonb NOT NULL,
    prev_hash text NOT NULL,
    hash text NOT NULL UNIQUE,
    actor_type text NOT NULL CHECK (actor_type IN ('user',
    'agent',
    'system'))
);
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
CREATE INDEX ON audit_log (run_id);
CREATE INDEX ON audit_log (ts);

CREATE TABLE policy_settings (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    key text UNIQUE NOT NULL,
    value jsonb NOT NULL
);
ALTER TABLE policy_settings ENABLE ROW LEVEL SECURITY;

-- Reject mutation even for ordinary backend writes.
CREATE FUNCTION reject_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Audit history is append-only';
END;
$$;
CREATE TRIGGER immutable_audit BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_log
FOR EACH STATEMENT EXECUTE FUNCTION reject_audit_change();
