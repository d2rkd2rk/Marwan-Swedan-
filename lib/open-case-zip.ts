'use client';
function crc32(data:Uint8Array){let c=-1;for(const b of data){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^-1)>>>0}
function u16(n:number){return new Uint8Array([n&255,(n>>>8)&255])}
function u32(n:number){return new Uint8Array([n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255])}
function join(parts:Uint8Array[]){const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length}return out}
export function makeZip(files:{name:string;data:Uint8Array}[]){
 const enc=new TextEncoder(),local:Uint8Array[]=[],central:Uint8Array[]=[];let offset=0;
 for(const file of files){const name=enc.encode(file.name.replace(/^[/\\]+/,'').replace(/\\/g,'/')),data=file.data,crc=crc32(data);
  const header=join([u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),name]);
  local.push(header,data);
  central.push(join([u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset),name]));
  offset+=header.length+data.length;
 }
 const directory=join(central),end=join([u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(directory.length),u32(offset),u16(0)]);
 const archive=join([...local,directory,end]);
 return new Blob([archive.buffer as ArrayBuffer],{type:'application/zip'});
}
