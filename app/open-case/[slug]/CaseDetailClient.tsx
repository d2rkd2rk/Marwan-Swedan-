'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import SiteNav from '@/app/components/SiteNav';
import styles from '../open-case.module.css';
import {makeZip} from '@/lib/open-case-zip';

type Question={id:string;position:number;question_type:'multiple_choice'|'true_false';prompt:string;options:string[]};
type Review={id:string;prompt:string;chosenAnswer:string;correctAnswer:string;correct:boolean;explanation:string};
export default function CaseDetailClient({slug}:{slug:string}){
 const [item,setItem]=useState<any>(null),[questions,setQuestions]=useState<Question[]>([]),[answers,setAnswers]=useState<Record<string,string>>({});
 const [evidence,setEvidence]=useState<any[]>([]),[downloading,setDownloading]=useState(false);
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false),[result,setResult]=useState<any>(null),[review,setReview]=useState<Review[]>([]);
 useEffect(()=>{
  fetch('/api/open-case/'+encodeURIComponent(slug),{cache:'no-store'}).then(async r=>{const data=await r.json();if(r.status===401){window.location.href='/login?next='+encodeURIComponent('/open-case/'+slug);return}if(!r.ok)throw new Error(data.error||'Could not load case.');setItem(data.case);setQuestions(data.questions||[]);if(data.submission)setResult({result:data.submission,alreadySubmitted:true});}).catch(e=>setError(e.message||'Could not load case.')).finally(()=>setLoading(false));
  fetch('/api/open-case/'+encodeURIComponent(slug)+'/evidence',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>setEvidence(data?.files||[])).catch(()=>setEvidence([]));
 },[slug]);
 const downloadEvidence=async()=>{
  if(downloading||!evidence.length)return;
  setDownloading(true);setError('');
  try{
   if(evidence.length===1&&evidence[0].name.toLowerCase().endsWith('.zip')){window.location.href=evidence[0].url;return}
   const files=[];
   for(const item of evidence){
    const response=await fetch(item.url);if(!response.ok)throw new Error('Could not download '+item.name);
    files.push({name:item.name,data:new Uint8Array(await response.arrayBuffer())});
   }
   const archive=makeZip(files),url=URL.createObjectURL(archive),a=document.createElement('a');
   a.href=url;a.download=(item?.title||'open-case-evidence').toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.zip';
   document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
  }catch(e:any){setError(e.message||'Could not download evidence bundle.')}finally{setDownloading(false)}
 };
 const submit=async()=>{
  if(busy||!questions.length)return;
  if(questions.some(q=>!answers[q.id])){setError('Answer every question before submitting.');return}
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/open-case/'+encodeURIComponent(slug)+'/submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({answers})});
   const data=await response.json();
   if(!response.ok){if(data.alreadySubmitted){setResult({result:data.result,alreadySubmitted:true});return}throw new Error(data.error||'Could not submit answers.')}
   setResult({result:data.result});setReview(data.review||[]);
  }catch(e:any){setError(e.message||'Could not submit answers.')}finally{setBusy(false)}
 };
 return <main className={styles.page}><div className="shell"><SiteNav/><header className={styles.detailHero}><Link href="/open-case" className={styles.back}>← BACK TO THE OPEN CASE</Link>{loading?<p className="muted">Loading case…</p>:error&&!item?<div className={styles.error}>{error}</div>:item&&<><div className={styles.eyebrow}>PROVENRA INVESTIGATION / {item.difficulty}</div><h1>{item.title}</h1><p>{item.description}</p><div className={styles.heroMeta}><span className={styles.pill}>{item.points} POINTS</span><span className={styles.pill}>{questions.length} QUESTIONS</span><span className={styles.pill}>ONE SUBMISSION</span></div></>}</header>
  {item&&<>{evidence.length>0&&<section className={styles.casePanel}><div className={styles.sectionTitle}><div><h2>Evidence files</h2><p>{evidence.length} original file(s) supplied for this investigation.</p></div></div><button className={styles.button} type="button" onClick={downloadEvidence} disabled={downloading}>{downloading?'PREPARING DOWNLOAD…':evidence.length===1&&evidence[0].name.toLowerCase().endsWith('.zip')?'DOWNLOAD EVIDENCE ZIP':'DOWNLOAD ALL EVIDENCE (.ZIP)'}</button><div className="small muted" style={{marginTop:10}}>Original files are included without image or metadata conversion.</div></section>}<section className={styles.casePanel}><div className={styles.sectionTitle}><div><h2>Investigation questions</h2><p>Analyze each clue and select the strongest answer.</p></div></div>
   {result?<><div className={styles.result}><h3>{result.alreadySubmitted?'Investigation already submitted':'Investigation submitted'}</h3><p>Your score: <strong>{result.result.score} / {item.points}</strong> · {result.result.correct_count} correct out of {result.result.total_questions}. Your score is saved to the weekly leaderboard.</p></div>{review.length>0&&review.map((r,i)=><div className={styles.review} key={r.id}><b>{i+1}. {r.prompt}</b><div className={r.correct?styles.correct:styles.incorrect}>{r.correct?'Correct':'Incorrect'} · Your answer: {r.chosenAnswer||'No answer'}</div><div>Correct answer: <strong>{r.correctAnswer}</strong></div>{r.explanation&&<div className={styles.explanation}>{r.explanation}</div>}</div>)}<div style={{marginTop:20}}><Link href="/open-case" className={styles.button}>RETURN TO CASES</Link></div></>:<>{questions.map((q,index)=><div className={styles.question} key={q.id}><h3>{index+1}. {q.prompt}</h3>{(q.options||[]).map(option=><label className={styles.option+(answers[q.id]===option?' '+styles.optionSelected:'')} key={option}><input type="radio" name={q.id} value={option} checked={answers[q.id]===option} onChange={()=>setAnswers(current=>({...current,[q.id]:option}))}/><span>{option}</span></label>)}</div>)}{error&&<div className={styles.error}>{error}</div>}<div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:15,flexWrap:'wrap',marginTop:20}}><span className="small muted">Your answers are checked securely on the server. One submission per case.</span><button className={styles.button} onClick={submit} disabled={busy}>{busy?'SUBMITTING…':'SUBMIT INVESTIGATION'}</button></div></>}
  </section></>}
 </div></main>;
}
