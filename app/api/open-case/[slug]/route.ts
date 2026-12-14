import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {session} from '@/lib/auth';
import {ensureOpenCaseSchema} from '@/lib/open-case';

export const dynamic = 'force-dynamic';

export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}) {
  try {
    const user = await session();
    if (!user) return NextResponse.json({error:'Sign in to investigate this case.',loginRequired:true},{status:401});
    await ensureOpenCaseSchema();
    const {slug} = await params;
    const rows = await db.unsafe("select id,title,slug,description,difficulty,points,opens_at,closes_at from open_cases where slug=$1 and status='published' limit 1",[slug]);
    if (!rows.length) return NextResponse.json({error:'Case not found.'},{status:404});
    const item:any = rows[0];
    if (item.opens_at && new Date(item.opens_at).getTime()>Date.now()) return NextResponse.json({error:'This case has not opened yet.'},{status:403});
    if (item.closes_at && new Date(item.closes_at).getTime()<=Date.now()) return NextResponse.json({error:'This case is closed.'},{status:403});
    const questions = await db.unsafe("select id,position,question_type,prompt,options from open_case_questions where case_id=$1 order by position asc",[item.id]);
    const prior = await db.unsafe("select score,correct_count,total_questions,submitted_at from open_case_submissions where case_id=$1 and user_id=$2 limit 1",[item.id,user.id]);
    return NextResponse.json({case:item,questions,submission:prior[0]||null,user:{name:user.name,username:user.username}});
  } catch (error) {
    console.error('OPEN_CASE_DETAIL_FAILED',error);
    return NextResponse.json({error:'Could not load this case.'},{status:500});
  }
}
