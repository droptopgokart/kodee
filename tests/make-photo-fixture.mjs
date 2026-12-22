import {deflateSync} from 'node:zlib';
import {writeFile,mkdir} from 'node:fs/promises';
// Synthetic image for upload QA; no personal photos or downloaded assets.
const width=1000,height=600,rows=Buffer.alloc((width*3+1)*height);
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  let color=[28+y/20,44+y/18,63+y/16];
  if(y>470)color=[39,63,53];
  if(x>90&&x<910&&y>260&&y<500)color=[147,150,145];
  if(y>120&&y<280&&Math.abs(x-500)<(y-110)*3)color=[62,70,82];
  if(x>105&&x<895&&y>270&&y<280)color=[216,220,216];
  for(const start of [155,660])if(x>start&&x<start+185&&y>320&&y<425){color=[57,84,105];if(Math.abs(x-(start+92))<3||Math.abs(y-372)<3)color=[200,203,194];}
  if(x>435&&x<565&&y>305&&y<500)color=[73,94,94];
  const index=y*(width*3+1)+1+x*3;rows[index]=color[0];rows[index+1]=color[1];rows[index+2]=color[2];
}
function crc32(b){let c=0xffffffff;for(const byte of b){c^=byte;for(let i=0;i<8;i++)c=c&1?(c>>>1)^0xedb88320:c>>>1;}return (c^0xffffffff)>>>0;}
function chunk(type,data){const b=Buffer.concat([Buffer.from(type),data]),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);b.copy(out,4);out.writeUInt32BE(crc32(b),out.length-4);return out;}
const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=2;
await mkdir('tests/fixtures',{recursive:true});await writeFile('tests/fixtures/space-test.png',Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]));
console.log('Synthetic photo-upload fixture ready.');
