'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';

type Instructor={id:string;name:string;email:string;username:string;whatsapp?:string};
type Course={id:string;title:string;slug:string;student_count:number};
export default function InstructorDashboard(){
 const [user,setUser]=useState<Instructor|null>(null);
 const [courses,setCourses]=useState<Course[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 useEffect(()=>{
  (async()=>{
   try{
    const [meResponse,coursesResponse]=await Promise.all([
     fetch('/api/auth/me',{cache:'no-store'}),
     fetch('/api/instructor/uploads',{cache:'no-store'})
    ]);
    const me=await meResponse.json();const data=await coursesResponse.json();
    if(!meResponse.ok||!me.user)throw new Error('Please sign in with your instructor account.');
    if(me.user.role!=='instructor')throw new Error('This dashboard is available only to approved instructors.');
    if(!coursesResponse.ok)throw new Error(data.error||'Could not load assigned courses.');
    setUser(me.user);setCourses(data.courses||[]);
   }catch(e:any){setError(e.message||'Could not load the instructor dashboard.')}
   finally{setLoading(false)}
  })();
 },[]);
 const totalStudents=courses.reduce((sum,c)=>sum+Number(c.student_count||0),0);
 if(loading)return <main className="formwrap"><div className="form"><p className="muted">Loading instructor dashboard…</p></div></main>;
 if(error)return <main className="formwrap"><div className="form"><Link className="brand" href="/">PROVENRA</Link><h1>Dashboard unavailable</h1><p className="muted">{error}</p><Link className="btn" href="/login">Sign in</Link></div></main>;
 return <main className="quizManagement"><div className="shell">
  <nav className="nav"><Link className="brand" href="/">PROVENRA</Link><div className="navlinks"><Link href="/courses">Academy</Link><Link href="/profile">My profile</Link></div></nav>
  <section className="dash">
   <div className="eyebrow">PROVENRA · Instructor Workspace</div>
   <h1>Welcome, {user?.name||'Instructor'}.</h1>
   <p className="muted">Your teaching workspace, courses and student overview — all in one place.</p>
   <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',marginTop:24}}>
    <div className="card"><div className="eyebrow">Assigned courses</div><div style={{fontSize:34,fontWeight:800,marginTop:8}}>{courses.length}</div></div>
    <div className="card"><div className="eyebrow">Students across courses</div><div style={{fontSize:34,fontWeight:800,marginTop:8}}>{totalStudents}</div><p className="small muted">Counts are shown per course below.</p></div>
   </div>
   <div className="card" style={{marginTop:22}}>
    <div className="cardHead"><div><div className="eyebrow">Quick access</div><h2>Your workspace</h2></div></div>
    <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))'}}>
     <Link href="/instructor/upload" className="card" style={{textDecoration:'none',border:'1px solid var(--line)'}}><div style={{fontSize:28}}>↑</div><h3>Upload a video</h3><p className="small muted">Submit a new lesson video for administrator review.</p><span className="btn primary">Open uploads</span></Link>
     <Link href="/instructor/quizzes" className="card" style={{textDecoration:'none',border:'1px solid var(--line)'}}><div style={{fontSize:28}}>▤</div><h3>Manage exams</h3><p className="small muted">Create, edit and manage quizzes for your assigned courses.</p><span className="btn primary">Open exams</span></Link>
    </div>
   </div>
   <div className="card" style={{marginTop:22}}>
    <div className="cardHead"><div><div className="eyebrow">Teaching assignments</div><h2>My assigned courses</h2></div><span className="statusPill">{courses.length} courses</span></div>
    {courses.length===0?<p className="muted">No courses have been assigned to your instructor account yet.</p>:<div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))'}}>{courses.map(course=><div className="card" key={course.id} style={{border:'1px solid var(--line)'}}><div className="eyebrow">Assigned course</div><h3 style={{marginTop:8}}>{course.title}</h3><div style={{display:'flex',alignItems:'baseline',gap:8,marginTop:16}}><strong style={{fontSize:30}}>{Number(course.student_count||0)}</strong><span className="small muted">active enrolled students</span></div><div className="actions" style={{marginTop:16}}><Link className="btn" href="/instructor/upload">Upload video</Link><Link className="btn" href="/instructor/quizzes">Manage exams</Link></div></div>)}</div>}
   </div>
   <div className="card" style={{marginTop:22}}>
    <div className="eyebrow">Account information</div><h2>My instructor details</h2>
    <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',marginTop:12}}>
     <div><span className="small muted">Full name</span><p><strong>{user?.name||'—'}</strong></p></div>
     <div><span className="small muted">Email address</span><p><strong>{user?.email||'—'}</strong></p></div>
     <div><span className="small muted">Username</span><p><strong>{user?.username||'—'}</strong></p></div>
     <div><span className="small muted">WhatsApp</span><p><strong>{user?.whatsapp||'—'}</strong></p></div>
    </div>
    <Link className="btn" href="/profile">Open account profile</Link>
   </div>
  </section>
 </div></main>;
}
