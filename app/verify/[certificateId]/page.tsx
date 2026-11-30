export const dynamic='force-dynamic';
import Link from 'next/link';
import SiteNav from '@/app/components/SiteNav';
import {findCertificate} from '@/lib/certificateVerification';

export default async function VerifyCertificatePage({params}:{params:Promise<{certificateId:string}>}){
  const {certificateId}=await params;
  let cert:any=null;
  let failed=false;
  try{cert=await findCertificate(certificateId)}catch{failed=true}
  const valid=Boolean(cert&&cert.status!=='revoked');
  return <main><div className="shell"><SiteNav/><section className="section" style={{maxWidth:820,margin:'0 auto'}}>
    <div className="eyebrow">PROVENRA · CERTIFICATE VERIFICATION</div>
    <h1 style={{fontFamily:'Space Grotesk',fontSize:'clamp(38px,6vw,64px)',letterSpacing:'-.05em',margin:'14px 0 24px'}}>Certificate status.</h1>
    {failed?<div className="form"><h2>Verification temporarily unavailable</h2><p className="muted">Please try again in a moment.</p></div>:!cert?<div className="form"><div className="tag">NOT FOUND</div><h2>Certificate not found</h2><p className="muted">This certificate ID does not match an issued PROVENRA certificate.</p></div>:<div className="form" style={{padding:28}}>
      <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:22}}>
        <span aria-hidden="true" style={{width:48,height:48,borderRadius:99,display:'grid',placeItems:'center',fontSize:25,background:valid?'rgba(32,150,93,.14)':'rgba(210,65,65,.14)',color:valid?'#42c98b':'#ed7777'}}>{valid?'✓':'!'}</span>
        <div><div className="eyebrow">VERIFICATION RESULT</div><h2 style={{margin:'4px 0',color:valid?'#42c98b':'#ed7777'}}>{valid?'Valid certificate':'Certificate revoked'}</h2></div>
      </div>
      <div style={{display:'grid',gap:16}}>
        <div><div className="eyebrow">CERTIFICATE HOLDER</div><strong style={{fontSize:22}}>{cert.student_name}</strong></div>
        <div><div className="eyebrow">{cert.certificate_kind==='path'?'LEARNING PATH':'COURSE'}</div><strong style={{fontSize:19}}>{cert.item_title}</strong></div>
        <div><div className="eyebrow">CERTIFICATE ID</div><strong style={{overflowWrap:'anywhere'}}>{cert.certificate_id}</strong></div>
        <div><div className="eyebrow">ISSUE DATE</div><strong>{new Date(cert.issued_at).toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'})}</strong></div>
        {!valid&&<div><div className="eyebrow">REVOCATION REASON</div><strong>{cert.revocation_reason||'This certificate has been revoked by PROVENRA.'}</strong>{cert.revoked_at&&<p className="muted small">Revoked {new Date(cert.revoked_at).toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'})}</p>}</div>}
      </div>
      <div style={{borderTop:'1px solid rgba(255,255,255,.12)',marginTop:24,paddingTop:18}}><p className="muted small">This page is the official public verification record for a PROVENRA certificate.</p><Link className="btn" href="/">Visit PROVENRA</Link></div>
    </div>}
  </section></div></main>;
}
