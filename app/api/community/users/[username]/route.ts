import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireUser} from '@/lib/auth';
import {ensureCommunitySchema,safeCommunityUser} from '@/lib/community';
type Ctx={params:Promise<{username:string}>};
export async function GET(_:Request,{params}:Ctx){
 try{await requireUser();await ensureCommunitySchema();const {username}=await params;const users=await db`select id,name,username,role,bio,avatar_url,created_at from users where lower(username)=lower(${username}) limit 1`;if(!users.length)return NextResponse.json({error:'Account not found.'},{status:404});const profile=users[0] as any;const posts=await db`select p.id,p.body,p.created_at,(select count(*)::int from community_reactions r where r.post_id=p.id) as reaction_count,(select count(*)::int from community_comments c where c.post_id=p.id and c.status='published') as comment_count from community_posts p where p.user_id=${profile.id} and p.status='published' order by p.created_at desc limit 30`;return NextResponse.json({profile:safeCommunityUser(profile),created_at:profile.created_at,posts})}
 catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Sign in required.':'Could not load profile.'},{status:e.message==='UNAUTHENTICATED'?401:500})}
}
