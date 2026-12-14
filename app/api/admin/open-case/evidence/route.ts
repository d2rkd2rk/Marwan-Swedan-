import {NextResponse} from 'next/server';
import {PutObjectCommand,S3Client} from '@aws-sdk/client-s3';
import {getSignedUrl} from '@aws-sdk/s3-request-presigner';
import db from '@/lib/db';
import {requireAdmin} from '@/lib/auth';
import {ensureOpenCaseSchema} from '@/lib/open-case';

function storage(){
 const accessKeyId=process.env.TIGRIS_STORAGE_ACCESS_KEY_ID,secretAccessKey=process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY,Bucket=process.env.TIGRIS_STORAGE_BUCKET;
 if(!accessKeyId||!secretAccessKey||!Bucket)throw new Error('TIGRIS_NOT_CONFIGURED');
 return {Bucket,client:new S3Client({region:'auto',endpoint:'https://t3.storage.dev',forcePathStyle:false,credentials:{accessKeyId,secretAccessKey}})};
}
export async function POST(request:Request){
 try{
  const admin=await requireAdmin(); await ensureOpenCaseSchema();
  const body=await request.json(),caseId=String(body.caseId||''),name=String(body.name||'').trim(),type=String(body.type||'application/octet-stream'),size=Number(body.size);
  const found=await db.unsafe('select id from open_cases where id=$1 limit 1',[caseId]);
  if(!found.length)return NextResponse.json({error:'Save the case before uploading evidence.'},{status:404});
  if(!name||name.length>240||/[\\/]/.test(name)||name==='.'||name==='..')return NextResponse.json({error:'Invalid file name.'},{status:400});
  if(!Number.isSafeInteger(size)||size<1||size>500_000_000)return NextResponse.json({error:'Each file must be smaller than 500 MB.'},{status:400});
  const safeName=name.replace(/[^a-zA-Z0-9._-]/g,'_'),key=`open-case-evidence/${caseId}/${crypto.randomUUID()}-${safeName}`;
  const {Bucket,client}=storage();
  const uploadUrl=await getSignedUrl(client,new PutObjectCommand({Bucket,Key:key,ContentType:type}),{expiresIn:900});
  await db.unsafe('insert into open_case_evidence(case_id,storage_key,file_name,content_type,file_size,uploaded_by) values($1,$2,$3,$4,$5,$6)',[caseId,key,name,type,size,admin.id]);
  return NextResponse.json({uploadUrl,key,name});
 }catch(e:any){return NextResponse.json({error:e.message==='FORBIDDEN'?'Administrator access required.':e.message==='TIGRIS_NOT_CONFIGURED'?'File storage is not configured.':'Could not prepare evidence upload.'},{status:e.message==='UNAUTHENTICATED'?401:e.message==='FORBIDDEN'?403:e.message==='TIGRIS_NOT_CONFIGURED'?503:500})}
}
export async function DELETE(request:Request){
 try{
  await requireAdmin(); await ensureOpenCaseSchema(); const body=await request.json();
  await db.unsafe('delete from open_case_evidence where id=$1',[String(body.id||'')]);
  return NextResponse.json({ok:true});
 }catch(e:any){return NextResponse.json({error:'Could not remove evidence.'},{status:e.message==='UNAUTHENTICATED'?401:403})}
}
