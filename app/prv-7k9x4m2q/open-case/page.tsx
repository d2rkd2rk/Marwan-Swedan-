'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import styles from '@/app/open-case/open-case.module.css';

type Question={type:'multiple_choice'|'true_false';prompt:string;options:string[];correctAnswer:string;explanation:string};
type CaseItem={id:string;title:string;slug:string;description:string;difficulty:string;points:number;status:string;opens_at:string|null;closes_at:string|null;questions:Question[]};
const blankQuestion=():Question=>({type:'multiple_choice',prompt:'',options:['','',''],correctAnswer:'',explanation:''});
const localDate=(value:string|null)=>{if(!value)return '';const date=new Date(value);return Number.isNaN(date.getTime())?'':new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16)};

export default function OpenCaseManagement(){
 const [user,setUser]=useState<any>(null),[cases,setCases]=useState<CaseItem[]>([]),[editingId,setEditingId]=useState('');\n const [leaders,setLeaders]=useState<any[]>([]);
 const [title,setTitle]=useState(''),[slug,setSlug]=useState(''),[description,setDescription]=useState(''),[difficulty,setDifficulty]=useState('Intermediate'),[points,setPoints]=useState('100'),[status,setStatus]=useState('draft'),[opensAt,setOpensAt]=useState(''),[closesAt,setClosesAt]=useState('');
 const [questions,setQuestions]=useState<Question[]>([blankQuestion()]),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[uploading,setUploading]=useState(false),[evidenceFiles,setEvidenceFiles]=useState<FileList|null>(null);
 const load=async()=>{const [response,ranking]=await Promise.all([fetch('/api/admin/open-case',{cache:'no-store'}),fetch('/api/admin/open-case/leaderboard',{cache:'no-store'})]);const data=await response.json(),rankData=await ranking.json();if(!response.ok)throw new Error(data.error||'Could not load cases.');if(!ranking.ok)throw new Error(rankData.error||'Could not load leaderboard.');setCases(data.cases||[]);setLeaders(rankData.leaders||[])};
 useEffect(()=>{fetch('/api/auth/me',{cache:'no-store'}).then(r=>r.json()).then(data=>{setUser(data.user||null);if(data.user?.role==='admin')load().catch(e=>setMessage(e.message))}).catch(()=>setUser({role:'guest'}))},[]);
 const reset=()=>{setEditingId('');setTitle('');setSlug('');setDescription('');setDifficulty('Intermediate');setPoints('100');setStatus('draft');setOpensAt('');setClosesAt('');setQuestions([blankQuestion()])};
 const edit=(item:CaseItem)=>{
  try{
   if(!Array.isArray(item.questions)||item.questions.length===0){
    setMessage('This case did not return its saved questions. Editing was stopped to protect the existing case data. Refresh and try again.');
    return;
   }
   const restored:Question[]=item.questions.map((q:any)=>({
    type:(q.question_type==='true_false'?'true_false':'multiple_choice') as Question['type'],
    prompt:String(q.prompt||''),
    options:Array.isArray(q.options)?q.options.map((option:any)=>String(option)):['','',''],
    correctAnswer:String(q.correct_answer||''),
    explanation:String(q.explanation||'')
   }));
   setEditingId(item.id);
   setTitle(item.title||'');
   setSlug(item.slug||'');
   setDescription(item.description||'');
   setDifficulty(item.difficulty||'Intermediate');
   setPoints(String(item.points??100));
   setStatus(item.status||'draft');
   setOpensAt(localDate(item.opens_at));
   setClosesAt(localDate(item.closes_at));
   setQuestions(restored);
   setMessage('');
   window.scrollTo({top:0,behavior:'smooth'});
  }catch(error){
   console.error('Open Case edit failed:',error);
   setMessage('Could not open this case for editing. Refresh the case list and try again.');
  }
 };
 const patchQuestion=(index:number,patch:Partial<Question>)=>setQuestions(current=>current.map((q,i)=>i===index?{...q,...patch}:q));
 const save=async()=>{if(busy)return;setBusy(true);setMessage('');try{const response=await fetch('/api/admin/open-case',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:editingId||undefined,title,slug,description,difficulty,points:Number(points),status,opensAt:opensAt||null,closesAt:closesAt||null,questions})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not save case.');setMessage(editingId?'Case updated.':'Case created.');reset();await load()}catch(e:any){setMessage(e.message||'Could not save case.')}finally{setBusy(false)}};
 const uploadEvidence=async()=>{
  if(!editingId||!evidenceFiles?.length)return;
  setUploading(true);setMessage('');
  try{
   for(const file of Array.from(evidenceFiles)){
    const prepared=await fetch('/api/admin/open-case/evidence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({caseId:editingId,name:file.name,type:file.type||'application/octet-stream',size:file.size})});
    const info=await prepared.json();if(!prepared.ok)throw new Error(info.error||'Could not prepare upload.');
    const sent=await fetch(info.uploadUrl,{method:'PUT',headers:{'Content-Type':file.type||'application/octet-stream'},body:file});
    if(!sent.ok)throw new Error('Upload failed for '+file.name);
   }
   setMessage('Evidence files uploaded.');setEvidenceFiles(null);
  }catch(e:any){setMessage(e.message||'Evidence upload failed.')}finally{setUploading(false)}
 };
 const archive=async(id:string)=>{if(!confirm('Archive this case? It will disappear from the public list, but its history will remain.'))return;const response=await fetch('/api/admin/open-case',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,action:'archive'})});const data=await response.json();if(!response.ok){setMessage(data.error||'Could not archive case.');return}setMessage('Case archived.');await load();if(editingId===id)reset()};
 const deleteCase=async(id:string)=>{if(!confirm('PERMANENTLY DELETE this case, its questions, submissions, and stored evidence files? This cannot be undone.'))return;const response=await fetch('/api/admin/open-case',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,action:'delete'})});const data=await response.json();if(!response.ok){setMessage(data.error||'Could not delete case.');return}setMessage('Case permanently deleted.');await load();if(editingId===id)reset()};
 const removeLeader=async(userId:string)=>{if(!confirm('Remove this participant from the current weekly leaderboard? Their account and original submissions will remain.'))return;const response=await fetch('/api/admin/open-case/leaderboard',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId})});const data=await response.json();if(!response.ok){setMessage(data.error||'Could not remove participant.');return}setLeaders(current=>current.filter(item=>item.id!==userId));setMessage('Participant removed from this week’s leaderboard.')};
 if(user===null)return <main className="shell"><p className="muted">Checking administrator session…</p></main>;
 if(user.role!=='admin')return <main className="shell"><div className={styles.error}>Administrator access required.</div><Link href="/">Back</Link></main>;
 return <main className="shell"><nav className="nav"><Link className="brand" href="/">PROVENRA</Link><div className="navlinks"><Link href="/prv-7k9x4m2q">Admin dashboard</Link><Link href="/open-case">Public page</Link></div></nav>
  <header className={styles.hero}><div className={styles.eyebrow}>CREATOR CONSOLE / SPECIAL INVESTIGATIONS</div><h1>OPEN CASE <span>STUDIO.</span></h1><p className={styles.lead}>Create and publish investigation challenges. Drafts stay private until you publish them. Each case supports multiple-choice and true/false questions, server-side scoring, and one submission per account.</p></header>
  {message&&<div className={styles.message} role="status">{message}</div>}
  <section className={styles.casePanel} style={{marginBottom:24}}><div className={styles.sectionTitle}><div><h2>Weekly leaderboard</h2><p>Resets for everyone every Monday at 12:00 AM Cairo time. Equal points are ranked by earliest final submission.</p></div><span className={styles.pill}>{leaders.length} PARTICIPANTS</span></div>{leaders.length===0?<div className={styles.loading}>No participants in the current week.</div>:leaders.map((person,index)=><div className={styles.caseManageItem} key={person.id}><b>#{index+1} · {person.name||person.username} (@{person.username})</b><span>{person.points} points · {person.cases_solved} cases · {new Date(person.last_submitted_at).toLocaleString()}</span><div className={styles.actions}><button className={styles.smallButton} onClick={()=>removeLeader(person.id)}>Remove from leaderboard</button></div></div>)}</section>
  <div className={styles.adminLayout}><section className={styles.casePanel}>
   <div className={styles.sectionTitle}><div><h2>{editingId?'Edit investigation':'Create investigation'}</h2><p>Build the case now, then publish it when its evidence and content are ready.</p></div></div>
   <div className={styles.formGrid}><div className={styles.field}><label>Case title</label><input value={title} onChange={e=>{setTitle(e.target.value);if(!editingId)setSlug(e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''))}} placeholder="CASE 001 — The Digital Mystery"/></div><div className={styles.field}><label>URL slug</label><input value={slug} onChange={e=>setSlug(e.target.value)} placeholder="case-001-digital-mystery"/></div></div>
   <div className={styles.field}><label>Case briefing / description</label><textarea value={description} onChange={e=>setDescription(e.target.value)} placeholder="Give investigators a short briefing without revealing the solution."/></div>
   <div className={styles.formGrid}><div className={styles.field}><label>Difficulty</label><select value={difficulty} onChange={e=>setDifficulty(e.target.value)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></div><div className={styles.field}><label>Total points</label><input type="number" min="10" max="10000" value={points} onChange={e=>setPoints(e.target.value)}/></div><div className={styles.field}><label>Publication</label><select value={status} onChange={e=>setStatus(e.target.value)}><option value="draft">Draft — private</option><option value="published">Published — public</option></select></div><div className={styles.field}><label>Opens at (optional)</label><input type="datetime-local" value={opensAt} onChange={e=>setOpensAt(e.target.value)}/></div><div className={styles.field}><label>Closes at (optional)</label><input type="datetime-local" value={closesAt} onChange={e=>setClosesAt(e.target.value)}/></div></div>
   {editingId&&<div className={styles.questionEditor}><div className={styles.sectionTitle}><div><h2>Case evidence files</h2><p>Upload original files, or select an entire folder. Files are stored without conversion.</p></div></div><div className={styles.field}><label>Select multiple files</label><input type="file" multiple onChange={e=>setEvidenceFiles(e.target.files)}/></div><div className={styles.field}><label>Or select a folder</label><input type="file" multiple onChange={e=>setEvidenceFiles(e.target.files)} {...{webkitdirectory:'',directory:''} as any}/></div><p className="small muted">{evidenceFiles?.length||0} file(s) selected · 500 MB maximum per file</p><button className={styles.button} type="button" disabled={uploading||!evidenceFiles?.length} onClick={uploadEvidence}>{uploading?'UPLOADING…':'UPLOAD EVIDENCE FILES'}</button></div>}
   <div className={styles.sectionTitle}><div><h2>Questions</h2><p>All questions have equal weight. Correct answers remain private on the server.</p></div><span className={styles.pill}>{questions.length} ITEMS</span></div>
   {questions.map((q,index)=><div className={styles.questionEditor} key={index}><div className={styles.questionEditorHead}><b>Question {index+1}</b><button type="button" className={styles.smallButton} disabled={questions.length===1} onClick={()=>setQuestions(current=>current.filter((_,i)=>i!==index))}>Remove</button></div>
    <div className={styles.field}><label>Question type</label><select value={q.type} onChange={e=>patchQuestion(index,e.target.value==='true_false'?{type:'true_false',options:['True','False'],correctAnswer:''}:{type:'multiple_choice',options:['','',''],correctAnswer:''})}><option value="multiple_choice">Multiple choice</option><option value="true_false">True / False</option></select></div>
    <div className={styles.field}><label>Question text</label><textarea value={q.prompt} onChange={e=>patchQuestion(index,{prompt:e.target.value})} placeholder="Write the investigation question…"/></div>
    <div className={styles.field}><label>Answer options — select the correct answer</label>{q.options.map((option,optionIndex)=><div className={styles.optionEditor} key={optionIndex}><input value={option} disabled={q.type==='true_false'} onChange={e=>{const next=[...q.options];next[optionIndex]=e.target.value;patchQuestion(index,{options:next,correctAnswer:q.correctAnswer===option?e.target.value:q.correctAnswer})}} placeholder={'Option '+(optionIndex+1)}/><label style={{display:'flex',alignItems:'center',gap:5,fontSize:10}}><input type="radio" name={'correct-'+index} checked={q.correctAnswer===option&&Boolean(option)} onChange={()=>patchQuestion(index,{correctAnswer:option})}/> Correct</label></div>)}
    {q.type==='multiple_choice'&&<button type="button" className={styles.smallButton} disabled={q.options.length>=6} onClick={()=>patchQuestion(index,{options:[...q.options,'']})}>+ Add option</button>}</div>
    <div className={styles.field}><label>Explanation shown after submission (optional)</label><textarea value={q.explanation} onChange={e=>patchQuestion(index,{explanation:e.target.value})} placeholder="Explain why the answer is correct."/></div>
   </div>)}
   <div className={styles.actions}><button className={styles.button} type="button" onClick={()=>setQuestions(current=>[...current,blankQuestion()])} disabled={questions.length>=30}>+ ADD QUESTION</button><button className={styles.button} type="button" onClick={save} disabled={busy}>{busy?'SAVING…':editingId?'SAVE CHANGES':'CREATE CASE'}</button>{editingId&&<button className={styles.button+' '+styles.buttonGhost} type="button" onClick={reset}>CANCEL</button>}</div>
  </section>
  <aside className={styles.casePanel}><div className={styles.sectionTitle}><div><h2>All investigations</h2><p>Drafts, published cases, and archived cases.</p></div><span className={styles.pill}>{cases.length}</span></div>{cases.length===0?<div className={styles.loading}>No cases created yet.</div>:cases.map(item=><div className={styles.caseManageItem} key={item.id}><b>{item.title}</b><span>{item.status.toUpperCase()} · {item.difficulty} · {item.points} points · {(item.questions||[]).length} questions</span><div className={styles.actions}><button className={styles.smallButton} onClick={()=>edit(item)}>Edit</button>{item.status!=='archived'&&<button className={styles.smallButton} onClick={()=>archive(item.id)}>Archive</button>}<button className={styles.smallButton} onClick={()=>deleteCase(item.id)}>Delete permanently</button>{item.status==='published'&&<Link className={styles.smallButton} href={'/open-case/'+item.slug}>Preview ↗</Link>}</div></div>)}</aside></div>
 </main>;
}
