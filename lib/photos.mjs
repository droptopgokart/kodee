import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
export function decodePhoto(data){
  if(typeof data!=='string'||data.length>2_800_000)throw Error('Photo must be smaller than 2 MB.');
  const match=/^data:image\/(jpeg|png|webp);base64,([a-zA-Z0-9+/=]+)$/.exec(data);if(!match)throw Error('Use a JPEG, PNG or WebP photo.');
  const bytes=Buffer.from(match[2],'base64'),kind=match[1];
  const valid=kind==='jpeg'?bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff:kind==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP';
  if(!valid||bytes.length>2_000_000)throw Error('Invalid image content.');return {bytes,ext:kind==='jpeg'?'jpg':kind};
}
export async function savePhoto(directory,id,data){
  if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid photo ID.');
  const {bytes,ext}=decodePhoto(data);await mkdir(path.join(directory,'photos'),{recursive:true});const file=`${id}.${ext}`;await writeFile(path.join(directory,'photos',file),bytes);return file;
}
export async function photoData(directory,photo){const bytes=await readFile(path.join(directory,'photos',photo.file));return `data:image/${photo.file.endsWith('.jpg')?'jpeg':path.extname(photo.file).slice(1)};base64,${bytes.toString('base64')}`;}
