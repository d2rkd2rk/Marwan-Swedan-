import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {session} from '@/lib/auth';
import {audit} from '@/lib/security';
import {ensurePathTables,hasCourseAccess} from '@/lib/pathAccess';
export async function GET(request:Request,{params}:{params:Promise<{slug:string,lessonSlug:string}>}){
  const {slug,lessonSlug}=await params;
  const user=await session();
  if(user?.role==='instructor')return NextResponse.json({error:'Instructor accounts can upload videos only.'},{status:403});
  await db`alter table lessons add column if not exists is_public_preview boolean not null default false`;
  const rows=await db`select l.id,l.title,l.slug,l.position,l.duration_minutes,l.video_url,l.file_url,l.file_name,l.content,l.is_public_preview,c.id as course_id,c.title as course_title,c.slug as course_slug,c.is_free from lessons l join courses c on c.id=l.course_id where c.slug=${slug} and c.slug is not null and c.published=true and l.slug=${lessonSlug} and l.published=true limit 1`;
  const lesson=rows[0] as any;
  if(!lesson)return NextResponse.json({error:'Lesson not found.'},{status:404});
  let allowed=Boolean(lesson.is_public_preview)||Boolean(lesson.is_free)||user?.role==='admin';
  if(user&&!allowed){
    await ensurePathTables();
    allowed=await hasCourseAccess(user.id,lesson.course_id);
  }
  if(!allowed)return NextResponse.json({error:'Course access has not been granted.'},{status:403});
  if(user)await audit(user.id,'lesson_view',request,{lessonId:lesson.id,courseId:lesson.course_id});
  return NextResponse.json({lesson});
}