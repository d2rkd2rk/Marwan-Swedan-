'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import SiteNav from '@/app/components/SiteNav';

export default function CertificateManagementPage(){
 const [certificates,setCertificates]=useState<any[]>([]);
 const [query,setQuery]=useState('');
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const load=useCallback(async(q=query)=>{setBusy(true);try{const r=await fetch('/api/admin/certificates?q='+encodeURIComponent(q),{cache:'no-store'});const j=await r.json();if(!r.ok)throw new Error(j.error||'Could not load certificates.');setCertificates(j.certificates||[]);setMessage('')}catch(e:any){setMessage(e.message||'Could not load certificates.')}finally{setBusy(false)}},[query]);
 useEffect(()=>{load('')},[load]);
 const revoke=async(cert:any)=>{const reason=window.prompt('Why are you revoking certificate '+cert.certificate_id+'?');if(reason===null)return;if(reason.trim().length<5){setMessage('Please enter a reason of at least 5 characters.');return}if(!window.confirm('Revoke this certificate? Its public verification page will immediately show REVOKED.'))return;setBusy(true);try{const r=await fetch('/api/admin/certificates',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({certificateId:cert.certificate_id,reason})});const j=await r.json();if(!r.ok)throw new Error(j.error||'Could not revoke certificate.');setMessage('Certificate revoked.');await load()}catch(e:any){setMessage(e.message||'Could not revoke certificate.')}finally{setBusy(false)}};
 return <main><div className="shell"><SiteNav/><section className="section">
  <div className="eyebrow">ADMINISTRATION</div><h1 style={{fontFamily:'Space Grotesk',fontSize:'clamp(38px,6vw,64px)',letterSpacing:'-.05em',margin:'12px 0'}}>Certificate verification</h1>
  <p className="muted" style={{maxWidth:720,lineHeight:1.8}}>Search issued course and path certificates, copy their public verification links, and revoke a certificate when necessary. Existing certificate IDs remain unchanged.</p>
  <div className="actions" style={{margin:'22px 0'}}><Link className="btn" href="/prv-7k9x4m2q">Admin dashboard</Link></div>
  <div className="form" style={{marginBottom:22}}><label htmlFor="certificateSearch">Search by certificate ID, student, course or path</label><div className="actions"><input id="certificateSearch" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search certificates…" style={{flex:'1 1 260px'}}/><button className="btn primary" disabled={busy} onClick={()=>load()}>{busy?'Loading…':'Search'}</button></div></div>
  {message&&<p className="muted" role="status">{message}</p>}
  <div style={{display:'grid',gap:12}}>{certificates.map(cert=><article className="card" key={cert.certificate_id} style={{display:'grid',gap:10}}>
   <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap',alignItems:'center'}}><span className="tag">{cert.certificate_kind==='path'?'Path certificate':'Course certificate'}</span><strong style={{color:cert.status==='revoked'?'#ed7777':'#42c98b'}}>{cert.status==='revoked'?'REVOKED':'VALID'}</strong></div>
   <h3 style={{margin:0}}>{cert.item_title}</h3><p className="muted" style={{margin:0}}>{cert.student_name} · {new Date(cert.issued_at).toLocaleDateString()}</p>
   <code style={{overflowWrap:'anywhere'}}>{cert.certificate_id}</code>
   <div className="actions"><Link className="btn" href={'/verify/'+encodeURIComponent(cert.certificate_id)} target="_blank">Open verification</Link><button className="btn" onClick={()=>navigator.clipboard.writeText(location.origin+'/verify/'+encodeURIComponent(cert.certificate_id))}>Copy verification link</button>{cert.status!=='revoked'&&<button className="btn" disabled={busy} onClick={()=>revoke(cert)}>Revoke certificate</button>}</div>
   {cert.status==='revoked'&&<p className="muted small">Reason: {cert.revocation_reason||'Not specified'}</p>}
  </article>)}</div>
  {!busy&&certificates.length===0&&<div className="emptyAcademy"><h3>No certificates found.</h3></div>}
 </section></div></main>;
}
