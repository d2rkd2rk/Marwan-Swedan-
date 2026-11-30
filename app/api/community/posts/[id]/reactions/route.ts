import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireUser} from '@/lib/auth';
import {canPublishCommunity,createCommunityNotification,ensureCommunitySchema} from '@/lib/community';
type Ctx={params:Promise<{id:string}>};
export async function POST(_:Request,{params}:Ctx){
 try{
  const user=await requireUser();await ensureCommunitySchema();if(!(await canPublishCommunity(user)))return NextResponse.json({error:'Active course or path access is required to react.'},{status:403});
  const {id}=await params;const post=await db`select id,user_id from community_posts where id=${id} and status='published' and shared_post_id is null limit 1`;if(!post.length)return NextResponse.json({error:'Post not found.'},{status:404});
  const existing=await db`select id from community_reactions where post_id=${id} and user_id=${user.id} limit 1`;
  if(existing.length){await db`delete from community_reactions where post_id=${id} and user_id=${user.id}`;return NextResponse.json({reacted:false})}
  await db`insert into community_reactions(post_id,user_id) values(${id},${user.id}) on conflict(post_id,user_id) do nothing`;
  await createCommunityNotification(String(post[0].user_id),String(user.id),'like',id);
  return NextResponse.json({reacted:true});
 }catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Sign in required.':'Could not update reaction.'},{status:e.message==='UNAUTHENTICATED'?401:500})}
}
