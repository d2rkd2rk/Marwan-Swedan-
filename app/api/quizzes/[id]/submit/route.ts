import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireUser} from '@/lib/auth';
import {ensureQuizSchema} from '@/lib/quizzes';
import {ensurePathTables,hasCourseAccess} from '@/lib/pathAccess';

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  try{
    const user=await requireUser();await ensureQuizSchema();await ensurePathTables();
    const {id}=await params;
    const rows=await db`select q.id,q.title,q.total_grade,q.passing_percentage,q.published,c.id as course_id,c.published as course_published from quizzes q join courses c on c.id=q.course_id where q.id=${id} limit 1`;
    const quiz=rows[0] as any;
    if(!quiz||!quiz.published||!quiz.course_published)return NextResponse.json({error:'Quiz not found.'},{status:404});
    const allowed=user.role==='admin'||await hasCourseAccess(user.id,quiz.course_id);
    if(!allowed)return NextResponse.json({error:'You do not have access to this course.'},{status:403});
    if(user.role==='instructor')return NextResponse.json({error:'Instructors cannot submit student quizzes.'},{status:403});
    const questions=await db`select id,question_type,options,correct_answer from quiz_questions where quiz_id=${id} order by position asc`;
    if(!questions.length)return NextResponse.json({error:'This quiz has no questions.'},{status:400});
    const body=await request.json();
    const answers=body.answers&&typeof body.answers==='object'?body.answers:{};
    let correctCount=0;
    for(const question of questions){
      const submitted=String(answers[question.id]??'');
      if(submitted&&submitted===String(question.correct_answer))correctCount++;
    }
    const totalGrade=Number(quiz.total_grade);
    const rawScore=totalGrade*correctCount/questions.length;
    const score=Math.round((rawScore+Number.EPSILON)*100)/100;
    const percentage=correctCount/questions.length*100;
    const passed=percentage>=Number(quiz.passing_percentage);
    await db`insert into quiz_attempts(quiz_id,user_id,score,correct_count,total_questions,passed) values(${id},${user.id},${score},${correctCount},${questions.length},${passed})`;
    return NextResponse.json({ok:true,score,totalGrade,correctCount,totalQuestions:questions.length,percentage:Math.round(percentage*100)/100,passed});
  }catch(e:any){return NextResponse.json({error:e.message==='UNAUTHENTICATED'?'Authentication required':e.message==='FORBIDDEN'?'Forbidden':'Could not submit quiz.'},{status:e.message==='UNAUTHENTICATED'?401:e.message==='FORBIDDEN'?403:400})}
}
