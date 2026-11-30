import db from '@/lib/db';
import {ensurePathTables} from '@/lib/pathAccess';

let schemaPromise:Promise<void>|null=null;
export function ensureCommunitySchema(){
 if(!schemaPromise){
  schemaPromise=(async()=>{
   await ensurePathTables();
   await db`alter table users add column if not exists bio text not null default ''`;
   await db`alter table users add column if not exists avatar_url text`;
   await db`create table if not exists community_posts(id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id) on delete cascade,body text not null,status text not null default 'published' check(status in ('published','hidden','removed')),created_at timestamptz not null default now(),updated_at timestamptz not null default now())`;
   await db`create table if not exists community_comments(id uuid primary key default gen_random_uuid(),post_id uuid not null references community_posts(id) on delete cascade,user_id uuid not null references users(id) on delete cascade,body text not null,status text not null default 'published' check(status in ('published','hidden','removed')),created_at timestamptz not null default now())`;
   await db`create table if not exists community_reactions(id uuid primary key default gen_random_uuid(),post_id uuid not null references community_posts(id) on delete cascade,user_id uuid not null references users(id) on delete cascade,created_at timestamptz not null default now(),unique(post_id,user_id))`;
   await db`create table if not exists community_reports(id uuid primary key default gen_random_uuid(),reporter_id uuid not null references users(id) on delete cascade,post_id uuid references community_posts(id) on delete cascade,comment_id uuid references community_comments(id) on delete cascade,reason text not null,details text not null default '',status text not null default 'open' check(status in ('open','reviewed','dismissed')),reviewed_by uuid references users(id) on delete set null,reviewed_at timestamptz,created_at timestamptz not null default now(),check((post_id is not null)::int+(comment_id is not null)::int=1))`;
   await db`create index if not exists community_posts_feed_idx on community_posts(status,created_at desc)`;
   await db`create index if not exists community_posts_user_idx on community_posts(user_id,created_at desc)`;
   await db`create index if not exists community_comments_post_idx on community_comments(post_id,created_at asc)`;
   await db`create index if not exists community_reports_status_idx on community_reports(status,created_at desc)`;
  })().catch(e=>{schemaPromise=null;throw e});
 }
 return schemaPromise;
}
export async function canPublishCommunity(user:{id:string,role:string}){
 if(user.role==='admin'||user.role==='instructor')return true;
 await ensureCommunitySchema();
 const rows=await db`select 1 where exists(select 1 from enrollments e join courses c on c.id=e.course_id where e.user_id=${user.id} and e.revoked_at is null and (e.source<>'free' or c.is_free=true)) or exists(select 1 from path_enrollments pe join paths p on p.id=pe.path_id where pe.user_id=${user.id} and pe.revoked_at is null and (pe.source<>'free' or p.is_free=true))`;
 return rows.length>0;
}
export function moderateCommunityText(input:string){
 const raw=String(input||'').normalize('NFKC').toLowerCase();
 const text=raw
  .replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي')
  .replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 if(/(?:https?:\/\/|www\.)/i.test(raw))return {allowed:false,reason:'External links are disabled in community posts for safety.'};
 const blocked=[
  /\b(fuck|fucking|motherfucker|shit|bullshit|bitch|bastard|asshole|dickhead|cunt|slut|whore|porn|porno|pornography|nudes?|naked|sex|sexual|xxx|hentai|blowjob|handjob|rape|boobs|penis|vagina|orgasm)\b/i,
  /(?:^| )(كس|كسم|شرموط|شرموطه|متناك|متناكه|خول|خولات|طيز|زب|زبي|نيك|منيوك|قحبه|قحاب|عاهره|عرص|لبوه|سكس|اباحي|اباحيه|بورنو|نيودز|نودز|اغتصاب|ممص|صدرها|مؤخره)(?: |$)/i
 ];
 if(blocked.some(pattern=>pattern.test(text)))return {allowed:false,reason:'المحتوى يحتوي على ألفاظ أو مواد غير مسموح بها.'};
 return {allowed:true,reason:''};
}
export function safeCommunityUser(row:any){
 return {id:String(row.user_id||row.id),name:String(row.name||'PROVENRA Member'),username:String(row.username||''),role:String(row.role||'student'),avatar_url:row.avatar_url||null,bio:String(row.bio||'')};
}
