'use client';
import {useCallback,useEffect,useMemo,useState} from 'react';
import Link from 'next/link';

type Student={id:string;name:string;username:string;email:string;whatsapp:string;completed_lessons_48h:number;active_courses:number;course_titles:string[];last_activity_at:string;total_completed_lessons:number};
const dateTime=(value:string)=>{if(!value)return '—';const date=new Date(value);return Number.isNaN(date.getTime())?'—':date.toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Cairo'})};
const whatsappUrl=(value:string)=>{let phone=String(value||'').replace(/\D/g,'');if(phone.startsWith('01')&&phone.length===11)phone='20'+phone.slice(1);else if(phone.startsWith('0'))phone='20'+phone.slice(1);return phone?'https://wa.me/'+phone:''};
export default function ActiveStudentsPage(){
 const [students,setStudents]=useState<Student[]>([]);
 const [summary,setSummary]=useState({active_students:0,lessons_completed:0,courses_with_activity:0});
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[query,setQuery]=useState('');
 const load=useCallback(async()=>{setLoading(true);setError('');try{const response=await fetch('/api/admin/active-students',{cache:'no-store'});const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not load active students.');setStudents(data.students||[]);setSummary(data.summary||{active_students:0,lessons_completed:0,courses_with_activity:0})}catch(e:any){setError(e.message||'Could not load active students.')}finally{setLoading(false)}},[]);
 useEffect(()=>{load()},[load]);
 const filtered=useMemo(()=>{const q=query.trim().toLowerCase();if(!q)return students;return students.filter(s=>[s.name,s.username,s.email,s.whatsapp,...(s.course_titles||[])].join(' ').toLowerCase().includes(q))},[students,query]);
 return <main><div className="shell">
  <nav className="nav"><Link className="brand" href="/">PROVENRA</Link><div className="navlinks"><Link href="/courses">Academy</Link><Link href="/prv-7k9x4m2q">Admin dashboard</Link></div><Link className="btn" href="/prv-7k9x4m2q">Back to dashboard</Link></nav>
  <section className="dash">
   <div className="eyebrow">Creator Console · Sales Intelligence</div>
   <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:16,flexWrap:'wrap',marginBottom:24}}>
    <div><h1 style={{fontFamily:'Space Grotesk',fontSize:'clamp(38px,6vw,64px)',letterSpacing:'-.05em',margin:'12px 0'}}>Active students.</h1><p className="muted">Students who marked at least one lesson as completed during the last 48 hours.</p></div>
    <button className="btn primary" onClick={load} disabled={loading}>{loading?'Refreshing…':'Refresh activity ↻'}</button>
   </div>
   {error&&<div className="error" role="alert">{error}</div>}
   <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:12,marginBottom:22}}>
    {[['Active accounts',summary.active_students],['Lessons completed',summary.lessons_completed],['Courses with activity',summary.courses_with_activity]].map(([label,value])=><div className="card" key={String(label)} style={{padding:20}}><div className="eyebrow">{label}</div><div style={{fontFamily:'Space Grotesk',fontSize:36,fontWeight:700,marginTop:8}}>{value}</div><div className="small muted">Last 48 hours</div></div>)}
   </div>
   <div className="card">
    <div className="cardHead"><div><div className="eyebrow">Engagement ranking</div><h3>Most active first</h3></div><span className="statusPill">{filtered.length} students</span></div>
    <div className="actions adminSearchRow" style={{marginBottom:12}}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name, username, phone or course" style={{flex:1,minWidth:220}}/><span className="small muted">Ranked by completed lessons in 48 hours</span></div>
    {loading?<p className="muted">Loading activity…</p>:filtered.length===0?<div className="emptyAcademy"><div><h3>{query?'No matching students.':'No completed lessons in the last 48 hours.'}</h3><p className="muted">Students appear here after they mark a lesson as completed.</p></div></div>:<div style={{display:'grid',gap:10}}>
     {filtered.map((student,index)=>{const wa=whatsappUrl(student.whatsapp);return <article key={student.id} style={{border:'1px solid var(--line)',borderRadius:14,padding:16,display:'flex',flexWrap:'wrap',gap:12,alignItems:'center'}}>
      <div style={{width:38,height:38,borderRadius:11,display:'grid',placeItems:'center',background:'var(--surface-2,rgba(255,255,255,.06))',fontWeight:700}}>{index+1}</div>
      <div style={{minWidth:0,flex:'1 1 220px'}}>
       <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}><b>{student.name||'Unnamed student'}</b><span className="statusPill">{student.completed_lessons_48h} completed / 48h</span></div>
       <div className="small muted" style={{marginTop:4}}>@{student.username} · {student.email||'No email'} · {student.whatsapp||'No phone'}</div>
       <div className="small" style={{marginTop:7}}>{(student.course_titles||[]).join(' · ')||'Course not available'}</div>
       <div className="small muted" style={{marginTop:4}}>Last completion: {dateTime(student.last_activity_at)} · {student.total_completed_lessons} total completed</div>
      </div>
      {wa?<a className="btn primary" href={wa} target="_blank" rel="noopener noreferrer" style={{marginLeft:'auto'}}>WhatsApp ↗</a>:<span className="small muted">No WhatsApp</span>}
     </article>})}
    </div>}
   </div>
   <p className="small muted" style={{marginTop:14}}>Activity means a lesson was marked completed. It does not claim the video was watched in full. Completion timestamps are recorded from now onward; older completed lessons are initialized from their existing progress timestamp.</p>
  </section>
 </div></main>;
}
