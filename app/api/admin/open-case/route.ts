import {NextResponse} from 'next/server';
import {DeleteObjectCommand,S3Client} from '@aws-sdk/client-s3';
import db from '@/lib/db';
import {requireAdmin} from '@/lib/auth';
import {audit} from '@/lib/security';
import {ensureOpenCaseSchema} from '@/lib/open-case';

export async function GET() {
  try {
    await requireAdmin();
    await ensureOpenCaseSchema();
    const cases = await db.unsafe(`
      select c.*,
        coalesce((
          select json_agg(json_build_object(
            'id', q.id,
            'case_id', q.case_id,
            'position', q.position,
            'question_type', q.question_type,
            'prompt', q.prompt,
            'options', q.options,
            'correct_answer', q.correct_answer,
            'explanation', q.explanation
          ) order by q.position asc)
          from open_case_questions q
          where q.case_id = c.id
        ), '[]'::json) as questions
      from open_cases c
      order by c.created_at desc
    `);
    return NextResponse.json({cases});
  } catch (error:any) {
    return NextResponse.json({error:error.message==='FORBIDDEN'?'Administrator access required.':'Could not load cases.'},{status:error.message==='UNAUTHENTICATED'?401:403});
  }
}

function slugify(value:string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80);
}

export async function POST(request:Request) {
  try {
    const user = await requireAdmin();
    await ensureOpenCaseSchema();
    const body = await request.json();
    const id = String(body.id||'');
    const title = String(body.title||'').trim();
    const slug = slugify(String(body.slug||title));
    const description = String(body.description||'').trim();
    const difficulty = ['Beginner','Intermediate','Advanced'].includes(body.difficulty)?body.difficulty:'Intermediate';
    const points = Number(body.points||100);
    const status = body.status==='published'?'published':'draft';
    const opensAt = body.opensAt?new Date(body.opensAt):null;
    const closesAt = body.closesAt?new Date(body.closesAt):null;
    if (title.length<4 || title.length>120 || !slug || !/^[a-z0-9-]{3,80}$/.test(slug)) return NextResponse.json({error:'Enter a valid title and URL slug.'},{status:400});
    if (!Number.isInteger(points)||points<10||points>10000) return NextResponse.json({error:'Points must be between 10 and 10,000.'},{status:400});
    if (opensAt && Number.isNaN(opensAt.getTime())) return NextResponse.json({error:'Invalid opening date.'},{status:400});
    if (closesAt && Number.isNaN(closesAt.getTime())) return NextResponse.json({error:'Invalid closing date.'},{status:400});
    if (opensAt && closesAt && closesAt<=opensAt) return NextResponse.json({error:'Closing date must be after opening date.'},{status:400});
    if (!Array.isArray(body.questions)||body.questions.length<1||body.questions.length>30) return NextResponse.json({error:'Add between 1 and 30 questions.'},{status:400});
    const questions = body.questions.map((q:any,index:number)=>{
      const type = q.type==='true_false'?'true_false':'multiple_choice';
      const prompt = String(q.prompt||'').trim();
      const options = type==='true_false'?['True','False']:(Array.isArray(q.options)?q.options.map((v:any)=>String(v||'').trim()).filter(Boolean):[]);
      const correct = String(q.correctAnswer||'');
      if (!prompt) throw new Error('Every question needs text.');
      if (options.length<2||options.length>6||new Set(options).size!==options.length||!options.includes(correct)) throw new Error('Every question needs 2–6 unique options and a correct answer.');
      return {position:index+1,type,prompt,options,correct,explanation:String(q.explanation||'').trim().slice(0,1000)};
    });
    let caseId = id;
    await db.begin(async tx=>{
      if (id) {
        const found = await tx.unsafe("select id from open_cases where id=$1 limit 1",[id]);
        if (!found.length) throw new Error('CASE_NOT_FOUND');
        await tx.unsafe("update open_cases set title=$1,slug=$2,description=$3,difficulty=$4,points=$5,status=$6,opens_at=$7,closes_at=$8,updated_at=now() where id=$9",[title,slug,description,difficulty,points,status,opensAt,closesAt,id]);
        await tx.unsafe("delete from open_case_questions where case_id=$1",[id]);
      } else {
        const inserted = await tx.unsafe("insert into open_cases(title,slug,description,difficulty,points,status,opens_at,closes_at,created_by) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id",[title,slug,description,difficulty,points,status,opensAt,closesAt,user.id]);
        caseId = String(inserted[0].id);
      }
      for (const q of questions) await tx.unsafe("insert into open_case_questions(case_id,position,question_type,prompt,options,correct_answer,explanation) values($1,$2,$3,$4,$5::jsonb,$6,$7)",[caseId,q.position,q.type,q.prompt,JSON.stringify(q.options),q.correct,q.explanation]);
    });
    await audit(user.id,id?'update_open_case':'create_open_case',request,{caseId,slug,questionCount:questions.length,status});
    return NextResponse.json({ok:true,caseId});
  } catch (error:any) {
    const status = error.message==='FORBIDDEN'?403:error.message==='UNAUTHENTICATED'?401:error.message==='CASE_NOT_FOUND'?404:error.code==='23505'?409:400;
    return NextResponse.json({error:error.message==='CASE_NOT_FOUND'?'Case not found.':error.message||'Could not save case.'},{status});
  }
}

export async function DELETE(request:Request) {
  try {
    const user = await requireAdmin();
    await ensureOpenCaseSchema();
    const body = await request.json();
    if (!body.id) return NextResponse.json({error:'Case id is required.'},{status:400});
    const caseId=String(body.id);
    if(body.action==='delete'){
      const found=await db.unsafe('select id from open_cases where id=$1 limit 1',[caseId]);
      if(!found.length)return NextResponse.json({error:'Case not found.'},{status:404});
      const files=await db.unsafe('select storage_key from open_case_evidence where case_id=$1',[caseId]);
      if(files.length){
        const accessKeyId=process.env.TIGRIS_STORAGE_ACCESS_KEY_ID,secretAccessKey=process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY,Bucket=process.env.TIGRIS_STORAGE_BUCKET;
        if(!accessKeyId||!secretAccessKey||!Bucket)return NextResponse.json({error:'File storage is not configured; case was not deleted.'},{status:503});
        const client=new S3Client({region:'auto',endpoint:'https://t3.storage.dev',forcePathStyle:false,credentials:{accessKeyId,secretAccessKey}});
        for(const file of files)await client.send(new DeleteObjectCommand({Bucket,Key:file.storage_key}));
      }
      await db.unsafe('delete from open_cases where id=$1',[caseId]);
      const week=(await db.unsafe("select date_trunc('week',now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo' as value"))[0]?.value;
      await db.unsafe("delete from open_case_weekly_leaderboard l where l.week_start=$1 and not exists(select 1 from open_case_submissions s where s.user_id=l.user_id and s.submitted_at >= $1)",[week]);
      await db.unsafe("update open_case_weekly_leaderboard l set points=(select coalesce(sum(s.score),0)::int from open_case_submissions s where s.user_id=l.user_id and s.submitted_at >= $1),cases_solved=(select count(*)::int from open_case_submissions s where s.user_id=l.user_id and s.submitted_at >= $1),last_submitted_at=(select case when coalesce(sum(s.score),0)>0 then max(s.submitted_at) filter(where s.score>0) else min(s.submitted_at) end from open_case_submissions s where s.user_id=l.user_id and s.submitted_at >= $1) where l.week_start=$1 and exists(select 1 from open_case_submissions s where s.user_id=l.user_id and s.submitted_at >= $1)",[week]);
      await audit(user.id,'permanently_delete_open_case',request,{caseId,evidenceFiles:files.length});
      return NextResponse.json({ok:true,deleted:true});
    }
    await db.unsafe("update open_cases set status='archived',updated_at=now() where id=$1",[caseId]);
    await audit(user.id,'archive_open_case',request,{caseId});
    return NextResponse.json({ok:true,archived:true});
  } catch (error:any) {
    return NextResponse.json({error:error.message==='FORBIDDEN'?'Administrator access required.':'Could not archive case.'},{status:error.message==='UNAUTHENTICATED'?401:403});
  }
}
