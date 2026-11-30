import {NextResponse} from 'next/server';
import {findCertificate} from '@/lib/certificateVerification';

export const dynamic='force-dynamic';

export async function GET(_:Request,{params}:{params:Promise<{certificateId:string}>}){
  try{
    const {certificateId}=await params;
    if(!certificateId||certificateId.length>100)return NextResponse.json({error:'Invalid certificate ID.'},{status:400});
    const cert=await findCertificate(certificateId);
    if(!cert)return NextResponse.json({error:'Certificate not found.'},{status:404});
    return NextResponse.json({
      certificateId:cert.certificate_id,
      studentName:cert.student_name,
      courseOrPath:cert.item_title,
      type:cert.certificate_kind,
      issuedAt:cert.issued_at,
      status:cert.status==='revoked'?'revoked':'valid',
      revokedAt:cert.revoked_at,
      revocationReason:cert.status==='revoked'?cert.revocation_reason:null
    });
  }catch{
    return NextResponse.json({error:'Could not verify this certificate right now.'},{status:500});
  }
}
