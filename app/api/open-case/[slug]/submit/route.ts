import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {session} from '@/lib/auth';
import {ensureOpenCaseSchema} from '@/lib/open-case';

export async function POST(request:Request,{params}:{params:Promise<{slug:string}>}) {
  try {
    const user = await session();
    if (!user) return NextResponse.json({error:'Sign in before submitting your investigation.'},{status:401});
    await ensureOpenCaseSchema();
    await db.unsafe("delete from open_case_weekly_leaderboard where week_start < (date_trunc('week',now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo')");
    const {slug} = await params;
    const body = await request.json();
    const answers = body && body.answers && typeof body.answers==='object' ? body.answers : {};
    const cases = await db.unsafe("select id,points,opens_at,closes_at from open_cases where slug=$1 and status='published' limit 1",[slug]);
    if (!cases.length) return NextResponse.json({error:'Case not found.'},{status:404});
    const item:any = cases[0];
    if ((item.opens_at && new Date(item.opens_at).getTime()>Date.now()) || (item.closes_at && new Date(item.closes_at).getTime()<=Date.now())) return NextResponse.json({error:'This case is not accepting submissions.'},{status:403});
    const questions:any[] = await db.unsafe("select id,prompt,options,correct_answer,explanation from open_case_questions where case_id=$1 order by position asc",[item.id]);
    if (!questions.length) return NextResponse.json({error:'This case is not ready yet.'},{status:409});
    const validAnswers = questions.every((question:any)=>typeof answers[question.id]==='string' && (question.options||[]).includes(answers[question.id]));
    if (!validAnswers) return NextResponse.json({error:'Answer every question using one of the available options.'},{status:400});
    const prior = await db.unsafe("select id,score,correct_count,total_questions,submitted_at from open_case_submissions where case_id=$1 and user_id=$2 limit 1",[item.id,user.id]);
    if (prior.length) return NextResponse.json({error:'You have already submitted this case.',alreadySubmitted:true,result:prior[0]},{status:409});
    let correct = 0;
    const review = questions.map((q:any)=>{
      const chosen = String(answers[q.id]??'');
      const isCorrect = chosen===String(q.correct_answer);
      if (isCorrect) correct++;
      return {id:q.id,prompt:q.prompt,chosenAnswer:chosen,correctAnswer:q.correct_answer,correct:isCorrect,explanation:q.explanation||''};
    });
    const score = Math.round((correct/questions.length)*Number(item.points));
    const inserted = await db.unsafe("insert into open_case_submissions(case_id,user_id,score,correct_count,total_questions,answers) values($1,$2,$3,$4,$5,$6::jsonb) on conflict(case_id,user_id) do nothing returning id,score,correct_count,total_questions,submitted_at",[item.id,user.id,score,correct,questions.length,JSON.stringify(answers)]);
    if (!inserted.length) {
      const existing = await db.unsafe("select score,correct_count,total_questions,submitted_at from open_case_submissions where case_id=$1 and user_id=$2 limit 1",[item.id,user.id]);
      return NextResponse.json({error:'You have already submitted this case.',alreadySubmitted:true,result:existing[0]},{status:409});
    }
    await db.unsafe("insert into open_case_weekly_leaderboard(week_start,user_id,points,cases_solved,last_submitted_at) values(date_trunc('week',now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo',$1,$2,1,$3) on conflict(week_start,user_id) do update set points=open_case_weekly_leaderboard.points+excluded.points,cases_solved=open_case_weekly_leaderboard.cases_solved+1,last_submitted_at=case when excluded.points>0 then excluded.last_submitted_at when open_case_weekly_leaderboard.points=0 then least(open_case_weekly_leaderboard.last_submitted_at,excluded.last_submitted_at) else open_case_weekly_leaderboard.last_submitted_at end",[user.id,score,inserted[0].submitted_at]);
    return NextResponse.json({ok:true,result:inserted[0],review});
  } catch (error) {
    console.error('OPEN_CASE_SUBMIT_FAILED',error);
    return NextResponse.json({error:'Could not submit your answers.'},{status:500});
  }
}
