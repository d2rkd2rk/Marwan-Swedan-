import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireUser} from '@/lib/auth';
import {audit} from '@/lib/security';
import {ensureQuizSchema} from '@/lib/quizzes';
import {ensureInstructorSchema,instructorHasCourse} from '@/lib/instructors';

async function authorizeCourse(user:any,courseId:string){
  if(user.role==='admin')return true;
  if(user.role!=='instructor')return false;
  await ensureInstructorSchema();
  return instructorHasCourse(user.id,courseId);
}

function normalizeQuestions(value:any){
  if(!Array.isArray(value)||value.length<1||value.length>100)throw new Error('Add between 1 and 100 questions.');
  return value.map((item:any,index:number)=>{
    const type=item.type==='true_false'?'true_false':'multiple_choice';
    const prompt=String(item.prompt||'').trim();
    if(!prompt)throw new Error('Every question needs question text.');
    const options=type==='true_false'?['True','False']:(Array.isArray(item.options)?item.options.map((x:any)=>String(x||'').trim()).filter(Boolean):[]);
    if(type==='multiple_choice'&&(options.length<2||options.length>6))throw new Error('Multiple-choice questions need 2 to 6 non-empty options.');
    if(type==='multiple_choice'&&new Set(options).size!==options.length)throw new Error('Multiple-choice options must be different.');
    const correct=String(item.correctAnswer||'');
    if(!options.includes(correct))throw new Error('Choose a valid correct answer for every question.');
    return {type,prompt,options,correct,position:index+1};
  });
}

export async function GET(request:Request){
  try{
    const user=await requireUser();
    if(!['admin','instructor'].includes(user.role))throw new Error('FORBIDDEN');
    await ensureQuizSchema();
    const courseId=new URL(request.url).searchParams.get('courseId');
    if(!courseId)return NextResponse.json({error:'courseId is required.'},{status:400});
    if(!(await authorizeCourse(user,courseId)))throw new Error('FORBIDDEN');
    const quizzes=await db`select q.*,l.title as lesson_title,l.position as lesson_position from quizzes q join lessons l on l.id=q.after_lesson_id where q.course_id=${courseId} order by l.position asc,q.created_at asc`;
    const ids=quizzes.map((q:any)=>q.id);
    const questions=ids.length?await db`select id,quiz_id,position,question_type,prompt,options,correct_answer from quiz_questions where quiz_id=any(${ids}::uuid[]) order by position asc`:[];
    return NextResponse.json({quizzes:quizzes.map((q:any)=>({...q,questions:questions.filter((item:any)=>item.quiz_id===q.id).map((item:any)=>({id:item.id,type:item.question_type,prompt:item.prompt,options:item.options,correctAnswer:item.correct_answer}))}))});
  }catch(e:any){return NextResponse.json({error:e.message==='FORBIDDEN'?'Forbidden':'Could not load quizzes.'},{status:e.message==='FORBIDDEN'?403:e.message==='UNAUTHENTICATED'?401:400})}
}

export async function POST(request:Request){
  try{
    const user=await requireUser();
    if(!['admin','instructor'].includes(user.role))throw new Error('FORBIDDEN');
    await ensureQuizSchema();
    const body=await request.json();
    const id=String(body.id||'');
    const courseId=String(body.courseId||'');
    const lessonId=String(body.afterLessonId||'');
    const title=String(body.title||'').trim();
    const totalGrade=Number(body.totalGrade);
    const passingPercentage=Number(body.passingPercentage);
    if(!courseId||!lessonId||!title)return NextResponse.json({error:'Course, placement lesson, and quiz title are required.'},{status:400});
    if(!(await authorizeCourse(user,courseId)))throw new Error('FORBIDDEN');
    if(!Number.isFinite(totalGrade)||totalGrade<=0||totalGrade>10000)return NextResponse.json({error:'Total grade must be greater than 0.'},{status:400});
    if(!Number.isInteger(passingPercentage)||passingPercentage<0||passingPercentage>100)return NextResponse.json({error:'Passing percentage must be between 0 and 100.'},{status:400});
    const questions=normalizeQuestions(body.questions);
    const validLesson=await db`select id from lessons where id=${lessonId} and course_id=${courseId} and published=true limit 1`;
    if(!validLesson.length)return NextResponse.json({error:'The selected lesson does not belong to this course.'},{status:400});
    let quizId=id;
    await db.begin(async tx=>{
      if(id){
        const existing=await tx`select id from quizzes where id=${id} and course_id=${courseId} limit 1`;
        if(!existing.length)throw new Error('QUIZ_NOT_FOUND');
        const updated=await tx`update quizzes set after_lesson_id=${lessonId},title=${title},total_grade=${totalGrade},passing_percentage=${passingPercentage},published=${Boolean(body.published)},updated_at=now() where id=${id} and course_id=${courseId} returning id`;
        if(!updated.length)throw new Error('QUIZ_NOT_FOUND');
        await tx`delete from quiz_questions where quiz_id=${id}`;
      }else{
        const inserted=await tx`insert into quizzes(course_id,after_lesson_id,title,total_grade,passing_percentage,published) values(${courseId},${lessonId},${title},${totalGrade},${passingPercentage},${Boolean(body.published)}) returning id`;
        quizId=String(inserted[0].id);
      }
      for(const question of questions){
        await tx`insert into quiz_questions(quiz_id,position,question_type,prompt,options,correct_answer) values(${quizId},${question.position},${question.type},${question.prompt},${JSON.stringify(question.options)}::jsonb,${question.correct})`;
      }
    });
    await audit(user.id,id?'update_quiz':'create_quiz',request,{quizId,courseId,questionCount:questions.length});
    return NextResponse.json({ok:true,quizId});
  }catch(e:any){
    const status=e.message==='FORBIDDEN'?403:e.message==='QUIZ_NOT_FOUND'?404:e.message==='UNAUTHENTICATED'?401:400;
    return NextResponse.json({error:e.message==='FORBIDDEN'?'Forbidden':e.message==='QUIZ_NOT_FOUND'?'Quiz not found.':e.message||'Could not save quiz.'},{status});
  }
}

export async function DELETE(request:Request){
  try{
    const user=await requireUser();
    if(!['admin','instructor'].includes(user.role))throw new Error('FORBIDDEN');
    await ensureQuizSchema();
    const {id}=await request.json();
    if(!id)return NextResponse.json({error:'Quiz id is required.'},{status:400});
    const existing=await db`select id,course_id from quizzes where id=${String(id)} limit 1`;
    if(!existing.length)return NextResponse.json({error:'Quiz not found.'},{status:404});
    const courseId=String(existing[0].course_id);
    if(!(await authorizeCourse(user,courseId)))throw new Error('FORBIDDEN');
    await db`delete from quizzes where id=${String(id)}`;
    await audit(user.id,'delete_quiz',request,{quizId:id,courseId});
    return NextResponse.json({ok:true});
  }catch(e:any){return NextResponse.json({error:e.message==='FORBIDDEN'?'Forbidden':e.message==='UNAUTHENTICATED'?'Authentication required.':'Could not delete quiz.'},{status:e.message==='FORBIDDEN'?403:e.message==='UNAUTHENTICATED'?401:400})}
}
