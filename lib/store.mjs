import {mkdir,readFile,rename,writeFile,copyFile} from 'node:fs/promises';
import path from 'node:path';
import {initialState,validateState} from '../public/engine.mjs';
export class Store{
  constructor(directory){this.directory=directory;this.file=path.join(directory,'config.json');this.state=null;}
  async load(){
    try{this.state=validateState(JSON.parse(await readFile(this.file,'utf8')));}
    catch(e){if(e.code!=='ENOENT')throw Error(`Cannot read saved settings: ${e.message}. Your file has been kept; repair it or restore config.backup.json.`);this.state=initialState();await this.save(this.state);}
    return this.state;
  }
  async save(input){
    const next=validateState(input);await mkdir(this.directory,{recursive:true});
    const tmp=this.file+'.tmp';await writeFile(tmp,JSON.stringify(next,null,2),'utf8');
    try{await copyFile(this.file,path.join(this.directory,'config.backup.json'));}catch(e){if(e.code!=='ENOENT')throw e;}
    await rename(tmp,this.file);this.state=next;return next;
  }
}
