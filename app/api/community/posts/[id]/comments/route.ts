import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireUser} from '@/lib/auth';
import {canPublishCommunity,ensureCommunitySchema,moderateCommunityText,safeCommunityUser} from '@/lib/community';
type Ctx={params:Promise<{id:string}>};
export async function GET(_:Request,{params}:Ctx){
 try{await requireUser();await ensureCommunitySchema();const {id}=await params;const rows=await db`select c.id,c.body,c.created_at,u.id as user_id,u.name,u.username,u.role,u.avatar_url from community_comments c join users u on u.id=c.user_id where c.post_id=${id} and c.status='published' order by c.created_at asc limit 100`;return NextResponse.json({comments:rows.map((c:any)=>({...c,user:safeCommunityUser(c)}))})}
 catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Sign in required.':'Could not load comments.'},{status:e.message==='UNAUTHENTICATED'?401:500})}
}
export async function POST(request:Request,{params}:Ctx){
 try{const user=await requireUser();await ensureCommunitySchema();if(!(await canPublishCommunity(user)))return NextResponse.json({error:'Active course or path access is required to comment.'},{status:403});const {id}=await params;const body=await request.json();const content=String(body.body||'').trim();if(content.length<1||content.length>600)return NextResponse.json({error:'Comment must be 1–600 characters.'},{status:400});const recent=await db`select count(*)::int as count from community_comments where user_id=${user.id} and created_at>now()-interval '1 minute'`;if(Number(recent[0]?.count||0)>=10)return NextResponse.json({error:'Please slow down before adding another comment.'},{status:429});const check=moderateCommunityText(content);if(!check.allowed)return NextResponse.json({error:check.reason},{status:422});const exists=await db`select id from community_posts where id=${id} and status='published' limit 1`;if(!exists.length)return NextResponse.json({error:'Post not found.'},{status:404});const rows=await db`insert into community_comments(post_id,user_id,body) values(${id},${user.id},${content}) returning id,body,created_at`;return NextResponse.json({comment:rows[0]},{status:201})}
 catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Sign in required.':'Could not add comment.'},{status:e.message==='UNAUTHENTICATED'?401:500})}
}
