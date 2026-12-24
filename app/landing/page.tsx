import Image from 'next/image';
import Link from 'next/link';
import type {Metadata} from 'next';
import {session} from '@/lib/auth';
import db from '@/lib/db';
import Animations from './Animations';
import SiteNav from '@/app/components/SiteNav';
import AdUnit from '@/app/components/AdUnit';
import CourseThumbnail from '@/app/components/CourseThumbnail';
import s from '../home.module.css';

export const dynamic = 'force-dynamic';

const siteUrl='https://marwanswedan.online';

export const metadata:Metadata={
 title:{absolute:'PROVENRA | Cybersecurity & Digital Forensics'},
 description:'PROVENRA is a cybersecurity learning platform focused on digital forensics, threat intelligence, SOC operations, and practical security education.',
 alternates:{canonical:'/'},
 robots:{index:true,follow:true},
 openGraph:{
  type:'website',
  siteName:'PROVENRA',
  title:'PROVENRA | Cybersecurity & Digital Forensics',
  description:'Cybersecurity, digital forensics, SOC operations, threat intelligence, and practical security education.',
  url:siteUrl,
  locale:'en_US',
  images:[{url:'/images/profile.jpg',alt:'Marwan Swedan'}],
 },
 twitter:{
  card:'summary_large_image',
  title:'Marwan Swedan | Cybersecurity & Digital Forensics',
  description:'Cybersecurity, digital forensics, SOC operations, threat intelligence, and practical security education.',
  images:[{url:'/images/profile.jpg',alt:'Marwan Swedan'}],
 },
};

const structuredData={
 '@context':'https://schema.org',
 '@graph':[
  {
   '@type':'Person',
   '@id':siteUrl+'/#person',
   name:'Marwan Swedan',
   alternateName:'مروان سويدان',
   url:siteUrl,
   image:siteUrl+'/images/profile.jpg',
   jobTitle:'Cybersecurity Analyst',
   description:'Cybersecurity analyst focused on SOC operations, digital forensics, incident response, networking, and practical technology education.',
   sameAs:[
    'https://www.linkedin.com/in/marwan-swedan',
    'https://github.com/d2rkd2rk'
   ],
  },
  {
   '@type':'WebSite',
   '@id':siteUrl+'/#website',
   name:'PROVENRA',
   alternateName:'PROVENRA',
   url:siteUrl,
   inLanguage:'en',
   publisher:{'@id':siteUrl+'/#person'},
  },
 ],
};

const roles=[['Sep 2026 — Present','Founder & CEO','PROVENRA'],['Jul 2026 — Present','Security Operations Center Analyst','Alignerr'],['Jul 2026 — Present','Information Security Intern','Commercial International Bank (CIB Egypt)'],['Jul 2026 — Present','Member','International Association of Engineers (IAENG)'],['Jun 2026 — Present','Network Engineer (Contract)','Internet Society'],['Feb 2026 — Present','CTF Player & Digital Forensics Analyst','Information Technology Institute'],['Apr 2026 — Present','Founder & Chairman','Sudo Academy'],['Apr 2026 — May 2026','Cyber Security Instructor','Pharos University in Alexandria (PUA)'],['Mar 2026 — May 2026','Back-End Developer & HR Specialist','IEEE PUA Student Branch']];
const featuredCerts=['LetsDefend — SOC Member','Netriders — System Operator Certification (SOC)','Netriders — Digital Forensics Fundamentals','Basel Institute on Governance — Open-Source Intelligence (OSINT)','ITI — Global Cyber Championship CTF','IBM — Incident Response & Digital Forensics','MaharaTech — Incident Handling & Response','MaharaTech — Digital Forensics and Investigations','Cisco — Network Basics Certificate','Cisco — Introduction to Cybersecurity'];
const totalCerts=44;
const additionalCerts=['Microsoft — Azure Applied Skills (management tasks) · December 2026','Microsoft Student Ambassadors — Registered Member · December 2026','TryHackMe — 8 certificates synced from LinkedIn · December 2026','First Step into SOC — Expired · Date not provided'];
const projects=[['ZeroTrace','Open-source network traffic monitoring and suspicious-activity detection. Random Forest classifier; 98.2% accuracy on a CICIDS2017-like dataset.'],['PASSCHK','Open-source password-strength assessment tool for Windows and Linux.'],['Artifact Hunter','Digital forensics tooling built with Python, FastAPI, Volatility and Wireshark.'],['Smart Environmental Regulation & Embedded Robotic Platform','C++ · Embedded C · Arduino.'],['Optimized Database Application Framework','JavaScript · SQL · HTML · CSS.']];
const focus=[['01','Cybersecurity','SOC · Incident Response · Threat Hunting'],['02','Digital Forensics','Memory · PCAP · Investigation'],['03','Engineering','Python · C++ · Rust'],['04','Building','Academy · Teaching · Real Projects']];

export default async function Landing(){
 const user=await session();
 const courses=await db`select c.id,c.title,c.slug,c.description,c.category,c.level,c.thumbnail_url,c.duration_minutes,c.is_free,c.price,count(l.id)::int as lesson_count from courses c left join lessons l on l.course_id=c.id and l.published=true where c.published=true group by c.id order by c.created_at desc limit 3`;
 return <main className={s.page}>
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structuredData).replace(/</g,'\\u003c')}}/>
  <div className={s.ambient}/><div className={s.cursorGlow}/><div className={s.noise}/>
  <div className={s.wrap}>
   <SiteNav initialUser={user?{username:user.username,role:user.role}:null}/>
   <section className={s.hero+' '+s.heroCinematic}>
    <div className={s.heroKicker}><span className={s.dot}/>CYBERSECURITY · BUILDER · EDUCATOR</div>
    <div className={s.copy}>
      <div className={s.heroIndex}>01 / INTRO</div>
      <h1 className={s.heroTitle}>PROVENRA</h1>
      <p className={s.heroLead}>Cybersecurity analyst building practical skills, digital-forensics experience and an academy for the next generation of tech learners.</p>
      <div className={s.actions}><Link className={s.primary+' '+s.btn} href="/courses">Enter Academy <span>↗</span></Link><Link className={s.btn} href="/paths">Explore Paths <span>↗</span></Link><a className={s.btn} href="#experience">Explore Portfolio <span>↓</span></a></div>
    </div>
    <div className={s.heroVisual} aria-hidden="true"><div className={s.heroOrbit}><span/><span/><span/></div><div className={s.heroCore}><i/><i/><i/><i/></div><div className={s.heroVisualLabel}>SECURE · INVESTIGATE · BUILD</div></div>
    <div className={s.heroBottom}><span>SCROLL TO EXPLORE</span><span className={s.scrollLine}/><span>2026 — PRESENT</span></div>
   </section>

   <section className={s.marquee} aria-label="Areas of focus"><div className={s.marqueeTrack}>{['CYBERSECURITY','DIGITAL FORENSICS','SOC','NETWORKING','PROGRAMMING','ACADEMY','CYBERSECURITY','DIGITAL FORENSICS','SOC','NETWORKING','PROGRAMMING','ACADEMY'].map((x,i)=><span key={i}>{x}<b>✦</b></span>)}</div></section>

   <AdUnit slot="9152040555" />

   <section id="about" className={s.aboutStage+' '+s.section}>
    <div className={s.sectionNumber}>02</div>
    <div className={s.aboutVisual}><Image src="/images/digital-forensics.svg" alt="Digital forensics investigation" fill sizes="(max-width:900px) 100vw, 32vw" className={s.aboutVisualImage}/><div className={s.aboutVisualOverlay}/><span className={s.aboutVisualLabel}>DIGITAL FORENSICS</span></div><div className={s.aboutCopy}><div className={s.label}>ABOUT ME</div><h2>Turning curiosity into <span>capability.</span></h2><p>I work across cybersecurity, networking, digital forensics and software engineering. My focus is simple: learn deeply, build practically, and turn what I learn into useful experiences for other people.</p><div className={s.aboutMeta}><div><b>3.64 / 4.00</b><span>GPA</span></div><div><b>150+</b><span>Students mentored</span></div><div><b>44</b><span>Certifications</span></div></div></div>
    <div className={s.focusGrid}>{focus.map(([n,t,d])=><article className={s.focusCard} key={n}><span>{n}</span><div><h3>{t}</h3><p>{d}</p></div><i>↗</i></article>)}</div>
   </section>

   {courses.length>0&&<section className={s.section+' '+s.courseStage}>
    <div className={s.sectionHead}><div><div className={s.label}>03 / ACADEMY</div><h2>Latest courses<span>.</span></h2></div><Link className={s.view} href="/courses">View all ↗</Link></div>
    <div className={s.courses}>{courses.map((c:any,i:number)=>{const content=<><div className={s.courseNo}>0{i+1}</div><div className={s.courseImg}><CourseThumbnail src={c.thumbnail_url} alt={c.title} category={c.category}/><span className={s.badge}>{c.level||'Beginner'}</span>{user&&<span className={s.courseArrow}>↗</span>}</div><div className={s.courseBody}><h3>{c.title}</h3>{user&&<p>{c.description||'Practical training from PROVENRA.'}</p>}<div className={s.meta}>{user&&<span>{c.lesson_count} LESSONS</span>}<span>{c.duration_minutes?(Math.floor(c.duration_minutes/60)+'H '+(c.duration_minutes%60)+'M'):'SELF-PACED'}</span></div><strong className={s.coursePriceHighlight}>{c.is_free?'Free':Number(c.price||0).toLocaleString()+' EGP'}</strong></div></>;return user?<Link href={'/courses/'+c.slug} className={s.course+' '+s.courseCard} key={c.id}>{content}</Link>:<article className={s.course+' '+s.courseCard} key={c.id}>{content}<div className={s.coursePublicAction}><Link className={s.btn} href="/login">LOG IN TO ACCESS ↗</Link></div></article>})}</div>
   </section>}

   <section id="experience" className={s.section+' '+s.experienceStage}>
    <div className={s.sectionNumber}>04</div><div className={s.sectionHead}><div><div className={s.label}>EXPERIENCE</div><h2>Where I’ve been<span>.</span></h2></div></div>
    <div className={s.experienceList}>{roles.map((r,i)=><article className={s.experienceItem+' '+s.experienceInteractive} key={r[1]+r[2]}><time>0{i+1}<br/>{r[0]}</time><div><h3>{r[1]}</h3><p>{r[2]}</p>{i===0&&<p className={s.experienceDetail}>Built the PROVENRA cybersecurity learning platform end to end — architecture, development and deployment — and teach on it. Courses cover cybersecurity, digital forensics, networking and programming.</p>}</div><span className={s.experienceArrow}>↗</span></article>)}</div>
   </section>

   <section id="education" className={s.section+' '+s.profileStage}>
    <div className={s.sectionHead}><div><div className={s.label}>05 / EDUCATION</div><h2>Academic background<span>.</span></h2></div></div>
    <article className={s.profileCard}><span>PHAROS UNIVERSITY IN ALEXANDRIA</span><h3>Pharos University in Alexandria (PUA)</h3><p>Bachelor's degree track — Computer Science and Artificial Intelligence.</p><div className={s.profileFacts}><b>CGPA 3.64 / 4.00</b><b>Expected graduation: June 2029</b></div></article>
   </section>
   <section id="projects" className={s.section+' '+s.profileStage}>
    <div className={s.sectionHead}><div><div className={s.label}>06 / PROJECTS</div><h2>Selected work<span>.</span></h2></div></div>
    <div className={s.profileGrid}>{projects.map(([name,detail])=><article className={s.profileCard} key={name}><span>PROJECT</span><h3>{name}</h3><p>{detail}</p></article>)}</div>
   </section>
   <section id="recognition" className={s.section+' '+s.profileStage}>
    <div className={s.sectionHead}><div><div className={s.label}>07 / RECOGNITION</div><h2>Highlights<span>.</span></h2></div></div>
    <div className={s.profileGrid}><article className={s.profileCard}><span>GLOBAL CYBER CHAMPION · DIGITAL FORENSICS · 2026</span><h3>Top 27 in Egypt</h3><p>Recognition in the digital forensics track of the Global Cyber Champion competition.</p></article><article className={s.profileCard}><span>TRYHACKME · 24 DECEMBER 2026</span><h3>Top 5% Worldwide in Cybersecurity</h3><p>Ranked among the top 5% of cybersecurity learners worldwide, according to TryHackMe.</p></article><article className={s.profileCard}><span>PHAROS UNIVERSITY</span><h3>Ideal Student 2025/2026</h3><p>Recognized as an Ideal Student at Pharos University.</p></article></div>
   </section>
   <section id="teaching" className={s.section+' '+s.profileStage}>
    <div className={s.sectionHead}><div><div className={s.label}>08 / TEACHING</div><h2>Teaching & courses<span>.</span></h2></div></div>
    <div className={s.profileGrid}><article className={s.profileCard}><span>PROVENRA · 10 LECTURES</span><h3>Digital Forensics</h3><p>Ten lectures with hands-on labs using Autopsy, FTK Imager, Volatility and Wireshark.</p></article><article className={s.profileCard}><span>PROVENRA</span><h3>Python Fundamentals</h3><p>Foundational Python course delivered through PROVENRA.</p></article><article className={s.profileCard}><span>PROVENRA</span><h3>Network+</h3><p>Networking course covering core concepts and foundational network technologies.</p></article><article className={s.profileCard}><span>PROVENRA</span><h3>Cyber Security Foundations</h3><p>Foundational course introducing core cybersecurity concepts and security principles.</p></article><article className={s.profileCard}><span>PROVENRA</span><h3>C++ Fundamentals</h3><p>Foundational C++ course covering programming fundamentals and structured problem-solving.</p></article></div>
   </section>
   <section id="languages" className={s.section+' '+s.profileStage}>
    <div className={s.sectionHead}><div><div className={s.label}>09 / LANGUAGES</div><h2>Languages<span>.</span></h2></div></div>
    <div className={s.languageList}><div><b>Arabic</b><span>Native</span></div><div><b>English</b><span>C1 Advanced · EF SET 62/100</span></div><div><b>German</b><span>In progress</span></div></div>
   </section>
   <section id="certifications" className={s.section+' '+s.certStage}>
    <div className={s.certTop}><div><div className={s.label}>10 / CREDENTIALS</div><h2>Proof of work<span>.</span></h2><p>Selected credentials across cybersecurity, networking and digital forensics.</p></div><strong>{totalCerts}<small> CREDENTIALS</small></strong></div>
    <div className={s.certGrid}>{featuredCerts.map((c,i)=><div className={s.certItem+' '+s.certInteractive} key={c}><span>0{i+1}</span><b>{c}</b><i>↗</i></div>)}</div><div className={s.additionalCerts}><h3>Additional credentials</h3>{additionalCerts.map(item=><div key={item}>{item}</div>)}</div>
   </section>

   <section className={s.journey+' '+s.finalStage}><div className={s.finalNoise}/><div className={s.journeyInner}><div><div className={s.label}>11 / NEXT</div><h2>Let’s build<br/><span>something useful.</span></h2><p>Explore the academy, connect with me, or follow the work as it grows.</p><div className={s.actions}><Link className={s.primary+' '+s.btn} href="/courses">Enter Academy ↗</Link><a className={s.btn} href="https://www.linkedin.com/in/marwan-swedan" target="_blank" rel="noreferrer">LinkedIn ↗</a></div></div></div></section>

   <footer className={s.footer}><div><div className={s.footerBrand}>PROVENRA</div><p>Cybersecurity · Academy · Portfolio</p></div><div><h4>EXPLORE</h4><Link href="/">Home</Link><Link href="/courses">Academy</Link><a href="#about">About Me</a><a href="#experience">Experience</a><a href="#education">Education</a><a href="#projects">Projects</a><a href="#recognition">Recognition</a><a href="#teaching">Teaching</a><a href="#languages">Languages</a><a href="#certifications">Credentials</a><Link href="/about-us">About PROVENRA</Link></div><div><h4>CONNECT</h4><a href="https://www.linkedin.com/in/marwan-swedan" target="_blank" rel="noreferrer">LinkedIn</a><a href="https://wa.me/201515227612" target="_blank" rel="noreferrer">WhatsApp</a></div><div><h4>STATUS</h4><p><span className={s.statusDot}/> Open to collaboration</p><p>© 2026 PROVENRA</p></div></footer>
  </div><Animations/>
 </main>;
}
