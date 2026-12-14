import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireAdmin} from '@/lib/auth';
import {audit} from '@/lib/security';
import {ensureOpenCaseSchema} from '@/lib/open-case';

export async function GET(){
 try{
  await requireAdmin();await ensureOpenCaseSchema();
  await db.unsafe("delete from open_case_weekly_leaderboard where week_start < (date_trunc('week',now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo')");
  const week=(await db.unsafe("select date_trunc('week',now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo' as value"))[0]?.value;
  const leaders=await db.unsafe("select u.id,u.name,u.username,l.points,l.cases_solved,l.last_submitted_at from open_case_weekly_leaderboard l join users u on u.id=l.user_id where l.week_start=$1 and l.is_hidden=false order by l.points desc,l.last_submitted_at asc,u.username asc",[week]);
  return NextResponse.json({leaders,weekStartsAt:week});
 }catch(e:any){return NextResponse.json({error:e.message==='FORBIDDEN'?'Administrator access required.':'Could not load leaderboard.'},{status:e.message==='UNAUTHENTICATED'?401:403})}
}
export async function DELETE(request:Request){
 try{
  const admin=await requireAdmin();await ensureOpenCaseSchema();const body=await request.json();
  if(!body.userId)return NextResponse.json({error:'Participant is required.'},{status:400});
  const week=(await db.unsafe("select date_trunc('week',now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo' as value"))[0]?.value;
  await db.unsafe('update open_case_weekly_leaderboard set is_hidden=true where week_start=$1 and user_id=$2',[week,String(body.userId)]);
  await audit(admin.id,'remove_open_case_leaderboard_user',request,{userId:String(body.userId),weekStartsAt:week});
  return NextResponse.json({ok:true});
 }catch(e:any){return NextResponse.json({error:'Could not remove participant.'},{status:e.message==='UNAUTHENTICATED'?401:403})}
}
