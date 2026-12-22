import {EventEmitter} from 'node:events';
import path from 'node:path';
import {createApp} from '../server.mjs';
class SetupFixtureLan extends EventEmitter {
  async scan(){return [{ip:'10.0.0.20',model:'H6173',device:'FIXTURE:LEFT'},{ip:'10.0.0.21',model:'H6173',device:'FIXTURE:RIGHT'}];}
  async status(){return {onOff:1,brightness:70,color:{r:100,g:255,b:180},colorTemInKelvin:0};}
  async send(){}async streamOn(){}async streamOff(){}async frame(){}close(){}
}
const app=await createApp({dataDirectory:path.resolve('artifacts/setup-fixture-data'),lan:new SetupFixtureLan()});
app.server.listen(3211,'127.0.0.1',()=>console.log('Isolated setup QA: http://127.0.0.1:3211 (fixture lights only; no Govee network traffic).'));
let closing=false;for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{if(closing)return;closing=true;await app.close();process.exit(0);});
