import db from '@/lib/db';

let schemaPromise: Promise<void> | null = null;

export function ensureOpenCaseSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await db.unsafe("create table if not exists open_cases (id uuid primary key default gen_random_uuid(), title text not null, slug text not null unique, description text not null default '', difficulty text not null default 'Intermediate' check (difficulty in ('Beginner','Intermediate','Advanced')), points integer not null default 100, status text not null default 'draft' check (status in ('draft','published','archived')), opens_at timestamptz, closes_at timestamptz, created_by uuid references users(id) on delete set null, created_at timestamptz not null default now(), updated_at timestamptz not null default now())");
      await db.unsafe("create table if not exists open_case_questions (id uuid primary key default gen_random_uuid(), case_id uuid not null references open_cases(id) on delete cascade, position integer not null default 1, question_type text not null check (question_type in ('multiple_choice','true_false')), prompt text not null, options jsonb not null default '[]'::jsonb, correct_answer text not null, explanation text not null default '')");
      await db.unsafe("create table if not exists open_case_submissions (id uuid primary key default gen_random_uuid(), case_id uuid not null references open_cases(id) on delete cascade, user_id uuid not null references users(id) on delete cascade, score integer not null, correct_count integer not null, total_questions integer not null, answers jsonb not null default '{}'::jsonb, submitted_at timestamptz not null default now(), unique(case_id,user_id))");
      await db.unsafe("create table if not exists open_case_evidence (id uuid primary key default gen_random_uuid(), case_id uuid not null references open_cases(id) on delete cascade, storage_key text not null unique, file_name text not null, content_type text not null default 'application/octet-stream', file_size bigint not null, uploaded_by uuid references users(id) on delete set null, created_at timestamptz not null default now())");
      await db.unsafe("create index if not exists open_case_evidence_case_idx on open_case_evidence(case_id,created_at)");
      await db.unsafe("create index if not exists open_cases_public_idx on open_cases(status, opens_at, closes_at)");
      await db.unsafe("create index if not exists open_case_questions_order_idx on open_case_questions(case_id,position)");
      await db.unsafe("create index if not exists open_case_submissions_week_idx on open_case_submissions(submitted_at desc,score desc)");
      await db.unsafe("create index if not exists open_case_submissions_user_idx on open_case_submissions(user_id,submitted_at desc)");
    })().catch(error => { schemaPromise = null; throw error; });
  }
  return schemaPromise;
}
