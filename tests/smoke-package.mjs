import path from 'node:path';
import {pathToFileURL} from 'node:url';
const directory=path.resolve(process.argv[2]),{createApp}=await import(pathToFileURL(path.join(directory,'server.mjs')).href);
const app=await createApp({dataDirectory:path.join(directory,'qa-data')});
await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${app.server.address().port}`;
try{
  for(const asset of ['/','/app.mjs','/spaces.mjs','/engine.mjs','/runtime.mjs','/updates.mjs','/setup.mjs','/setup-model.mjs','/setup.css','/style.css','/accessibility.css','/brand.css','/android.css','/icon.svg','/kodee-logo.svg','/api/state']){
    const response=await fetch(base+asset);if(!response.ok)throw Error(`Packaged asset missing: ${asset}`);
    if(asset==='/api/state'){const state=await response.json();if(!state.lights[0].reversed||state.lights[1].reversed||state.photos.length)throw Error('Package did not start from clean demo defaults.');}
  }
  console.log('Extracted ZIP starts successfully; all app assets load and clean demo defaults are correct.');
}finally{await app.close();}
