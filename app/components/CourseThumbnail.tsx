'use client';
import {useState} from 'react';
import styles from './CourseThumbnail.module.css';

export default function CourseThumbnail({src,alt}:{src?:string|null;alt?:string;category?:string}){
  const [failed,setFailed]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const value=String(src||'');
  const usable=Boolean(value)&&!failed;
  return <div className={styles.thumbnail+' courseThumbnail'} data-loaded={loaded?'true':'false'} data-fallback={!usable?'true':'false'}>
    <span className={styles.shimmer} aria-hidden="true"/>
    {usable&&<img
      className={styles.image}
      src={value}
      alt={alt||''}
      loading="eager"
      fetchPriority="auto"
      decoding="async"
      onLoad={()=>setLoaded(true)}
      onError={()=>{setFailed(true);setLoaded(false);}}
    />}
  </div>;
}
