import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireUser} from '@/lib/auth';
import {canPublishCommunity,ensureCommunitySchema} from '@/lib/community';
type Ctx={params:Promise<{id:string}>};
export async function POST(_:Request,{params}:Ctx){
 try{
  const user=await requireUser();await ensureCommunitySchema();if(!(await canPublishCommunity(user)))return NextResponse.json({error:'Active course or path access is required to repost.'},{status:403});
  const {id}=await params;const rows=await db`select id,coalesce(shared_post_id,id) as original_id from community_posts where id=${id} and status='published' limit 1`;if(!rows.length)return NextResponse.json({error:'Post not found.'},{status:404});
  const originalId=String(rows[0].original_id);const existing=await db`select id from community_posts where user_id=${user.id} and shared_post_id=${originalId} and status='published' limit 1`;
  if(existing.length){await db`update community_posts set status='removed',updated_at=now() where id=${existing[0].id}`;return NextResponse.json({reposted:false})}
  await db`insert into community_posts(user_id,body,shared_post_id) values(${user.id},'',${originalId})`;
  return NextResponse.json({reposted:true});
 }catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Sign in required.':'Could not repost this post.'},{status:e.message==='UNAUTHENTICATED'?401:500})}
}
