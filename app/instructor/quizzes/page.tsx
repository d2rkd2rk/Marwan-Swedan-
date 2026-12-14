'use client';

import {useEffect,useState} from 'react';
import Link from 'next/link';

type Question={type:'multiple_choice'|'true_false';prompt:string;options:string[];correctAnswer:string};
type Quiz={id:string;title:string;total_grade:number;passing_percentage:number;published:boolean;after_lesson_id:string;lesson_title:string;questions:Question[]};
type Course={id:string;title:string};
const blankQuestion=():Question=>({type:'multiple_choice',prompt:'',options:['','','',''],correctAnswer:''});

export default function InstructorQuizManagement(){
 const [courses,setCourses]=useState<Course[]>([]);
 const [courseId,setCourseId]=useState('');
 const [lessons,setLessons]=useState<any[]>([]);
 const [quizzes,setQuizzes]=useState<Quiz[]>([]);
 const [editingId,setEditingId]=useState('');
 const [title,setTitle]=useState('');
 const [afterLessonId,setAfterLessonId]=useState('');
 const [totalGrade,setTotalGrade]=useState('10');
 const [passingPercentage,setPassingPercentage]=useState('70');
 const [published,setPublished]=useState(true);
 const [questions,setQuestions]=useState<Question[]>([blankQuestion()]);
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [allowed,setAllowed]=useState(false);

 const load=async(id:string)=>{
  if(!id){setLessons([]);setQuizzes([]);return}
  const [lessonResponse,quizResponse]=await Promise.all([
   fetch('/api/admin/lessons?courseId='+encodeURIComponent(id),{cache:'no-store'}),
   fetch('/api/admin/quizzes?courseId='+encodeURIComponent(id),{cache:'no-store'})
  ]);
  const [lessonData,quizData]=await Promise.all([lessonResponse.json(),quizResponse.json()]);
  if(!lessonResponse.ok||!quizResponse.ok)throw new Error(quizData.error||lessonData.error||'Could not load course data.');
  setLessons(lessonData.lessons||[]);setQuizzes(quizData.quizzes||[]);
 };
 useEffect(()=>{
  (async()=>{
   try{
    const me=await fetch('/api/auth/me',{cache:'no-store'}).then(r=>r.json());
    if(me.user?.role!=='instructor')return;
    const response=await fetch('/api/instructor/uploads',{cache:'no-store'});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||'Could not load assigned courses.');
    setCourses(data.courses||[]);
    setCourseId(data.courses?.[0]?.id||'');
    setAllowed(true);
   }catch(e:any){setMessage(e.message||'Could not load quiz management.')}
   finally{setLoading(false)}
  })();
 },[]);
 useEffect(()=>{if(courseId)load(courseId).catch(e=>setMessage(e.message));},[courseId]);
 const reset=()=>{setEditingId('');setTitle('');setAfterLessonId('');setTotalGrade('10');setPassingPercentage('70');setPublished(true);setQuestions([blankQuestion()])};
 const edit=(quiz:Quiz)=>{setEditingId(quiz.id);setTitle(quiz.title);setAfterLessonId(quiz.after_lesson_id);setTotalGrade(String(quiz.total_grade));setPassingPercentage(String(quiz.passing_percentage));setPublished(quiz.published);setQuestions(quiz.questions.map(q=>({type:q.type,prompt:q.prompt,options:q.type==='true_false'?['True','False']:[...q.options],correctAnswer:q.correctAnswer||''})));window.scrollTo({top:0,behavior:'smooth'})};
 const updateQuestion=(index:number,patch:Partial<Question>)=>setQuestions(current=>current.map((q,i)=>i===index?{...q,...patch}:q));
 const save=async()=>{
  if(busy)return;setBusy(true);setMessage('');
  try{
   const response=await fetch('/api/admin/quizzes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:editingId||undefined,courseId,afterLessonId,title,totalGrade:Number(totalGrade),passingPercentage:Number(passingPercentage),published,questions})});
   const result=await response.json();if(!response.ok)throw new Error(result.error||'Could not save quiz.');
   setMessage(editingId?'Quiz updated successfully.':'Quiz created successfully.');reset();await load(courseId);
  }catch(e:any){setMessage(e.message||'Could not save quiz.')}finally{setBusy(false)}
 };
 const remove=async(id:string)=>{
  if(!confirm('Delete this quiz and its questions?'))return;
  const response=await fetch('/api/admin/quizzes',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok){setMessage(result.error||'Could not delete quiz.');return}
  setMessage('Quiz deleted.');if(editingId===id)reset();await load(courseId);
 };
 if(loading)return <main className="quizManagement"><div className="shell"><p className="muted">Checking instructor access…</p></div></main>;
 if(!allowed)return <main className="quizManagement"><div className="shell"><div className="error">This page is available only to approved instructors.</div><Link className="btn" href="/">Back</Link></div></main>;
 return <main className="quizManagement"><div className="shell">
  <nav className="nav"><Link className="brand" href="/">PROVENRA</Link><div className="navlinks"><Link href="/instructor">Instructor dashboard</Link><Link href="/instructor/upload">Upload videos</Link><Link href="/courses">Academy</Link></div></nav>
  <section className="dash">
   <div className="eyebrow">Instructor Console</div><h1>Quiz Management</h1>
   <p className="muted">Create and manage quizzes only for courses assigned to your instructor account. Quizzes never block later lessons.</p>
   {message&&<div className="success" role="status">{message}</div>}
   <div className="card">
    <div className="field"><label>Assigned course</label><select value={courseId} onChange={e=>{setCourseId(e.target.value);reset()}}><option value="">Choose a course</option>{courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></div>
    {!courseId?<p className="muted">No courses are currently assigned to your instructor account.</p>:<>
     <div className="field"><label>{editingId?'Edit quiz':'Quiz title'}</label><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. SOC Fundamentals Quiz"/></div>
     <div className="grid">
      <div className="field"><label>Show after lesson</label><select value={afterLessonId} onChange={e=>setAfterLessonId(e.target.value)}><option value="">Choose a published lesson</option>{lessons.filter(l=>l.published).map(l=><option key={l.id} value={l.id}>{l.position}. {l.title}</option>)}</select></div>
      <div className="field"><label>Total exam grade</label><input type="number" min="0.01" step="0.01" value={totalGrade} onChange={e=>setTotalGrade(e.target.value)}/></div>
      <div className="field"><label>Passing percentage (%)</label><input type="number" min="0" max="100" step="1" value={passingPercentage} onChange={e=>setPassingPercentage(e.target.value)}/></div>
      <div className="field"><label>Publishing</label><select value={published?'published':'draft'} onChange={e=>setPublished(e.target.value==='published')}><option value="published">Published</option><option value="draft">Draft</option></select></div>
     </div>
     <div className="cardHead"><div><h2>Questions</h2><p className="small muted">All questions have equal weight. The total grade is divided automatically.</p></div><span className="statusPill">{questions.length} questions</span></div>
     {questions.map((q,index)=><div className="card" key={index} style={{marginTop:14,border:'1px solid var(--line)'}}>
      <div className="cardHead"><h3>Question {index+1}</h3><button className="btn" type="button" onClick={()=>setQuestions(current=>current.filter((_,i)=>i!==index))} disabled={questions.length===1}>Remove</button></div>
      <div className="field"><label>Question type</label><select value={q.type} onChange={e=>updateQuestion(index,e.target.value==='true_false'?{type:'true_false',options:['True','False'],correctAnswer:''}:{type:'multiple_choice',options:['','','',''],correctAnswer:''})}><option value="multiple_choice">Multiple choice</option><option value="true_false">True / False</option></select></div>
      <div className="field"><label>Question text</label><textarea className="quizQuestionText" value={q.prompt} onChange={e=>updateQuestion(index,{prompt:e.target.value})} placeholder="Write the question…"/></div>
      {q.type==='multiple_choice'?<div className="field"><label>Options — select the correct answer</label>{q.options.map((option,optionIndex)=><div key={optionIndex} className="quizOptionRow"><input aria-label={`Option ${optionIndex+1}`} value={option} onChange={e=>{const options=[...q.options];options[optionIndex]=e.target.value;updateQuestion(index,{options,correctAnswer:q.correctAnswer===option?e.target.value:q.correctAnswer})}} placeholder={`Option ${optionIndex+1}`} className="quizOptionInput"/><input type="radio" name={`correct-${index}`} checked={q.correctAnswer===option&&Boolean(option)} onChange={()=>updateQuestion(index,{correctAnswer:option})} aria-label={`Mark option ${optionIndex+1} correct`}/>{q.options.length>2&&<button type="button" className="btn" onClick={()=>{const options=q.options.filter((_,i)=>i!==optionIndex);updateQuestion(index,{options,correctAnswer:q.correctAnswer===option?'':q.correctAnswer})}}>×</button>}</div>)}<button type="button" className="btn" onClick={()=>updateQuestion(index,{options:[...q.options,'']})} disabled={q.options.length>=6}>+ Add option</button></div>:<div className="field"><label>Correct answer</label><select value={q.correctAnswer} onChange={e=>updateQuestion(index,{correctAnswer:e.target.value})}><option value="">Choose correct answer</option><option value="True">True</option><option value="False">False</option></select></div>}
     </div>)}
     <div className="actions" style={{marginTop:16}}><button type="button" className="btn" onClick={()=>setQuestions(current=>[...current,blankQuestion()])}>+ Add question</button><button type="button" className="btn primary" disabled={busy||!title.trim()||!afterLessonId||questions.length===0} onClick={save}>{busy?'Saving…':editingId?'Save changes':'Create quiz'}</button>{editingId&&<button type="button" className="btn" onClick={reset}>Cancel edit</button>}</div>
    </>}
   </div>
   <div className="card"><div className="cardHead"><h2>Existing quizzes</h2><span className="statusPill">{quizzes.length}</span></div>
    {!courseId?<p className="muted">Choose an assigned course to manage its quizzes.</p>:quizzes.length===0?<p className="muted">No quizzes for this course yet.</p>:quizzes.map(quiz=><div key={quiz.id} style={{padding:'14px 0',borderBottom:'1px solid var(--line)'}}><div className="cardHead"><div><b>{quiz.title}</b><p className="small muted">After: {quiz.lesson_title} · {quiz.questions.length} questions · Total: {Number(quiz.total_grade)} · Pass: {quiz.passing_percentage}% · {quiz.published?'Published':'Draft'}</p></div><div className="actions"><button className="btn" onClick={()=>edit(quiz)}>Edit</button><button className="btn" onClick={()=>remove(quiz.id)}>Delete</button></div></div></div>)}
   </div>
  </section>
 </div></main>;
}
