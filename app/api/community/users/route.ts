import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireUser} from '@/lib/auth';
import {canPublishCommunity,ensureCommunitySchema,safeCommunityUser} from '@/lib/community';
export async function GET(request:Request){
 try{const user=await requireUser();await ensureCommunitySchema();if(!(await canPublishCommunity(user)))return NextResponse.json({users:[]});const q=new URL(request.url).searchParams.get('q')||'';const query=q.replace(/^@/,'').trim().toLowerCase();if(query.length<1)return NextResponse.json({users:[]});const rows=await db`select id,name,username,role,avatar_url from users where lower(username) like ${query+'%'} order by username asc limit 8`;return NextResponse.json({users:rows.map((r:any)=>safeCommunityUser(r))})}
 catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Sign in required.':'Could not search members.'},{status:e.message==='UNAUTHENTICATED'?401:500})}
}
