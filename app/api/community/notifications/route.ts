import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireUser} from '@/lib/auth';
import {ensureCommunitySchema,safeCommunityUser} from '@/lib/community';
export const dynamic='force-dynamic';
export async function GET(){
 try{const user=await requireUser();await ensureCommunitySchema();const rows=await db`select n.id,n.type,n.post_id,n.comment_id,n.created_at,n.read_at,a.id as actor_id,a.name as actor_name,a.username as actor_username,a.role as actor_role,a.avatar_url as actor_avatar,c.body as comment_body,p.body as post_body from community_notifications n join users a on a.id=n.actor_id left join community_comments c on c.id=n.comment_id left join community_posts p on p.id=n.post_id where n.recipient_id=${user.id} order by n.created_at desc limit 60`;const unread=await db`select count(*)::int as count from community_notifications where recipient_id=${user.id} and read_at is null`;return NextResponse.json({notifications:rows.map((n:any)=>({...n,actor:safeCommunityUser({user_id:n.actor_id,name:n.actor_name,username:n.actor_username,role:n.actor_role,avatar_url:n.actor_avatar})})),unread:Number(unread[0]?.count||0)})}
 catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Sign in required.':'Could not load notifications.'},{status:e.message==='UNAUTHENTICATED'?401:500})}
}
export async function POST(request:Request){
 try{const user=await requireUser();await ensureCommunitySchema();const body=await request.json().catch(()=>({}));if(body.id)await db`update community_notifications set read_at=coalesce(read_at,now()) where id=${String(body.id)} and recipient_id=${user.id}`;else await db`update community_notifications set read_at=coalesce(read_at,now()) where recipient_id=${user.id} and read_at is null`;return NextResponse.json({ok:true})}
 catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Sign in required.':'Could not update notifications.'},{status:e.message==='UNAUTHENTICATED'?401:500})}
}
