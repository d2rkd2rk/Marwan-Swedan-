import db from '@/lib/db';

let schemaPromise:Promise<void>|null=null;

export function ensureQuizSchema(){
  if(!schemaPromise){
    schemaPromise=(async()=>{
      await db`create table if not exists quizzes(
        id uuid primary key default gen_random_uuid(),
        course_id uuid not null references courses(id) on delete cascade,
        after_lesson_id uuid not null references lessons(id) on delete cascade,
        title text not null,
        total_grade numeric(8,2) not null default 10,
        passing_percentage integer not null default 70,
        published boolean not null default false,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )`;
      await db`create index if not exists quizzes_course_position_idx on quizzes(course_id,after_lesson_id,created_at)`;
      await db`create table if not exists quiz_questions(
        id uuid primary key default gen_random_uuid(),
        quiz_id uuid not null references quizzes(id) on delete cascade,
        position integer not null default 1,
        question_type text not null check(question_type in ('multiple_choice','true_false')),
        prompt text not null,
        options jsonb not null default '[]'::jsonb,
        correct_answer text not null
      )`;
      await db`create index if not exists quiz_questions_quiz_position_idx on quiz_questions(quiz_id,position)`;
      await db`create table if not exists quiz_attempts(
        id uuid primary key default gen_random_uuid(),
        quiz_id uuid not null references quizzes(id) on delete cascade,
        user_id uuid not null references users(id) on delete cascade,
        score numeric(8,2) not null,
        correct_count integer not null,
        total_questions integer not null,
        passed boolean not null,
        submitted_at timestamptz not null default now()
      )`;
      await db`create index if not exists quiz_attempts_user_quiz_idx on quiz_attempts(user_id,quiz_id,submitted_at desc)`;
    })().catch(error=>{schemaPromise=null;throw error});
  }
  return schemaPromise;
}
