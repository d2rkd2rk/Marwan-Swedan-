create extension if not exists pgcrypto;
create table if not exists users(id uuid primary key default gen_random_uuid(),name text not null,email text not null unique,whatsapp text not null,username text not null unique,password_hash text not null,role text not null default 'student' check(role in('student','admin','instructor')),is_blocked boolean not null default false,blocked_until timestamptz, bio text not null default '',avatar_url text,cv_url text,cv_name text,created_at timestamptz not null default now(),last_login_at timestamptz,username_updated_at timestamptz,password_change_allowed boolean not null default false);
create table if not exists courses(id uuid primary key default gen_random_uuid(),title text not null default 'Untitled Course',slug text not null unique,description text not null default '',category text not null default 'Cybersecurity',level text not null default 'Beginner',duration_minutes integer not null default 0,duration_seconds integer not null default 0,thumbnail_url text,ai_context text not null default '',is_free boolean not null default true,price numeric(10,2) not null default 0,published boolean not null default false,certificate_enabled boolean not null default false,whatsapp_number text,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
alter table users add column if not exists username_updated_at timestamptz;
alter table users add column if not exists bio text not null default '';
alter table users add column if not exists avatar_url text;
alter table users add column if not exists cv_url text;
alter table users add column if not exists cv_name text;
alter table users add column if not exists password_change_allowed boolean not null default false;
alter table courses add column if not exists is_free boolean not null default true;
alter table courses add column if not exists certificate_enabled boolean not null default false;
alter table courses add column if not exists whatsapp_number text;
alter table courses add column if not exists price numeric(10,2) not null default 0;
alter table courses alter column title set default 'Untitled Course';
alter table courses alter column description set default '';
alter table courses alter column category set default 'Cybersecurity';
alter table courses alter column level set default 'Beginner';
create table if not exists lessons(id uuid primary key default gen_random_uuid(),course_id uuid not null references courses(id) on delete cascade,title text not null,slug text not null,position integer not null default 0,duration_minutes integer not null default 0,duration_seconds integer not null default 0,video_url text,content text not null default '',published boolean not null default false,unique(course_id,slug));
alter table lessons add column if not exists file_url text;
alter table lessons add column if not exists file_name text;
alter table lessons add column if not exists is_public_preview boolean not null default false;
alter table lessons add column if not exists duration_scan_status text not null default '';
alter table lessons add column if not exists duration_scan_url text;
alter table lessons add column if not exists duration_scan_message text;
alter table lessons add column if not exists duration_scanned_at timestamptz;
create table if not exists enrollments(id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id) on delete cascade,course_id uuid not null references courses(id) on delete cascade,granted_by uuid references users(id),created_at timestamptz not null default now(),revoked_at timestamptz,unique(user_id,course_id));
create table if not exists lesson_progress(id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id) on delete cascade,lesson_id uuid not null references lessons(id) on delete cascade,completed boolean not null default false,updated_at timestamptz not null default now(),unique(user_id,lesson_id));
create table if not exists audit_logs(id uuid primary key default gen_random_uuid(),user_id uuid references users(id) on delete set null,action text not null,ip text,metadata jsonb not null default '{}'::jsonb,created_at timestamptz not null default now());
create table if not exists security_events(id uuid primary key default gen_random_uuid(),user_id uuid references users(id) on delete set null,event_type text not null,severity text not null default 'medium',ip text,metadata jsonb not null default '{}'::jsonb,created_at timestamptz not null default now());
create table if not exists otp_challenges(id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id) on delete cascade,purpose text not null check(purpose in('login','password_reset','password_change','email_change')),code_hash text not null,expires_at timestamptz not null,attempts integer not null default 0,consumed_at timestamptz,created_at timestamptz not null default now());
create table if not exists trusted_devices(id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id) on delete cascade,token_hash text not null unique,expires_at timestamptz not null,created_at timestamptz not null default now(),last_used_at timestamptz);
create table if not exists admin_login_links(id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id) on delete cascade,token_hash text not null unique,expires_at timestamptz not null,used_at timestamptz,created_at timestamptz not null default now());
create index if not exists audit_logs_user_idx on audit_logs(user_id,created_at desc);
create index if not exists security_events_user_idx on security_events(user_id,created_at desc);
create index if not exists enrollments_user_idx on enrollments(user_id,revoked_at);
create index if not exists otp_challenges_user_idx on otp_challenges(user_id,purpose,created_at desc);
create index if not exists trusted_devices_user_idx on trusted_devices(user_id,expires_at);
create index if not exists admin_login_links_user_idx on admin_login_links(user_id,expires_at,used_at);
alter table lesson_progress add column if not exists progress_seconds integer not null default 0;
alter table lesson_progress add column if not exists last_viewed_at timestamptz;
create index if not exists lesson_progress_user_idx on lesson_progress(user_id,updated_at desc);
create table if not exists course_certificates(id uuid primary key default gen_random_uuid(),certificate_id text not null unique,user_id uuid not null references users(id) on delete cascade,course_id uuid not null references courses(id) on delete cascade,issued_at timestamptz not null default now(),unique(user_id,course_id));
create index if not exists course_certificates_course_idx on course_certificates(course_id,issued_at desc);
create index if not exists course_certificates_user_idx on course_certificates(user_id,issued_at desc);
create table if not exists course_reviews(id uuid primary key default gen_random_uuid(),course_id uuid not null references courses(id) on delete cascade,user_id uuid not null references users(id) on delete cascade,rating smallint not null check(rating between 1 and 5),review text not null,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(course_id,user_id));
create index if not exists course_reviews_course_idx on course_reviews(course_id,created_at desc);
create table if not exists push_subscriptions(id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id) on delete cascade,endpoint text not null unique,p256dh text not null,auth text not null,created_at timestamptz not null default now(),last_used_at timestamptz not null default now(),disabled_at timestamptz);
alter table push_subscriptions add column if not exists disabled_at timestamptz;
create index if not exists push_subscriptions_user_idx on push_subscriptions(user_id,last_used_at desc);
create table if not exists paths(id uuid primary key default gen_random_uuid(),title text not null default 'Untitled Path',slug text not null unique,description text not null default '',category text not null default 'Cybersecurity',level text not null default 'Beginner',thumbnail_url text,is_free boolean not null default true,price numeric(10,2) not null default 0,published boolean not null default false,whatsapp_number text,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists path_courses(id uuid primary key default gen_random_uuid(),path_id uuid not null references paths(id) on delete cascade,course_id uuid not null references courses(id) on delete cascade,position integer not null default 1,created_at timestamptz not null default now(),unique(path_id,course_id));
create table if not exists path_enrollments(id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id) on delete cascade,path_id uuid not null references paths(id) on delete cascade,granted_by uuid references users(id),created_at timestamptz not null default now(),revoked_at timestamptz,unique(user_id,path_id));
create table if not exists path_certificates(id uuid primary key default gen_random_uuid(),certificate_id text not null unique,user_id uuid not null references users(id) on delete cascade,path_id uuid not null references paths(id) on delete cascade,issued_at timestamptz not null default now(),unique(user_id,path_id));
create index if not exists path_courses_path_idx on path_courses(path_id,position);
create index if not exists path_courses_course_idx on path_courses(course_id,path_id);
create index if not exists path_enrollments_user_idx on path_enrollments(user_id,revoked_at);
create index if not exists path_enrollments_path_idx on path_enrollments(path_id,revoked_at);
create index if not exists path_certificates_user_idx on path_certificates(user_id,issued_at desc);
create index if not exists path_certificates_path_idx on path_certificates(path_id,issued_at desc);

create table if not exists instructor_courses(id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id) on delete cascade,course_id uuid not null references courses(id) on delete cascade,created_at timestamptz not null default now(),unique(user_id,course_id));
create index if not exists instructor_courses_user_idx on instructor_courses(user_id,created_at desc);
create index if not exists instructor_courses_course_idx on instructor_courses(course_id);
create table if not exists instructor_uploads(id uuid primary key default gen_random_uuid(),instructor_id uuid not null references users(id) on delete cascade,course_id uuid not null references courses(id) on delete cascade,title text not null,file_url text not null,file_name text not null,duration_seconds integer not null default 0,status text not null default 'pending' check(status in('pending','approved','rejected')),lesson_id uuid references lessons(id) on delete set null,reviewed_by uuid references users(id) on delete set null,reviewed_at timestamptz,created_at timestamptz not null default now());
create index if not exists instructor_uploads_status_idx on instructor_uploads(status,created_at desc);
create index if not exists instructor_uploads_instructor_idx on instructor_uploads(instructor_id,created_at desc);


create table if not exists open_cases (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  difficulty text not null default 'Intermediate' check (difficulty in ('Beginner','Intermediate','Advanced')),
  points integer not null default 100,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  opens_at timestamptz,
  closes_at timestamptz,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists open_case_questions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references open_cases(id) on delete cascade,
  position integer not null default 1,
  question_type text not null check (question_type in ('multiple_choice','true_false')),
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  correct_answer text not null,
  explanation text not null default ''
);
create table if not exists open_case_submissions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references open_cases(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  score integer not null,
  correct_count integer not null,
  total_questions integer not null,
  answers jsonb not null default '{}'::jsonb,
  submitted_at timestamptz not null default now(),
  unique(case_id,user_id)
);
create index if not exists open_cases_public_idx on open_cases(status, opens_at, closes_at);
create index if not exists open_case_questions_order_idx on open_case_questions(case_id,position);
create index if not exists open_case_submissions_week_idx on open_case_submissions(submitted_at desc,score desc);
create index if not exists open_case_submissions_user_idx on open_case_submissions(user_id,submitted_at desc);
