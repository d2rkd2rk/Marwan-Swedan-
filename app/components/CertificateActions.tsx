'use client';

export default function CertificateActions({shareUrl,verifyUrl}:{shareUrl:string;verifyUrl?:string}){
  const linkedIn=`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;
  return <div className="certificateActions">
    {verifyUrl&&<a className="btn" href={verifyUrl}>Verify certificate ↗</a>}
    <a className="btn primary" href={linkedIn} target="_blank" rel="noreferrer">Share on LinkedIn ↗</a>
    <button className="btn" onClick={()=>window.print()}>Download PDF</button>
  </div>;
}
