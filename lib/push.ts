import webpush from 'web-push';
import db from '@/lib/db';

type PushSubscriptionRecord={endpoint:string;keys:{p256dh:string;auth:string}};

function configured(){
 return Boolean(process.env.VAPID_PUBLIC_KEY&&process.env.VAPID_PRIVATE_KEY&&process.env.VAPID_SUBJECT);
}

if(configured())webpush.setVapidDetails(process.env.VAPID_SUBJECT!,process.env.VAPID_PUBLIC_KEY!,process.env.VAPID_PRIVATE_KEY!);

export function vapidPublicKey(){return process.env.VAPID_PUBLIC_KEY||''}

export async function ensurePushTable(){
 await db`create table if not exists push_subscriptions(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  disabled_at timestamptz,
  is_standalone boolean not null default false
 )`;
 await db`alter table push_subscriptions add column if not exists disabled_at timestamptz`;
 await db`alter table push_subscriptions add column if not exists is_standalone boolean not null default false`;
 await db`create index if not exists push_subscriptions_user_idx on push_subscriptions(user_id,last_used_at desc)`;
}

async function sendToPushSubscribers(courseId:string,title:string,body:string,url:string,tag:string){
 if(!configured())throw new Error('PUSH_NOT_CONFIGURED');
 await ensurePushTable();
 const rows=await db`select ps.id,ps.endpoint,ps.p256dh,ps.auth
  from push_subscriptions ps
  where ps.disabled_at is null and ps.is_standalone=true
    and exists(
      select 1 from enrollments e
      where e.user_id=ps.user_id and e.course_id=${courseId} and e.revoked_at is null
    )`;
 let sent=0,failed=0,expired=0;
 await Promise.all(rows.map(async(row:any)=>{
  const sub:PushSubscriptionRecord={endpoint:row.endpoint,keys:{p256dh:row.p256dh,auth:row.auth}};
  try{
   await webpush.sendNotification(sub,JSON.stringify({title,body,url,tag}),{TTL:3600,headers:{Urgency:'high'}});
   await db`update push_subscriptions set last_used_at=now(),disabled_at=null where id=${row.id}`;
   sent++;
  }catch(error:any){
   if(error?.statusCode===404||error?.statusCode===410){
    await db`update push_subscriptions set disabled_at=now() where id=${row.id}`;
    expired++;
   }else{
    failed++;
    console.error('PUSH_DELIVERY_FAILED',{statusCode:error?.statusCode,body:error?.body});
   }
  }
 }));
 return {sent,failed,expired,total:rows.length};
}
export async function sendCourseNotification(courseId:string,lessonTitle:string){
 const courses=await db`select title from courses where id=${courseId} limit 1`;
 const courseTitle=String(courses[0]?.title||'PROVENRA course').trim();
 const result=await sendToPushSubscribers(courseId,`New lesson added · ${courseTitle}`,lessonTitle,'/courses',`course-${courseId}`);
 console.info('COURSE_PUSH_DELIVERY_RESULT',{courseId,courseTitle,...result});
 return result;
}

export async function sendCourseAnnouncement(courseId:string,title:string,body:string){
 const safeTitle=title.trim(),safeBody=body.trim();
 if(!safeTitle||!safeBody)throw new Error('ANNOUNCEMENT_REQUIRED');
 return await sendToPushSubscribers(courseId,safeTitle,safeBody,'/courses',`announcement-${courseId}-${Date.now()}`);
}

export async function sendBroadcastAnnouncement(title:string,body:string){
 const safeTitle=title.trim(),safeBody=body.trim();
 if(!safeTitle||!safeBody)throw new Error('ANNOUNCEMENT_REQUIRED');
 if(!configured())throw new Error('PUSH_NOT_CONFIGURED');
 await ensurePushTable();
 const rows=await db`select ps.id,ps.endpoint,ps.p256dh,ps.auth
  from push_subscriptions ps
  where ps.disabled_at is null and ps.is_standalone=true`;
 const tag=`broadcast-${Date.now()}`;
 let sent=0,failed=0,expired=0;
 await Promise.all(rows.map(async(row:any)=>{
  const sub:PushSubscriptionRecord={endpoint:row.endpoint,keys:{p256dh:row.p256dh,auth:row.auth}};
  try{
   await webpush.sendNotification(sub,JSON.stringify({title:safeTitle,body:safeBody,url:'/courses',tag}),{TTL:3600,headers:{Urgency:'high'}});
   await db`update push_subscriptions set last_used_at=now(),disabled_at=null where id=${row.id}`;
   sent++;
  }catch(error:any){
   if(error?.statusCode===404||error?.statusCode===410){
    await db`update push_subscriptions set disabled_at=now() where id=${row.id}`;
    expired++;
   }else{
    failed++;
    console.error('PUSH_BROADCAST_DELIVERY_FAILED',{statusCode:error?.statusCode,body:error?.body});
   }
  }
 }));
 return {sent,failed,expired,total:rows.length};
}


async function deliverUserPush(rows:any[],title:string,body:string,url:string,tag:string){
 if(!configured())throw new Error('PUSH_NOT_CONFIGURED');
 let sent=0,failed=0,expired=0;
 await Promise.all(rows.map(async(row:any)=>{
  try{
   await webpush.sendNotification({endpoint:row.endpoint,keys:{p256dh:row.p256dh,auth:row.auth}},JSON.stringify({title,body,url,tag}),{TTL:3600,headers:{Urgency:'high'}});
   await db.unsafe("update push_subscriptions set last_used_at=now(),disabled_at=null where id=$1",[row.id]);sent++;
  }catch(error:any){
   if(error?.statusCode===404||error?.statusCode===410){await db.unsafe("update push_subscriptions set disabled_at=now() where id=$1",[row.id]);expired++}
   else{failed++;console.error('PUSH_DELIVERY_FAILED',{statusCode:error?.statusCode,body:error?.body})}
  }
 }));
 return {sent,failed,expired,total:rows.length};
}
export async function sendUserNotification(userId:string,title:string,body:string,url:string,tag:string){
 await ensurePushTable();
 const rows=await db.unsafe("select id,endpoint,p256dh,auth from push_subscriptions where user_id=$1 and disabled_at is null and is_standalone=true",[userId]);
 return deliverUserPush(rows,title,body,url,tag);
}
export async function sendRoleNotification(role:string,title:string,body:string,url:string,tag:string){
 await ensurePushTable();
 const rows=await db.unsafe("select ps.id,ps.endpoint,ps.p256dh,ps.auth from push_subscriptions ps join users u on u.id=ps.user_id where u.role=$1 and ps.disabled_at is null and ps.is_standalone=true",[role]);
 return deliverUserPush(rows,title,body,url,tag);
}
