import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireUser} from '@/lib/auth';
import {ensureCommunitySchema} from '@/lib/community';
export async function POST(request:Request){
 try{const user=await requireUser();await ensureCommunitySchema();const body=await request.json();const postId=String(body.postId||'');const commentId=String(body.commentId||'');const reason=String(body.reason||'').trim().slice(0,80);const details=String(body.details||'').trim().slice(0,500);if(Boolean(postId)===Boolean(commentId)||!reason)return NextResponse.json({error:'Choose one item and a report reason.'},{status:400});if(postId){const exists=await db`select id from community_posts where id=${postId} and status='published'`;if(!exists.length)return NextResponse.json({error:'Content not found.'},{status:404})}else{const exists=await db`select id from community_comments where id=${commentId} and status='published'`;if(!exists.length)return NextResponse.json({error:'Content not found.'},{status:404})}await db`insert into community_reports(reporter_id,post_id,comment_id,reason,details) values(${user.id},${postId||null},${commentId||null},${reason},${details})`;return NextResponse.json({ok:true})}
 catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Sign in required.':'Could not submit report.'},{status:e.message==='UNAUTHENTICATED'?401:500})}
}
