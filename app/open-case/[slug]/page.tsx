import {redirect} from 'next/navigation';
import db from '@/lib/db';
import {session} from '@/lib/auth';
import {ensureOpenCaseSchema} from '@/lib/open-case';
import CaseDetailClient from './CaseDetailClient';

export const dynamic='force-dynamic';

export default async function OpenCaseDetailPage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 let user:any;
 try{
  user=await session();
 }catch(error){
  console.error('OPEN_CASE_SESSION_FAILED',error);
  return <CaseDetailClient slug={slug} initialError="We couldn't verify your session. Please sign in again and reopen this case."/>;
 }
 if(!user)redirect('/login?next='+encodeURIComponent('/open-case/'+slug));
 try{
  await ensureOpenCaseSchema();
  const rows=await db.unsafe("select id,title,slug,description,difficulty,points,opens_at,closes_at from open_cases where slug=$1 and status='published' limit 1",[slug]);
  if(!rows.length)return <CaseDetailClient slug={slug} initialError="This investigation does not exist or is no longer published."/>;
  const item:any=rows[0];
  const now=Date.now();
  if((item.opens_at&&new Date(item.opens_at).getTime()>now)||(item.closes_at&&new Date(item.closes_at).getTime()<=now))return <CaseDetailClient slug={slug} initialError="This investigation is not currently open."/>;
  const questionRows=await db.unsafe("select id,position,question_type,prompt,options from open_case_questions where case_id=$1 order by position asc",[item.id]);
  // Normalize JSONB options explicitly: depending on the database driver/runtime,
  // a JSON column may arrive as either an already-parsed array or a JSON string.
  const questions=questionRows.map((question:any)=>{
   let options=question.options;
   if(typeof options==='string'){
    try{options=JSON.parse(options)}catch{options=[]}
   }
   if(!Array.isArray(options))options=[];
   options=options.filter((option:any)=>typeof option==='string'&&option.trim().length>0);
   if(question.question_type==='true_false'&&options.length===0)options=['True','False'];
   return {...question,options};
  });
  const prior=await db.unsafe("select score,correct_count,total_questions,submitted_at from open_case_submissions where case_id=$1 and user_id=$2 limit 1",[item.id,user.id]);
  return <CaseDetailClient slug={slug} initialCase={item} initialQuestions={questions as any[]} initialSubmission={prior[0]||null}/>;
 }catch(error){
  console.error('OPEN_CASE_PAGE_LOAD_FAILED',error);
  return <CaseDetailClient slug={slug} initialError="We couldn't load this investigation right now. Please refresh the page." />;
 }
}
