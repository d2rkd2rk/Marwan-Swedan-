export function formatDuration(totalSeconds:number,includeSeconds=false):string{
 const total=Math.max(0,Math.floor(Number(totalSeconds)||0));
 const hours=Math.floor(total/3600);
 const minutes=Math.floor((total%3600)/60);
 const seconds=total%60;
 const parts:string[]=[];
 if(hours)parts.push(`${hours} ${hours===1?'hour':'hours'}`);
 if(minutes)parts.push(`${minutes} ${minutes===1?'minute':'minutes'}`);
 if((includeSeconds||(!hours&&!minutes))&&seconds)parts.push(`${seconds} ${seconds===1?'second':'seconds'}`);
 if(!hours&&!minutes&&!seconds)parts.push('0 minutes');
 return parts.length?parts.join(' '):'0 minutes';
}

export function readVideoDuration(file:File):Promise<number>{
 return new Promise((resolve,reject)=>{
  if(!file.type.startsWith('video/')){resolve(0);return;}
  const url=URL.createObjectURL(file);
  const video=document.createElement('video');
  video.preload='metadata';
  const cleanup=()=>{URL.revokeObjectURL(url);video.removeAttribute('src');video.load();};
  video.onloadedmetadata=()=>{const duration=video.duration;cleanup();if(!Number.isFinite(duration)||duration<=0){reject(new Error('Could not read this video duration.'));return;}resolve(Math.round(duration));};
  video.onerror=()=>{cleanup();reject(new Error('Could not read this video duration. Please try another video file.'));};
  video.src=url;
 });
}
