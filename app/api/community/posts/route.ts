import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireUser} from '@/lib/auth';
import {canPublishCommunity,ensureCommunitySchema,moderateCommunityText,safeCommunityUser} from '@/lib/community';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 try{
  let user:any=null;try{user=await requireUser()}catch{}await ensureCommunitySchema();
  const url=new URL(request.url);const limit=Math.min(30,Math.max(1,Number(url.searchParams.get('limit')||20)));const offset=Math.max(0,Number(url.searchParams.get('offset')||0));
  const rows=await db`select p.id,p.body,p.created_at,p.user_id,u.name,u.username,u.role,u.avatar_url,
   (select count(*)::int from community_reactions r where r.post_id=p.id) as reaction_count,
   exists(select 1 from community_reactions r where r.post_id=p.id and r.user_id=${user?.id||'00000000-0000-0000-0000-000000000000'}) as reacted,
   (select count(*)::int from community_comments c where c.post_id=p.id and c.status='published') as comment_count
   from community_posts p join users u on u.id=p.user_id
   where p.status='published' order by p.created_at desc limit ${limit} offset ${offset}`;
  return NextResponse.json({posts:rows.map((p:any)=>({...p,user:safeCommunityUser(p)})),canPublish:user?await canPublishCommunity(user):false,viewer:user?{id:user.id,name:user.name,username:user.username,role:user.role,avatar_url:user.avatar_url||null}:null});
 }catch(e:any){return NextResponse.json({error:'Could not load the community.'},{status:500})}
}
export async function POST(request:Request){
 try{
  const user=await requireUser();await ensureCommunitySchema();
  if(!(await canPublishCommunity(user)))return NextResponse.json({error:'You need active access to at least one course or learning path to publish.'},{status:403});
  const body=await request.json();const content=String(body.body||'').trim();
  if(content.length<2||content.length>1200)return NextResponse.json({error:'Post must be between 2 and 1,200 characters.'},{status:400});
  const recent=await db`select count(*)::int as count from community_posts where user_id=${user.id} and created_at>now()-interval '1 minute'`;if(Number(recent[0]?.count||0)>=3)return NextResponse.json({error:'Please wait before publishing another post.'},{status:429});const check=moderateCommunityText(content);if(!check.allowed)return NextResponse.json({error:check.reason},{status:422});
  const rows=await db`insert into community_posts(user_id,body) values(${user.id},${content}) returning id,body,created_at`;
  return NextResponse.json({post:rows[0]}, {status:201});
 }catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Sign in required.':'Could not publish your post.'},{status:e.message==='UNAUTHENTICATED'?401:500})}
}

export async function DELETE(request:Request,{params}: {params:Promise<{id:string}>}){
 try{
  const user=await requireUser();await ensureCommunitySchema();const {id}=await params;
  const rows=await db`select id,user_id from community_posts where id=${id} and status='published' limit 1`;
  if(!rows.length)return NextResponse.json({error:'Post not found.'},{status:404});
  if(user.role!=='admin'&&String(rows[0].user_id)!==String(user.id))return NextResponse.json({error:'You can only delete your own posts.'},{status:403});
  await db`update community_posts set status='removed',updated_at=now() where id=${id}`;
  return NextResponse.json({success:true});
 }catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Sign in required.':'Could not delete the post.'},{status:e.message==='UNAUTHENTICATED'?401:500})}
}
