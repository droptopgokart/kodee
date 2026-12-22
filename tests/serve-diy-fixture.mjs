import path from 'node:path';
import {writeFile} from 'node:fs/promises';
import {createApp} from '../server.mjs';
import {diyFixture,importedDiy} from './diy-fixture.mjs';
const dataDirectory=path.resolve('artifacts','diy-ui-'+Date.now()),calls=[],cloud={key:'',async devices(){if(!this.key)throw Error('Paste the fixture key to continue.');return [{device:'AA:01',sku:'H6176',deviceName:'Left physical strip',type:'devices.types.light'},{device:'AA:02',sku:'H6176',deviceName:'Right physical strip',type:'devices.types.light'}];},async scenes(light){return importedDiy(light);},async applyScene(light,scene){calls.push({light:light.name,scene:scene.name});await writeFile('artifacts/diy-ui-commands.json',JSON.stringify(calls,null,2));}};
const app=await createApp({dataDirectory,lan:{close(){}},cloud}),state=diyFixture();state.scenes=[];state.diyLooks=[];await app.store.save(state);app.server.listen(3213,'127.0.0.1',()=>console.log('Isolated DIY pairing fixture: http://127.0.0.1:3213 (fake cloud, no light commands)'));
