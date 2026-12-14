import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireAdmin} from '@/lib/auth';
import {audit} from '@/lib/security';
export async function GET(request:Request){
  try{
    await requireAdmin();
    const q=(new URL(request.url).searchParams.get('q')||'').trim();
    const rows=q
      ? await db`select e.id,e.user_id,e.course_id,e.created_at,e.revoked_at,u.name,u.email,u.username,u.whatsapp,c.title as course_title from enrollments e join users u on u.id=e.user_id join courses c on c.id=e.course_id where e.revoked_at is null and (u.name ilike ${'%'+q+'%'} or u.username ilike ${'%'+q+'%'} or u.whatsapp ilike ${'%'+q+'%'} or u.email ilike ${'%'+q+'%'}) order by e.created_at desc`
      : await db`select e.id,e.user_id,e.course_id,e.created_at,e.revoked_at,u.name,u.email,u.username,u.whatsapp,c.title as course_title from enrollments e join users u on u.id=e.user_id join courses c on c.id=e.course_id where e.revoked_at is null order by e.created_at desc`;
    return NextResponse.json({enrollments:rows});
  }catch(e:any){
    return NextResponse.json({error:e.message==='FORBIDDEN'?'Forbidden':'Authentication required'},{status:e.message==='FORBIDDEN'?403:401});
  }
}
export async function POST(request:Request){try{const admin=await requireAdmin();await db`alter table enrollments add column if not exists source text not null default 'admin'`;const body=await request.json();const courseId=String(body.courseId||'');const rawIds=Array.isArray(body.userIds)?body.userIds:[body.userId];const userIds:string[]=Array.from(new Set<string>((rawIds as unknown[]).filter((id):id is string=>typeof id==='string'&&id.trim().length>0).map(id=>id.trim())));if(!courseId||!userIds.length)return NextResponse.json({error:'At least one account and a course are required.'},{status:400});if(userIds.length>500)return NextResponse.json({error:'Select no more than 500 accounts at once.'},{status:400});const rows=await db`insert into enrollments(user_id,course_id,granted_by,source) select selected.user_id,${courseId},${admin.id},'admin' from unnest(${userIds}::uuid[]) as selected(user_id) on conflict(user_id,course_id) do update set granted_by=${admin.id},revoked_at=null,source='admin' returning user_id`;await audit(admin.id,'grant_course_access',request,{courseId,userIds,granted:Number(rows.length)});return NextResponse.json({ok:true,granted:rows.length})}catch(e:any){return NextResponse.json({error:e.message==='FORBIDDEN'?'Forbidden':'Request failed'},{status:e.message==='FORBIDDEN'?403:400})}}
export async function DELETE(request:Request){
  try{
    const admin=await requireAdmin();
    const body=await request.json();
    const courseId=String(body.courseId||'');
    const rawIds=Array.isArray(body.userIds)?body.userIds:[body.userId];
    const userIds:string[]=Array.from(new Set<string>((rawIds as unknown[]).filter((id):id is string=>typeof id==='string'&&id.trim().length>0).map(id=>id.trim())));
    if(!courseId||!userIds.length)return NextResponse.json({error:'At least one account and a course are required.'},{status:400});
    if(userIds.length>500)return NextResponse.json({error:'Select no more than 500 accounts at once.'},{status:400});
    const rows=await db`update enrollments set revoked_at=now() where course_id=${courseId} and user_id=any(${userIds}::uuid[]) and revoked_at is null returning user_id`;
    await db`update push_subscriptions ps set disabled_at=now() where ps.user_id=any(${userIds}::uuid[]) and ps.disabled_at is null and not exists(select 1 from enrollments e where e.user_id=ps.user_id and e.revoked_at is null)`;
    await audit(admin.id,'revoke_course_access',request,{courseId,userIds,revoked:Number(rows.length)});
    return NextResponse.json({ok:true,revoked:rows.length});
  }catch(e:any){
    return NextResponse.json({error:e.message==='FORBIDDEN'?'Forbidden':'Request failed'},{status:e.message==='FORBIDDEN'?403:400});
  }
}
