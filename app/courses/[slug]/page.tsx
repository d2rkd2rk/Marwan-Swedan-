import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import SiteNav from '@/app/components/SiteNav';
import db,{dbReady} from '@/lib/db';

type CourseRow={
 id:string;title:string;slug:string;description:string;category:string;level:string;
 thumbnail_url:string|null;is_free:boolean;price:number|string;duration_seconds:number;
};
type LessonRow={id:string;title:string;position:number;duration_seconds:number;duration_minutes:number};
type Editorial={
 overview:string;audience:string;prerequisites:string;
 topics:string[];practice:string[];outcomes:string[];
};
async function getPublicCourse(slug:string){
 if(!dbReady())return null;
 try{
  const rows=await db`select c.id,c.title,c.slug,c.description,c.category,c.level,c.thumbnail_url,c.is_free,c.price,
   coalesce((select sum(l.duration_seconds)::int from lessons l where l.course_id=c.id and l.published=true),0) as duration_seconds
   from courses c where c.slug=${slug} and c.published=true limit 1`;
  const course=rows[0] as CourseRow|undefined;
  if(!course)return null;
  const lessons=await db`select id,title,position,duration_seconds,duration_minutes from lessons
   where course_id=${course.id} and published=true order by position asc` as LessonRow[];
  return {course,lessons};
 }catch(error){
  console.error('PUBLIC_COURSE_PAGE_FAILED',error);
  return null;
 }
}
function getEditorial(course:CourseRow,lessons:LessonRow[]):Editorial{
 const subject=(course.title+' '+course.category).toLowerCase();
 const isBeginner=/beginner|introductory|introduction|fundamentals|basic/i.test(course.level+' '+course.title);
 let topics:string[]=[];
 let practice:string[]=[];
 let outcomes:string[]=[];
 let audience='Learners who want a structured introduction to '+course.title+' and prefer to study concepts in a clear sequence.';
 let prerequisites=isBeginner?'No previous professional experience is required. Basic computer literacy and a willingness to practise are enough.':'A basic understanding of the subject is recommended. Review the published lesson sequence to confirm that the course matches your current level.';

 if(/soc|blue team|security operations|alert analys/.test(subject)){
  topics=['How security operations teams monitor and investigate suspicious activity','Understanding security alerts, indicators and supporting evidence','Triage thinking: deciding what needs attention and what needs further investigation','Recognising the difference between a meaningful alert and a false positive','Documenting findings and communicating an investigation clearly'];
  practice=['Read an alert and identify the information that matters','Separate observable evidence from assumptions','Explain why an alert should be escalated, investigated further or closed'];
  outcomes=['Describe the purpose of a Security Operations Centre','Approach an alert with a repeatable triage process','Recognise common indicators that warrant investigation','Explain a basic investigation decision using evidence'];
  audience='Beginners interested in SOC Analyst, Blue Team and defensive security work, including learners exploring a first cybersecurity role.';
 }else if(/digital forensic|forensic|incident response|evidence/.test(subject)){
  topics=['The role of digital forensics in an investigation','The importance of preserving digital evidence and its context','How investigators examine digital artefacts and build an evidence-based account','The relationship between technical findings, timelines and reporting'];
  practice=['Approach a digital-evidence question methodically','Distinguish a finding from an unsupported conclusion','Organise observations so another person can understand the investigation'];
  outcomes=['Explain the purpose of digital-forensics work','Recognise why evidence integrity and documentation matter','Describe how artefacts can support an investigation','Present findings clearly and cautiously'];
  audience='Learners interested in Digital Forensics, incident investigation and evidence-led security analysis.';
 }else if(/network|ccna|tcp|ip address/.test(subject)){
  topics=['How devices communicate across a network','The purpose of network addressing and communication rules','How common network components fit together','A structured approach to understanding and troubleshooting connectivity'];
  practice=['Interpret basic network scenarios','Trace where communication may be failing','Use networking concepts to explain a connectivity problem'];
  outcomes=['Explain core networking concepts in plain language','Describe how network devices exchange information','Recognise the role of addressing and protocols','Approach basic network troubleshooting systematically'];
  audience='Students beginning networking, IT support or cybersecurity studies who need a clear understanding of how networks work.';
 }else if(/python/.test(subject)){
  topics=['Reading and writing Python code','Working with values, variables and core language structures','Controlling program flow and organising reusable logic','Building confidence by breaking problems into smaller steps'];
  practice=['Read short code examples and explain what they do','Translate a simple task into program logic','Write, run and improve small Python programs'];
  outcomes=['Understand the structure of a Python program','Use the language concepts covered in the course','Break a basic problem into manageable programming steps','Read and modify simple code with greater confidence'];
  audience='New programmers and learners who want to use Python as a first programming language or strengthen their programming foundations.';
 }else if(/c\+\+|cpp|c plus plus/.test(subject)){
  topics=['C++ program structure and fundamental language concepts','Working with data, expressions and control flow','Organising logic into functions and reusable parts','Developing a step-by-step approach to programming problems'];
  practice=['Trace the flow of a short C++ program','Design a simple solution before writing code','Compile, test and refine small programming exercises'];
  outcomes=['Explain the structure of a basic C++ program','Apply the programming concepts taught in the lessons','Use structured logic to solve beginner-level problems','Read and reason about simple C++ code'];
  audience='Students learning programming fundamentals or building a foundation in C++ for further computer-science study.';
 }else if(/advanced programming|programming.*cyber|cyber.*programming/.test(subject)){
  topics=['Applying programming concepts to security-oriented problems','Understanding how code can support technical analysis and automation','Structuring scripts and small programs for repeatable tasks','Reasoning about program behaviour and debugging'];
  practice=['Break a technical task into programmable steps','Inspect code behaviour and identify errors','Think about where automation can support a security workflow'];
  outcomes=['Connect programming concepts with cybersecurity use cases','Approach technical tasks using structured program logic','Recognise opportunities for safe and useful automation','Explain and troubleshoot code behaviour'];
  audience='Learners who already understand basic programming and want to explore how programming skills can support cybersecurity work.';
  prerequisites='Basic programming knowledge is recommended. Learners should be comfortable reading simple code before starting an advanced, security-focused programming course.';
 }else if(/cybersecurity|cyber security|information security|security fundamentals/.test(subject)){
  topics=['The goals of information security and the principles behind them','Common threats, vulnerabilities and security risks','How defensive controls reduce exposure and support safer systems','The role of people, processes and technology in security'];
  practice=['Classify a simple security scenario','Connect a threat to the risk it creates','Explain why a defensive control is useful'];
  outcomes=['Explain foundational cybersecurity terminology','Recognise common categories of threats and vulnerabilities','Describe basic defensive security principles','Evaluate simple security scenarios using a structured approach'];
  audience='Beginners who want to understand cybersecurity before choosing a specialist path such as SOC analysis, networking or digital forensics.';
 }else if(/data science|data analys|analytics/.test(subject)){
  topics=['Understanding data and the questions it can help answer','Preparing information for meaningful analysis','Exploring patterns and communicating observations','Interpreting results carefully and in context'];
  practice=['Turn a question into a simple data task','Inspect a dataset for useful patterns','Summarise findings in a clear and understandable way'];
  outcomes=['Explain the basic stages of a data-analysis workflow','Explore information systematically','Recognise patterns and communicate observations','Interpret results without overstating what the data shows'];
  audience='Learners interested in data, analytical thinking and using evidence to answer practical questions.';
 }else if(/game development|game dev|3d game|2d game/.test(subject)){
  topics=['The main stages involved in building a digital game','How game elements and interactions fit together','Developing and refining a small game feature','Testing behaviour and improving the player experience'];
  practice=['Break a game idea into smaller components','Plan an interaction before implementing it','Test a feature and identify improvements'];
  outcomes=['Describe the stages of a basic game-development workflow','Understand how game elements work together','Apply the concepts demonstrated in the course lessons','Evaluate a simple game feature through testing'];
  audience='Beginners curious about game creation and the technical process behind interactive experiences.';
 }else{
  const subjectName=course.title;
  topics=[
   'The key concepts and terminology introduced in '+subjectName,
   'How the published lessons build knowledge from one topic to the next',
   'The methods, tools or workflows demonstrated in the course',
   'How to apply the concepts to a clearly defined practical task'
  ];
  practice=['Work through the actual topics in the published curriculum','Explain the concepts introduced in each lesson','Apply the methods demonstrated in the course where appropriate'];
  outcomes=['Explain the main concepts covered in '+subjectName,'Follow the course sequence and connect related topics','Apply the knowledge demonstrated in the published lessons','Identify useful next steps for continued learning'];
 }
 if(lessons.length){
  const lessonNames=lessons.map(l=>l.title.toLowerCase()).join(' ');
  if(/array|list|collection/.test(lessonNames)&&/program|python|c\+\+|coding/.test(subject))topics.push('Working with collections of values, as covered in the lesson sequence');
  if(/function|method/.test(lessonNames)&&/program|python|c\+\+|coding/.test(subject))topics.push('Organising code into reusable functions where included in the curriculum');
  if(/lab|practical|exercise|project/.test(lessonNames))practice.push('Reinforce concepts through the practical lessons and exercises included in the curriculum');
 }
 return {overview:course.description?.trim()||'This course provides a structured learning path through '+course.title+'. The sections below explain its subject area, intended audience and the topics included in the published curriculum.',audience,prerequisites,topics,practice,outcomes};
}
function formatDuration(seconds:number){
 if(!seconds)return 'Self-paced';
 const hours=Math.floor(seconds/3600),minutes=Math.round((seconds%3600)/60);
 return hours?hours+'h '+(minutes?minutes+'m':''):minutes+' min';
}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const {slug}=await params;
 const data=await getPublicCourse(slug);
 if(!data)return {title:'Course not found | PROVENRA',robots:{index:false,follow:false}};
 const description=(data.course.description||('Explore the '+data.course.title+' course at PROVENRA, including its learning topics, curriculum and expected outcomes.')).slice(0,155);
 return {
  title:data.course.title+' | PROVENRA',
  description,
  alternates:{canonical:'https://marwanswedan.online/courses/'+data.course.slug},
  openGraph:{type:'website',url:'https://marwanswedan.online/courses/'+data.course.slug,title:data.course.title+' | PROVENRA',description,siteName:'PROVENRA',images:data.course.thumbnail_url?[{url:data.course.thumbnail_url,alt:data.course.title}]:[]}
 };
}
export default async function PublicCoursePage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const data=await getPublicCourse(slug);
 if(!data)notFound();
 const {course,lessons}=data;
 const editorial=getEditorial(course,lessons);
 const jsonLd={
  '@context':'https://schema.org','@type':'Course',
  name:course.title,description:editorial.overview,
  provider:{'@type':'Organization',name:'PROVENRA',url:'https://marwanswedan.online'},
  educationalLevel:course.level,
  inLanguage:'en',
  teaches:editorial.outcomes,
  url:'https://marwanswedan.online/courses/'+course.slug,
  ...(course.thumbnail_url?{image:course.thumbnail_url}:{})
 };
 const safeJsonLd=JSON.stringify(jsonLd).replace(/</g,'\\u003c');
 return <main><div className="shell">
  <SiteNav/>
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd}}/>
  <nav aria-label="Breadcrumb" className="courseBreadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/courses">Courses</Link><span>/</span><span>{course.title}</span></nav>
  <header className="publicCourseHero">
   <div className="publicCourseCopy">
    <span className="tag">{course.category||'Course'}</span>
    <h1>{course.title}</h1>
    <p className="publicCourseLead">{editorial.overview}</p>
    <div className="chips"><span className="chip">{course.level||'All levels'}</span><span className="chip">{formatDuration(Number(course.duration_seconds)||0)}</span><span className="chip">{lessons.length} published lessons</span><span className="chip">{course.is_free?'Free course':'Paid course'}</span></div>
    <div className="actions"><Link className="btn primary" href={'/login?next='+encodeURIComponent('/course/'+course.slug)}>Sign in to access the lessons</Link><Link className="btn" href="/courses">Browse all courses</Link></div>
   </div>
   {course.thumbnail_url?<div className="publicCourseImage"><img src={course.thumbnail_url} alt={course.title}/></div>:<div className="publicCourseVisual" aria-hidden="true"><span>PROVENRA</span><b>{course.category||'LEARN'}</b></div>}
  </header>
  <section className="publicCourseSection">
   <div className="publicCourseSectionHead"><div className="eyebrow">Course introduction</div><h2>Understand the subject before you begin.</h2></div>
   <div className="publicCourseText"><p>{course.title} is presented as a sequence of published lessons rather than a list of disconnected topics. Use this page to understand the subject, check the course level and review the actual lesson titles before deciding whether it fits your learning goals.</p><p>The learning topics and outcomes below are a guide to the subject area. The curriculum list is taken from the lessons currently published for this course.</p></div>
  </section>
  <section className="publicCourseGrid">
   <article className="publicCoursePanel"><div className="eyebrow">Who should take it</div><h2>Who is this course for?</h2><p>{editorial.audience}</p></article>
   <article className="publicCoursePanel"><div className="eyebrow">Before you start</div><h2>Prerequisites</h2><p>{editorial.prerequisites}</p></article>
  </section>
  <section className="publicCourseSection">
   <div className="publicCourseSectionHead"><div className="eyebrow">Learning topics</div><h2>What you will study</h2></div>
   <div className="publicCourseTopicGrid">{editorial.topics.map((item,index)=><article className="publicCourseTopic" key={item}><span>{String(index+1).padStart(2,'0')}</span><p>{item}</p></article>)}</div>
  </section>
  <section className="publicCourseGrid">
   <article className="publicCoursePanel"><div className="eyebrow">Applied understanding</div><h2>Practical skills</h2><ul>{editorial.practice.map(item=><li key={item}>{item}</li>)}</ul></article>
   <article className="publicCoursePanel"><div className="eyebrow">After the course</div><h2>Learning outcomes</h2><ul>{editorial.outcomes.map(item=><li key={item}>{item}</li>)}</ul></article>
  </section>
  <section className="publicCourseSection" id="curriculum">
   <div className="publicCourseSectionHead"><div className="eyebrow">Published curriculum</div><h2>Course lessons</h2><p>These lesson titles reflect the current published course sequence. Lesson videos and protected learning materials remain available after sign-in and according to course access.</p></div>
   {lessons.length?<ol className="publicCourseCurriculum">{lessons.map((lesson,index)=><li key={lesson.id}><span className="publicCourseLessonNumber">{String(index+1).padStart(2,'0')}</span><span className="publicCourseLessonTitle">{lesson.title}</span><span className="publicCourseLessonDuration">{formatDuration(Number(lesson.duration_seconds)||Number(lesson.duration_minutes||0)*60)}</span></li>)}</ol>:<div className="publicCoursePanel"><p>The detailed lesson sequence will appear here as lessons are published for this course.</p></div>}
  </section>
  <section className="publicCourseCTA"><div><div className="eyebrow">Continue learning</div><h2>Ready to explore {course.title}?</h2><p>Sign in to view the course learning area and check your available access.</p></div><Link className="btn primary" href={'/login?next='+encodeURIComponent('/course/'+course.slug)}>Continue to course</Link></section>
  <footer className="footer"><div><div className="brand">PROVENRA</div><p>Cybersecurity · Digital Forensics · Education</p></div><div><h4>Academy</h4><Link href="/">Home</Link><Link href="/courses">Courses</Link><Link href="/about-us">About PROVENRA</Link></div><div><h4>Information</h4><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Use</Link><Link href="/contact">Contact</Link></div></footer>
 </div></main>;
}
