import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireUser} from '@/lib/auth';
import {ensureCommunitySchema} from '@/lib/community';
type Ctx={params:Promise<{id:string}>};
export async function DELETE(_:Request,{params}:Ctx){
 try{
  const user=await requireUser();await ensureCommunitySchema();const {id}=await params;
  const rows=await db`select id,user_id,shared_post_id from community_posts where id=${id} and status='published' limit 1`;
  if(!rows.length)return NextResponse.json({error:'Post not found.'},{status:404});
  if(user.role!=='admin'&&String(rows[0].user_id)!==String(user.id))return NextResponse.json({error:'You can only delete your own posts.'},{status:403});
  await db`update community_posts set status='removed',updated_at=now() where id=${id}`;
  return NextResponse.json({success:true});
 }catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Sign in required.':'Could not delete the post.'},{status:e.message==='UNAUTHENTICATED'?401:500})}
}
