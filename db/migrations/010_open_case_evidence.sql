create table if not exists open_case_evidence (
 id uuid primary key default gen_random_uuid(),
 case_id uuid not null references open_cases(id) on delete cascade,
 storage_key text not null unique,
 file_name text not null,
 content_type text not null default 'application/octet-stream',
 file_size bigint not null,
 uploaded_by uuid references users(id) on delete set null,
 created_at timestamptz not null default now()
);
create index if not exists open_case_evidence_case_idx on open_case_evidence(case_id,created_at);
