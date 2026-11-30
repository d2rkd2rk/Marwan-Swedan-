import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireUser} from '@/lib/auth';
import {canPublishCommunity,ensureCommunitySchema,moderateCommunityText,notifyCommunityMentions,safeCommunityUser} from '@/lib/community';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 try{
  let user:any=null;try{user=await requireUser()}catch{}await ensureCommunitySchema();
  const url=new URL(request.url);const limit=Math.min(30,Math.max(1,Number(url.searchParams.get('limit')||20)));const offset=Math.max(0,Number(url.searchParams.get('offset')||0));
  const rows=await db`select p.id as feed_id,coalesce(p.shared_post_id,p.id) as id,
   case when p.shared_post_id is null then p.body else original.body end as body,
   p.created_at,p.user_id,u.name,u.username,u.role,u.avatar_url,p.shared_post_id,
   original_user.id as original_user_id,original_user.name as original_name,original_user.username as original_username,original_user.role as original_role,original_user.avatar_url as original_avatar_url,
   (select count(*)::int from community_reactions r where r.post_id=coalesce(p.shared_post_id,p.id)) as reaction_count,
   exists(select 1 from community_reactions r where r.post_id=coalesce(p.shared_post_id,p.id) and r.user_id=${user?.id||'00000000-0000-0000-0000-000000000000'}) as reacted,
   (select count(*)::int from community_comments c where c.post_id=coalesce(p.shared_post_id,p.id) and c.status='published') as comment_count,
   (select count(*)::int from community_posts rp where rp.shared_post_id=coalesce(p.shared_post_id,p.id) and rp.status='published') as repost_count,
   exists(select 1 from community_posts mine where mine.user_id=${user?.id||'00000000-0000-0000-0000-000000000000'} and mine.shared_post_id=coalesce(p.shared_post_id,p.id) and mine.status='published') as reposted
   from community_posts p join users u on u.id=p.user_id
   join community_posts original on original.id=coalesce(p.shared_post_id,p.id)
   join users original_user on original_user.id=original.user_id
   where p.status='published' and original.status='published' order by p.created_at desc limit ${limit} offset ${offset}`;
  let viewerAvatar:string|null=null;if(user){const profile=await db`select avatar_url from users where id=${user.id} limit 1`;viewerAvatar=profile[0]?.avatar_url||null;}
  return NextResponse.json({posts:rows.map((p:any)=>({...p,user:safeCommunityUser(p),original_user:safeCommunityUser({user_id:p.original_user_id,name:p.original_name,username:p.original_username,role:p.original_role,avatar_url:p.original_avatar_url})})),canPublish:user?await canPublishCommunity(user):false,viewer:user?{id:user.id,name:user.name,username:user.username,role:user.role,avatar_url:viewerAvatar}:null});
 }catch(e:any){console.error('COMMUNITY_FEED_FAILED',e);return NextResponse.json({error:'Could not load the community.'},{status:500})}
}
export async function POST(request:Request){
 try{
  const user=await requireUser();await ensureCommunitySchema();
  if(!(await canPublishCommunity(user)))return NextResponse.json({error:'You need active access to at least one course or learning path to publish.'},{status:403});
  const body=await request.json();const content=String(body.body||'').trim();
  if(content.length<2||content.length>1200)return NextResponse.json({error:'Post must be between 2 and 1,200 characters.'},{status:400});
  const recent=await db`select count(*)::int as count from community_posts where user_id=${user.id} and shared_post_id is null and created_at>now()-interval '1 minute'`;if(Number(recent[0]?.count||0)>=3)return NextResponse.json({error:'Please wait before publishing another post.'},{status:429});const check=moderateCommunityText(content);if(!check.allowed)return NextResponse.json({error:check.reason},{status:422});
  const rows=await db`insert into community_posts(user_id,body) values(${user.id},${content}) returning id,body,created_at`;
  await notifyCommunityMentions(content,String(user.id),String(rows[0].id));
  return NextResponse.json({post:rows[0]}, {status:201});
 }catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Sign in required.':'Could not publish your post.'},{status:e.message==='UNAUTHENTICATED'?401:500})}
}
