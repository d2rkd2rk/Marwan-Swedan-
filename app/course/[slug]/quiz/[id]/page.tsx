'use client';

import {useEffect,useState} from 'react';
import Link from 'next/link';
import SiteNav from '@/app/components/SiteNav';

export default function CourseQuizPage({params}:{params:Promise<{slug:string;id:string}>}){
  const [slug,setSlug]=useState('');
  const [quizId,setQuizId]=useState('');
  const [courseTitle,setCourseTitle]=useState('');
  const [quiz,setQuiz]=useState<any>(null);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState('');
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const [result,setResult]=useState<any>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');

  useEffect(()=>{
    params.then(({slug:courseSlug,id})=>{
      setSlug(courseSlug);setQuizId(id);
      fetch(`/api/courses/${courseSlug}`,{cache:'no-store'})
        .then(async response=>{
          const data=await response.json();
          if(!response.ok||data.error)throw new Error(data.error||'Could not load this course.');
          if(!data.enrolled)throw new Error('You need course access to open this quiz.');
          setCourseTitle(data.course?.title||'Course');
          const selected=(data.quizzes||[]).find((item:any)=>String(item.id)===String(id));
          if(!selected)throw new Error('This quiz is unavailable or has not been published.');
          setQuiz(selected);
        })
        .catch(e=>setLoadError(e.message||'Could not load this quiz.'))
        .finally(()=>setLoading(false));
    });
  },[params]);

  const submit=async()=>{
    if(!quiz||busy||result)return;
    if((quiz.questions||[]).some((question:any)=>!answers[question.id])){
      setError('Please answer every question before submitting.');
      return;
    }
    setBusy(true);setError('');
    try{
      const response=await fetch(`/api/quizzes/${quiz.id}/submit`,{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({answers})
      });
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||'Could not submit quiz.');
      setResult(data);
    }catch(e:any){setError(e.message||'Could not submit quiz.');}
    finally{setBusy(false);}
  };

  return <main><div className="shell"><SiteNav/>
    <section className="section" style={{maxWidth:900,margin:'0 auto'}}>
      <div className="actions" style={{marginBottom:22}}>
        <Link className="btn" href={slug?`/course/${slug}`:'/courses'}>← Back to course</Link>
      </div>
      {loading?<p className="muted">Loading quiz…</p>:loadError?<div className="card"><h2>Quiz unavailable</h2><p className="muted">{loadError}</p><Link className="btn primary" href={slug?`/course/${slug}`:'/courses'}>Return to course</Link></div>:quiz&&<>
        <div className="eyebrow">{courseTitle} · Course quiz</div>
        <h1 style={{margin:'8px 0 10px'}}>{quiz.title}</h1>
        <p className="muted">{quiz.questions.length} questions · Total grade: {Number(quiz.total_grade)} · Pass mark: {quiz.passing_percentage}%</p>
        {result?<div className="card" style={{marginTop:24,padding:24}}>
          <div className="eyebrow">Quiz result</div>
          <h2 style={{fontSize:34,margin:'8px 0'}}>{Number(result.score).toFixed(2)} / {Number(result.totalGrade).toFixed(2)}</h2>
          <p className="muted">{result.correctCount} correct out of {result.totalQuestions} · {Number(result.percentage).toFixed(1)}%</p>
          <span className="tag" style={{borderColor:result.passed?'#3b9b70':'#b77936',color:result.passed?'#6ee7b7':'#fbbf24'}}>{result.passed?'Passed':'Not passed'}</span>
          <div style={{marginTop:20}}><Link className="btn primary" href={`/course/${slug}`}>Back to course</Link></div>
        </div>:<>
          <div style={{display:'grid',gap:16,marginTop:24}}>
            {quiz.questions.map((question:any,index:number)=><section className="card" key={question.id} style={{padding:20}}>
              <h3 style={{margin:'0 0 16px',lineHeight:1.6}}>{index+1}. {question.prompt}</h3>
              <div style={{display:'grid',gap:12}}>
                {(question.options||[]).map((option:string,optionIndex:number)=><label key={optionIndex} style={{display:'flex',alignItems:'center',gap:12,cursor:'pointer',padding:'10px 12px',border:'1px solid var(--line)',borderRadius:10,background:answers[question.id]===option?'rgba(198,166,106,.10)':'transparent'}}>
                  <input type="radio" name={`quiz-${quiz.id}-${question.id}`} checked={answers[question.id]===option} onChange={()=>setAnswers(prev=>({...prev,[question.id]:option}))}/>
                  <span>{option}</span>
                </label>)}
              </div>
            </section>)}
          </div>
          {error&&<p className="small" role="alert" style={{color:'#fca5a5'}}>{error}</p>}
          <div className="actions" style={{marginTop:22}}>
            <button className="btn primary" type="button" onClick={submit} disabled={busy}>{busy?'Submitting…':'Submit quiz'}</button>
            <span className="small muted">{Object.keys(answers).length} of {quiz.questions.length} answered</span>
          </div>
        </>}
      </>}
    </section>
  </div></main>;
}
