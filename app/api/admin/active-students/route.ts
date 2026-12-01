import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireAdmin} from '@/lib/auth';

async function ensureCompletionTimestamp(){
  await db`alter table lesson_progress add column if not exists completed_at timestamptz`;
  await db`update lesson_progress set completed_at=updated_at where completed=true and completed_at is null`;
  await db`create index if not exists lesson_progress_completed_at_idx on lesson_progress(completed_at desc) where completed=true`;
}

export async function GET(){
  try{
    await requireAdmin();
    await ensureCompletionTimestamp();
    const rows=await db`
      select u.id,u.name,u.username,u.email,u.whatsapp,
        count(distinct lp.lesson_id)::int as completed_lessons_48h,
        count(distinct l.course_id)::int as active_courses,
        array_agg(distinct c.title) filter(where c.title is not null) as course_titles,
        max(lp.completed_at) as last_activity_at,
        (select count(*)::int from lesson_progress all_lp
          join lessons all_l on all_l.id=all_lp.lesson_id
          where all_lp.user_id=u.id and all_lp.completed=true) as total_completed_lessons
      from users u
      join lesson_progress lp on lp.user_id=u.id
      join lessons l on l.id=lp.lesson_id
      join courses c on c.id=l.course_id
      where u.role='student' and lp.completed=true
        and lp.completed_at >= now()-interval '48 hours'
      group by u.id,u.name,u.username,u.email,u.whatsapp
      order by completed_lessons_48h desc,last_activity_at desc,u.name asc
      limit 10
    `;
    const summary=await db`
      select count(distinct lp.user_id)::int as active_students,
        count(distinct lp.lesson_id)::int as lessons_completed,
        count(distinct l.course_id)::int as courses_with_activity
      from lesson_progress lp join users u on u.id=lp.user_id
      join lessons l on l.id=lp.lesson_id
      where u.role='student' and lp.completed=true
        and lp.completed_at >= now()-interval '48 hours'
    `;
    return NextResponse.json({students:rows,summary:summary[0]||{active_students:0,lessons_completed:0,courses_with_activity:0},windowHours:48});
  }catch(e:any){
    const forbidden=e.message==='FORBIDDEN';
    const unauthenticated=e.message==='UNAUTHENTICATED';
    return NextResponse.json({error:forbidden?'Forbidden':unauthenticated?'Authentication required':'Could not load student activity.'},{status:forbidden?403:unauthenticated?401:500});
  }
}
