import db from '@/lib/db';

export async function ensureCertificateVerificationSchema(){
  await db`alter table course_certificates add column if not exists status text not null default 'valid'`;
  await db`alter table course_certificates add column if not exists revoked_at timestamptz`;
  await db`alter table course_certificates add column if not exists revoked_by uuid references users(id) on delete set null`;
  await db`alter table course_certificates add column if not exists revocation_reason text`;
  await db`alter table path_certificates add column if not exists status text not null default 'valid'`;
  await db`alter table path_certificates add column if not exists revoked_at timestamptz`;
  await db`alter table path_certificates add column if not exists revoked_by uuid references users(id) on delete set null`;
  await db`alter table path_certificates add column if not exists revocation_reason text`;
  await db`create index if not exists course_certificates_status_idx on course_certificates(status,issued_at desc)`;
  await db`create index if not exists path_certificates_status_idx on path_certificates(status,issued_at desc)`;
}

export async function findCertificate(certificateId:string){
  await ensureCertificateVerificationSchema();
  const rows=await db`
    select cc.certificate_id,cc.issued_at,cc.status,cc.revoked_at,cc.revocation_reason,
      u.name as student_name,c.title as item_title,'course'::text as certificate_kind
    from course_certificates cc join users u on u.id=cc.user_id join courses c on c.id=cc.course_id
    where cc.certificate_id=${certificateId}
    union all
    select pc.certificate_id,pc.issued_at,pc.status,pc.revoked_at,pc.revocation_reason,
      u.name as student_name,p.title as item_title,'path'::text as certificate_kind
    from path_certificates pc join users u on u.id=pc.user_id join paths p on p.id=pc.path_id
    where pc.certificate_id=${certificateId}
    limit 1
  `;
  return rows[0] as any||null;
}

export function certificateVerifyUrl(certificateId:string){
  const base=(process.env.NEXT_PUBLIC_SITE_URL||'https://marwanswedan.online').replace(/\/$/,'');
  return base+'/verify/'+encodeURIComponent(certificateId);
}
