import type {MetadataRoute} from 'next';
import db,{dbReady} from '@/lib/db';

const siteUrl='https://marwanswedan.online';

export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const staticPages:MetadataRoute.Sitemap=[
  {url:siteUrl+'/'},
  {url:siteUrl+'/about'},
  {url:siteUrl+'/about-us'},
  {url:siteUrl+'/courses'},
 ];
 if(!dbReady())return staticPages;
 try{
  const courses=await db`select slug,updated_at from courses where published=true order by updated_at desc`;
  return [...staticPages,...courses.map((course:any)=>({
   url:siteUrl+'/courses/'+course.slug,
   ...(course.updated_at?{lastModified:new Date(course.updated_at)}:{})
  }))];
 }catch(error){
  console.error('SITEMAP_COURSES_FAILED',error);
  return staticPages;
 }
}
