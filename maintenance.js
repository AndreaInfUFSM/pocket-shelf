'use strict';
(()=>{
 const by=id=>document.getElementById(id);
 const show=(id,message)=>by(id).textContent=message;
 const status=msg=>show('status',msg);
 const report=msg=>show('updateReport',msg);
 const sw=navigator.serviceWorker;
 let registration,activating=false,verification=0;
 function callWorker(operation){
  return new Promise((resolve,reject)=>{
   const controller=sw?.controller;
   if(!controller)return reject(Error('Reopen the launcher online.'));
   const channel=new MessageChannel();
   const timer=setTimeout(()=>{channel.port1.close();reject(Error('No reply. Close all Shelf windows and reopen.'))},15000);
   channel.port1.onmessage=e=>{
    clearTimeout(timer);channel.port1.close();
    if(e.data.error)reject(Error(e.data.error));else resolve(e.data);
   };
   controller.postMessage(operation,[channel.port2]);
  });
 }
 async function verify(operation='inspect'){
  const current=++verification;
  status('Checking…');
  try{
   const {release,total,missing}=await callWorker(operation);
   if(current!==verification)return;
   const same=by('versionNumber').textContent===release;
   if(!same){
    status('Restart needed');show('cacheReport','A newer launcher is active. Reopen Pocket Shelf.');return;
   }
   by('repair').hidden=!missing.length;
   status(missing.length?'Offline incomplete':'Offline ready');
   show('cacheReport',missing.length?'Missing or invalid: '+missing.join(', '):
    total+' launcher files cached, including the PDF reader. Test imported apps separately.');
  }catch(err){
   if(current!==verification)return;
   status('Not verified');show('cacheReport',err.message);
  }
 }
 function offer(){
  by('upgrade').hidden=!registration?.waiting;
  if(registration?.waiting)report('Close other Shelf windows before restarting.');
 }
 function track(worker){
  if(!worker)return;
  worker.addEventListener('statechange',()=>{
   if(worker.state==='installed')setTimeout(offer,50);
   if(worker.state==='redundant'&&!registration.waiting){
    report('Update did not install. Check the connection and deployment.');
    if(!sw.controller)status('Setup failed');
   }
  });
 }
 async function setup(){
  if(!sw||location.protocol==='file:'){
   status('Requires HTTPS');show('cacheReport','Use HTTPS or localhost.');return;
  }
  sw.addEventListener('controllerchange',()=>{
   if(activating){location.reload();return}
   offer();verify();
  });
  try{
   registration=await sw.register('./sw.js',{updateViaCache:'none'});
   registration.addEventListener('updatefound',()=>track(registration.installing));
   track(registration.installing);offer();
   if(sw.controller)await verify();
   else{
    setTimeout(()=>{if(!sw.controller)status('Not verified')},15000);
    await sw.ready;
    if(sw.controller)await verify();
   }
  }catch{
   if(sw.controller)await verify();else status('Setup failed');
   report('Could not register updates. Reopen online.');
  }
 }
 by('checkUpdate').onclick=async()=>{
  if(!registration){report('Open the hosted launcher online first.');return}
  by('checkUpdate').disabled=true;report('Checking…');
  try{
   await registration.update();
   if(registration.waiting)offer();
   else report(registration.installing?'Downloading update…':'No update found.');
  }catch{report('Could not check. Reconnect and retry.')}
  finally{by('checkUpdate').disabled=false}
 };
 by('applyUpdate').onclick=()=>{
  if(!registration?.waiting){offer();return}
  activating=true;by('applyUpdate').disabled=true;
  registration.waiting.postMessage('activate');
  setTimeout(()=>{by('applyUpdate').disabled=false;report('If needed, close all Shelf windows and reopen.')},8000);
 };
 by('verify').onclick=()=>verify();
 by('repair').onclick=async()=>{
  if(registration?.waiting){offer();return}
  by('repair').disabled=true;
  await verify('repair');by('repair').disabled=false;
 };
 const storage=navigator.storage;
 function size(bytes){
  return bytes>=1073741824?(bytes/1073741824).toFixed(1)+' GB':(bytes/1048576).toFixed(1)+' MB';
 }
 async function storageInfo(note=''){
  const lines=[];
  try{
   const {usage,quota}=await storage.estimate();
   if(Number.isFinite(usage)&&quota)lines.push('Site usage: '+size(usage)+' of about '+size(quota)+'.');
  }catch{}
  try{
   const persistent=await storage.persisted();
   lines.push(persistent?'Persistent storage granted. Clearing site data still removes files.':'Standard storage. The browser can evict data.');
   by('persist').hidden=persistent||!storage.persist;
  }catch{lines.push('Storage protection status unavailable.')}
  show('storageReport',lines.join(' ')+' '+note);
 }
 by('persist').onclick=async()=>{
  try{await storageInfo(await storage.persist()?'':'Request declined by browser.')}
  catch{await storageInfo('Request unavailable.')}
 };
 by('settings').ontoggle=()=>{if(by('settings').open)storageInfo()};
 const message=msg=>show('backupReport',msg);
 const format='pocket-shelf-preferences-v1', max=8*1024*1024;
 const validId=id=>typeof id==='string'&&/^[a-z0-9._-]{1,64}$/.test(id);
 function validData(obj){
  return obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&JSON.stringify(obj).length<=131072;
 }
 function transaction(db,mode,action){
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('prefs',mode);
   tx.onabort=()=>reject(tx.error||Error('Aborted'));
   tx.oncomplete=()=>resolve();
   try{action(tx.objectStore('prefs'))}catch(err){tx.abort();reject(err)}
  });
 }
 by('backup').onclick=async()=>{
  try{
   const entries=[];
   await transaction(await openPrefs(),'readonly',store=>{
    const request=store.openCursor();
    request.onsuccess=()=>{
     const cursor=request.result;
     if(cursor){entries.push({id:cursor.key,data:cursor.value.data});cursor.continue()}
    };
   });
   if(!entries.length){message('No preferences saved yet.');return}
   const created=new Date().toISOString();
   const blob=new Blob([JSON.stringify({format,created,entries})],{type:'application/json'});
   if(blob.size>max)throw Error('Backup exceeds 8 MB.');
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);
   a.download='Shelf-preferences-'+created.replaceAll(':','-')+'.json';
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
   message('Export requested for '+entries.length+' app(s). Check Downloads.');
  }catch(err){message('Export failed. '+err.message)}
 };
 by('restore').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  try{
   if(file.size>max)throw Error('File exceeds 8 MB.');
   const {format:kind,entries}=JSON.parse(await file.text());
   const ids=new Set();
   if(kind!==format||!Array.isArray(entries)||!entries.length)throw Error('Not a preferences backup.');
   for(const row of entries){
    if(!validId(row?.id)||ids.has(row.id)||!validData(row.data))throw Error('Invalid or duplicate preference entry.');
    ids.add(row.id);
   }
   if(!confirm('Restore '+ids.size+' app(s): '+[...ids].slice(0,5).join(', ')+
    '? This replaces their saved preferences. Close other Shelf windows first. Only restore your own trusted backup.')){
    message('Restore cancelled.');return;
   }
   await transaction(await openPrefs(),'readwrite',store=>{
    for(const {id,data} of entries)store.put({data,allowed:[]},id);
   });
   message('Restored '+ids.size+' app(s). Approve the trusted ZIP when opening it again.');
  }catch(err){message('Restore failed. '+(err instanceof SyntaxError?'Invalid JSON.':err.message))}
 };
 setup();
})();
