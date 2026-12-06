import {NextResponse} from 'next/server';
import {GetObjectCommand,S3Client} from '@aws-sdk/client-s3';
import {getSignedUrl} from '@aws-sdk/s3-request-presigner';
import db from '@/lib/db';
import {session} from '@/lib/auth';
import {ensureOpenCaseSchema} from '@/lib/open-case';
export const dynamic='force-dynamic';
export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}){
 try{
  const user=await session(); if(!user)return NextResponse.json({error:'Sign in required.'},{status:401});
  await ensureOpenCaseSchema(); const {slug}=await params;
  const cases=await db.unsafe("select id from open_cases where slug=$1 and status='published' and (opens_at is null or opens_at<=now()) and (closes_at is null or closes_at>now()) limit 1",[slug]);
  if(!cases.length)return NextResponse.json({error:'Case not available.'},{status:404});
  const rows=await db.unsafe('select id,file_name,content_type,file_size,storage_key from open_case_evidence where case_id=$1 order by created_at asc',[cases[0].id]);
  if(!rows.length)return NextResponse.json({files:[]});
  const accessKeyId=process.env.TIGRIS_STORAGE_ACCESS_KEY_ID,secretAccessKey=process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY,Bucket=process.env.TIGRIS_STORAGE_BUCKET;
  if(!accessKeyId||!secretAccessKey||!Bucket)throw new Error('TIGRIS_NOT_CONFIGURED');
  const client=new S3Client({region:'auto',endpoint:'https://t3.storage.dev',forcePathStyle:false,credentials:{accessKeyId,secretAccessKey}});
  const files=await Promise.all(rows.map(async (f:any)=>({id:f.id,name:f.file_name,type:f.content_type,size:Number(f.file_size),url:await getSignedUrl(client,new GetObjectCommand({Bucket,Key:f.storage_key,ResponseContentDisposition:`attachment; filename*=UTF-8''${encodeURIComponent(f.file_name)}`}),{expiresIn:300})})));
  return NextResponse.json({files});
 }catch(e){console.error('OPEN_CASE_EVIDENCE_FAILED',e);return NextResponse.json({error:'Could not load evidence files.'},{status:500})}
}
