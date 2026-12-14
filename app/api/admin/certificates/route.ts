import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireAdmin} from '@/lib/auth';
import {ensureCertificateVerificationSchema} from '@/lib/certificateVerification';

export const dynamic='force-dynamic';

export async function GET(request:Request){
  try{
    await requireAdmin();
    await ensureCertificateVerificationSchema();
    const q=new URL(request.url).searchParams.get('q')?.trim()||'';
    const like='%'+q+'%';
    const rows=await db`
      select cc.certificate_id,cc.issued_at,cc.status,cc.revoked_at,cc.revocation_reason,u.name as student_name,c.title as item_title,'course'::text as certificate_kind
      from course_certificates cc join users u on u.id=cc.user_id join courses c on c.id=cc.course_id
      where ${q}='' or cc.certificate_id ilike ${like} or u.name ilike ${like} or c.title ilike ${like}
      union all
      select pc.certificate_id,pc.issued_at,pc.status,pc.revoked_at,pc.revocation_reason,u.name as student_name,p.title as item_title,'path'::text as certificate_kind
      from path_certificates pc join users u on u.id=pc.user_id join paths p on p.id=pc.path_id
      where ${q}='' or pc.certificate_id ilike ${like} or u.name ilike ${like} or p.title ilike ${like}
      order by issued_at desc
      limit 300
    `;
    return NextResponse.json({certificates:rows});
  }catch(e:any){return NextResponse.json({error:e.message==='FORBIDDEN'?'Forbidden':'Authentication required'},{status:e.message==='FORBIDDEN'?403:401})}
}

export async function POST(request:Request){
  try{
    const admin=await requireAdmin();
    await ensureCertificateVerificationSchema();
    const body=await request.json();
    const certificateId=String(body.certificateId||'').trim();
    const reason=String(body.reason||'').trim();
    if(!certificateId)return NextResponse.json({error:'Certificate ID is required.'},{status:400});
    if(reason.length<5||reason.length>500)return NextResponse.json({error:'Enter a revocation reason between 5 and 500 characters.'},{status:400});
    const course=await db`update course_certificates set status='revoked',revoked_at=now(),revoked_by=${admin.id},revocation_reason=${reason} where certificate_id=${certificateId} and status<>'revoked' returning certificate_id`;
    const path=course.length?[]:await db`update path_certificates set status='revoked',revoked_at=now(),revoked_by=${admin.id},revocation_reason=${reason} where certificate_id=${certificateId} and status<>'revoked' returning certificate_id`;
    if(!course.length&&!path.length){
      const existing=await db`select certificate_id,status from course_certificates where certificate_id=${certificateId} union all select certificate_id,status from path_certificates where certificate_id=${certificateId} limit 1`;
      if(!existing.length)return NextResponse.json({error:'Certificate not found.'},{status:404});
      return NextResponse.json({error:'This certificate is already revoked.'},{status:409});
    }
    await db`insert into audit_logs(user_id,action,metadata) values(${admin.id},'revoke_certificate',${db.json({certificateId,reason})})`;
    return NextResponse.json({ok:true,certificateId});
  }catch(e:any){return NextResponse.json({error:e.message==='FORBIDDEN'?'Forbidden':'Could not revoke certificate.'},{status:e.message==='FORBIDDEN'?403:400})}
}
