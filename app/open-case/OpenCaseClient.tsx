'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import SiteNav from '@/app/components/SiteNav';
import styles from './open-case.module.css';

type CaseItem={id:string;title:string;slug:string;description:string;difficulty:string;points:number;question_count:number;participants:number;opens_at:string|null;closes_at:string|null};
type Leader={id:string;name:string;username:string;points:number;cases_solved:number};
export default function OpenCaseClient(){
 const [cases,setCases]=useState<CaseItem[]>([]);
 const [leaders,setLeaders]=useState<Leader[]>([]);
 const [user,setUser]=useState<any>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 useEffect(()=>{
  Promise.all([fetch('/api/open-case',{cache:'no-store'}).then(r=>r.json()),fetch('/api/auth/me',{cache:'no-store'}).then(r=>r.json())])
   .then(([data,me])=>{if(data.error)throw new Error(data.error);setCases(data.cases||[]);setLeaders(data.leaderboard||[]);setUser(me.user||null)})
   .catch(e=>setError(e.message||'Could not load the page.')).finally(()=>setLoading(false));
 },[]);
 const openCase=(slug:string)=>user?'/open-case/'+slug:'/login?next='+encodeURIComponent('/open-case/'+slug);
 const status=(item:CaseItem)=>{
  const now=Date.now();
  if(item.opens_at&&new Date(item.opens_at).getTime()>now)return 'COMING SOON';
  if(item.closes_at&&new Date(item.closes_at).getTime()<=now)return 'CLOSED';
  return 'OPEN FOR INVESTIGATION';
 };
 return <main className={styles.page}><div className="shell"><SiteNav/>
  <header className={styles.hero}><div className={styles.eyebrow}>PROVENRA SPECIAL INVESTIGATIONS</div><h1>THE OPEN <span>CASE.</span></h1><p className={styles.lead}>Real investigative thinking. Digital evidence. One case at a time. Enter the investigation, study the clues, submit your findings, and earn your place on the leaderboard.</p><div className={styles.heroMeta}><span className={styles.pill}>FREE TO PLAY</span><span className={styles.pill}>DIGITAL FORENSICS</span><span className={styles.pill}>WEEKLY LEADERBOARD</span><span className={styles.pill}>ACCOUNT REQUIRED</span></div></header>
  <div className={styles.layout}><section><div className={styles.sectionTitle}><div><h2>Available cases</h2><p>New investigations will be released periodically.</p></div><span className={styles.pill}>{cases.length} CASES</span></div>
   {loading?<div className={styles.loading}>Loading investigations…</div>:error?<div className={styles.error}>{error}</div>:cases.length===0?<div className={styles.empty}><div className={styles.emptyMark}>?</div><h3>The first case is being prepared.</h3><p>Our investigation team is preparing the first evidence-based challenge. The cases will appear here as soon as they are released. Create your PROVENRA account now so you are ready to investigate.</p><div style={{marginTop:20}}>{user?<Link className={styles.button} href="/account">VIEW YOUR ACCOUNT</Link>:<Link className={styles.button} href="/register">CREATE FREE ACCOUNT</Link>}</div></div>:<div className={styles.caseList}>{cases.map((item,index)=>{const state=status(item);const disabled=state!=='OPEN FOR INVESTIGATION';return <article className={styles.caseCard} key={item.id}><div className={styles.caseTop}><span className={styles.caseIndex}>CASE {String(index+1).padStart(3,'0')}</span><span className={styles.status}>{state}</span></div><h3>{item.title}</h3><p>{item.description}</p><div className={styles.caseMeta}><span>{item.difficulty}</span><span>{item.question_count} QUESTIONS</span><span>{item.points} POINTS</span><span>{item.participants} INVESTIGATORS</span></div><div className={styles.caseAction}><span className="small muted">{user?'Your result is saved to your account.':'Sign in or create an account to submit your investigation.'}</span><Link className={styles.button+(disabled?' '+styles.buttonGhost:'')} aria-disabled={disabled} href={disabled?'#':openCase(item.slug)} onClick={e=>{if(disabled)e.preventDefault()}}>{disabled?'NOT AVAILABLE':user?'INVESTIGATE CASE':'SIGN IN TO INVESTIGATE'} ↗</Link></div></article>})}</div>}
  </section><aside><div className={styles.leaderPanel}><div className={styles.weekLabel}>WEEKLY RANKING</div><h2>Leaderboard</h2><p>Points earned from investigations submitted this week. Rankings reset every Monday.</p>{leaders.length===0?<div className={styles.loading}>The leaderboard is waiting for its first investigators.</div>:leaders.map((item,index)=><div className={styles.leaderRow} key={item.id}><span className={styles.rank}>{String(index+1).padStart(2,'0')}</span><span className={styles.leaderName}>{item.name||item.username}<small className={styles.leaderSub}>@{item.username} · {item.cases_solved} {item.cases_solved===1?'case':'cases'}</small></span><span className={styles.points}>{item.points} PTS</span></div>)}<div className={styles.reward}><b>WEEKLY REWARD</b><span>The top investigator may receive a 20% discount on a PROVENRA course. The weekly winner and reward are confirmed by the academy.</span></div></div></aside></div>
  <footer className="footer"><div><div className="brand">PROVENRA</div><p>THE OPEN CASE · Investigate. Analyze. Prove.</p></div><div><h4>Explore</h4><Link href="/courses">Courses</Link><Link href="/community">Community</Link><Link href="/register">Create account</Link></div><div><h4>Follow</h4><a href="https://www.tiktok.com/@marwan_swedan" target="_blank" rel="noreferrer">TikTok ↗</a><a href="https://www.linkedin.com/in/marwan-swedan" target="_blank" rel="noreferrer">LinkedIn ↗</a></div></footer>
 </div></main>;
}
