import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireAdmin} from '@/lib/auth';
import {ensureCommunitySchema} from '@/lib/community';
export async function GET(){
 try{await requireAdmin();await ensureCommunitySchema();const rows=await db`select r.id,r.reason,r.details,r.status,r.created_at,r.post_id,r.comment_id,reporter.name as reporter_name,reporter.username as reporter_username,p.body as post_body,c.body as comment_body,pu.username as post_author,cu.username as comment_author from community_reports r join users reporter on reporter.id=r.reporter_id left join community_posts p on p.id=r.post_id left join users pu on pu.id=p.user_id left join community_comments c on c.id=r.comment_id left join users cu on cu.id=c.user_id where r.status='open' order by r.created_at desc limit 200`;return NextResponse.json({reports:rows})}
 catch(e:any){return NextResponse.json({error:e.message==='FORBIDDEN'?'Admin access required.':'Authentication required.'},{status:e.message==='FORBIDDEN'?403:401})}
}
export async function PATCH(request:Request){
 try{const admin=await requireAdmin();await ensureCommunitySchema();const body=await request.json();const id=String(body.id||'');const action=String(body.action||'');if(!id||!['dismiss','review','hide','restore','remove'].includes(action))return NextResponse.json({error:'Invalid moderation action.'},{status:400});const reports=await db`select id,post_id,comment_id from community_reports where id=${id} limit 1`;if(!reports.length)return NextResponse.json({error:'Report not found.'},{status:404});const r=reports[0] as any;if(action==='hide'||action==='remove'||action==='restore'){const status=action==='restore'?'published':action==='hide'?'hidden':'removed';if(r.post_id)await db`update community_posts set status=${status},updated_at=now() where id=${r.post_id}`;if(r.comment_id)await db`update community_comments set status=${status} where id=${r.comment_id}`}await db`update community_reports set status=${action==='dismiss'?'dismissed':'reviewed'},reviewed_by=${admin.id},reviewed_at=now() where id=${id}`;return NextResponse.json({ok:true})}
 catch(e:any){return NextResponse.json({error:e.message==='FORBIDDEN'?'Admin access required.':'Could not update moderation item.'},{status:e.message==='FORBIDDEN'?403:500})}
}
