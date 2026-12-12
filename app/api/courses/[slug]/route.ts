import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireUser,session} from '@/lib/auth';
import {ensurePathTables,hasCourseAccess,hasCourseAccessViaPath,hasStandaloneCourseAccess} from '@/lib/pathAccess';
import {ensureQuizSchema} from '@/lib/quizzes';

function parseWatchRanges(value:unknown):any[]{
  if(Array.isArray(value))return value;
  if(typeof value==='string'){
    try{const parsed=JSON.parse(value);return Array.isArray(parsed)?parsed:[];}catch{return [];}
  }
  return [];
}

function parseQuizOptions(value:unknown):string[]{
  if(Array.isArray(value))return value.map((option:any)=>String(option??'')).filter(Boolean);
  if(typeof value==='string'){
    try{
      const parsed=JSON.parse(value);
      return Array.isArray(parsed)?parsed.map((option:any)=>String(option??'')).filter(Boolean):[];
    }catch{return [];}
  }
  return [];
}

export async function GET(_:Request,{params}:{params:Promise<{slug:string}>}){
  try{
    const user=await session();
    const {slug}=await params;
    if(!process.env.DATABASE_URL)return NextResponse.json({error:'Database is not configured.'},{status:503});
    await db`alter table lessons add column if not exists duration_seconds integer not null default 0`;
    await db`alter table courses add column if not exists duration_seconds integer not null default 0`;
    await db`update lessons set duration_seconds=duration_minutes*60 where duration_seconds=0 and duration_minutes>0`;
    const rows=await db`select id,title,slug,description,category,level,coalesce((select sum(l.duration_seconds)::int from lessons l where l.course_id=courses.id),0) as duration_seconds,coalesce((select round(sum(l.duration_seconds)::numeric/60)::int from lessons l where l.course_id=courses.id),0) as duration_minutes,thumbnail_url,ai_context,is_free,price,published from courses where slug=${slug} and published=true limit 1`;
    const course=rows[0] as any;
    if(!course)return NextResponse.json({error:'Course not found.'},{status:404});
    await db`alter table lessons add column if not exists is_public_preview boolean not null default false`;
    if(user)await ensurePathTables();
    const isAdmin=user?.role==='admin';
    const isInstructor=user?.role==='instructor';
    let enrolled=Boolean(isAdmin);
    if(user&&!enrolled)enrolled=await hasCourseAccess(user.id,course.id);
    const lessons=await db`select id,title,slug,position,duration_minutes,duration_seconds,published,is_public_preview,video_url,file_url,file_name from lessons where course_id=${course.id} and published=true order by position asc`;
    let quizzes:any[]=[];
    if(enrolled){
      await ensureQuizSchema();
      const quizRows=await db`select id,title,total_grade,passing_percentage,after_lesson_id from quizzes where course_id=${course.id} and published=true order by created_at asc`;
      const quizIds=quizRows.map((quiz:any)=>quiz.id);
      const questionRows=quizIds.length?await db`select id,quiz_id,position,question_type,prompt,options from quiz_questions where quiz_id=any(${quizIds}::uuid[]) order by position asc`:[];
      quizzes=quizRows.map((quiz:any)=>({
        ...quiz,
        title:String(quiz.title??''),
        questions:questionRows
          .filter((question:any)=>String(question.quiz_id)===String(quiz.id))
          .map((question:any)=>({
            id:String(question.id),
            type:question.question_type==='true_false'?'true_false':'multiple_choice',
            prompt:String(question.prompt??''),
            options:parseQuizOptions(question.options)
          }))
      }));
    }
    const safeLessons=enrolled?lessons:lessons.map((l:any)=>({id:l.id,title:l.title,slug:l.slug,position:l.position,duration_minutes:l.duration_minutes,duration_seconds:l.duration_seconds,published:l.published,is_public_preview:Boolean(l.is_public_preview),...(l.is_public_preview?{video_url:l.video_url,file_url:l.file_url,file_name:l.file_name}:{})}));
    let progress:any[]=[];
    if(enrolled){
      await db`alter table lesson_progress add column if not exists progress_seconds integer not null default 0`;
      await db`alter table lesson_progress add column if not exists last_viewed_at timestamptz`;
      await db`create table if not exists lesson_watch_state(user_id uuid not null references users(id) on delete cascade,lesson_id uuid not null references lessons(id) on delete cascade,watch_ranges jsonb not null default '[]'::jsonb,duration_seconds integer not null default 0,last_position real,last_heartbeat_at timestamptz,session_id text,updated_at timestamptz not null default now(),primary key(user_id,lesson_id))`;
      const rows=await db`select lp.lesson_id,lp.completed,lp.progress_seconds,lp.updated_at,lp.last_viewed_at,coalesce(ws.watch_ranges,'[]'::jsonb) as watch_ranges,coalesce(ws.duration_seconds,0) as duration_seconds from lesson_progress lp join lessons l on l.id=lp.lesson_id left join lesson_watch_state ws on ws.lesson_id=lp.lesson_id and ws.user_id=lp.user_id where lp.user_id=${user.id} and l.course_id=${course.id}`;
      progress=rows.map((row:any)=>{const ranges=parseWatchRanges(row.watch_ranges);const watchedSeconds=ranges.reduce((sum:number,r:any)=>sum+Math.max(0,Number(r[1])-Number(r[0])),0);return {...row,watched_seconds:Math.floor(watchedSeconds),watch_percent:row.duration_seconds?Math.min(100,Math.floor(watchedSeconds/row.duration_seconds*100)):0,watch_ranges:undefined}});
    }
    const certificateBlockedByPath=Boolean(user&&!isAdmin&&!isInstructor&&!(await hasStandaloneCourseAccess(user.id,course.id))&&await hasCourseAccessViaPath(user.id,course.id));
    return NextResponse.json({course:{...course,ai_context:undefined},lessons:safeLessons,quizzes,progress,enrolled,isInstructor,requiresPurchase:!course.is_free&&!enrolled,certificateBlockedByPath});
  }catch(e:any){return NextResponse.json({error:'Authentication required'},{status:401})}
}

export async function POST(_:Request,{params}:{params:Promise<{slug:string}>}){try{const user=await requireUser();const {slug}=await params;const rows=await db`select id,is_free,published from courses where slug=${slug} limit 1`;const course=rows[0] as any;if(!course||!course.published)return NextResponse.json({error:'Course not found.'},{status:404});if(!course.is_free)return NextResponse.json({error:'Paid courses require admin-granted access.'},{status:403});await ensurePathTables();await db`insert into enrollments(user_id,course_id,granted_by,source) values(${user.id},${course.id},null,'free') on conflict(user_id,course_id) do update set revoked_at=null,source=case when enrollments.source='admin' and enrollments.revoked_at is null then 'admin' else 'free' end`;return NextResponse.json({ok:true,enrolled:true})}catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Authentication required':'Could not enroll in course.'},{status:401})}}
