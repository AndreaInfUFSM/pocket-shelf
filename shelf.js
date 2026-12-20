'use strict';
const el=id=>document.getElementById(id);
const say=s=>el('notice').textContent=s;
const db=new Promise((resolve,reject)=>{
 const r=indexedDB.open('pocket-shelf-v1',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('apps',{keyPath:'name'});
 r.onerror=()=>reject(r.error);
 r.onsuccess=()=>resolve(r.result);
});
async function store(method,arg){
 const d=await db;
 return new Promise((resolve,reject)=>{
  const t=d.transaction('apps',method==='getAll'||method==='get'?'readonly':'readwrite');
  const s=t.objectStore('apps'),r=method==='getAll'?s.getAll():s[method](arg);
  t.oncomplete=()=>resolve(r.result);
  t.onabort=()=>reject(t.error);
 });
}
function fail(e){say('Could not access local storage. Check available space and browser settings. '+e.message)}
async function refresh(){
 const rows=await store('getAll'),list=el('list');
 list.replaceChildren();
 if(!rows.length)list.textContent='Your shelf is empty.';
 rows.sort((a,b)=>(b.imported||0)-(a.imported||0));
 for(const row of rows){
  const label=row.title||row.name.replace(/\.html?$/i,'');
  const tile=document.createElement('article'),open=document.createElement('button'),meta=document.createElement('small'),remove=document.createElement('button');
  const title=document.createElement('span'),action=document.createElement('span');
  const more=document.createElement('button'),options=document.createElement('div');
  const suffix=row.title?.match(/ (\d+\.\d+\.\d+[.\w-]*)$/)?.[1];
  title.textContent=suffix?label.slice(0,-suffix.length-1):label;
  const info=document.createElement('small');
  info.textContent=[suffix,row.hash?.slice(0,10)].filter(Boolean).join(' · ');
  if(info.textContent)title.append(info);
  open.className='launch';action.className='openLabel';action.textContent='Open';
  open.append(title,action);
  open.onclick=()=>{collapse();launch(row).catch(fail)};
  options.className='appOptions';options.id='options-'+list.childElementCount;
  options.hidden=true;
  more.className='more';more.textContent='•••';
  more.setAttribute('aria-label','More options for '+label);
  more.setAttribute('aria-expanded','false');
  more.setAttribute('aria-controls',options.id);
  function collapse(){
   options.hidden=true;more.setAttribute('aria-expanded','false');
  }
  more.onclick=()=>{
   if(!options.hidden){collapse();return}
   list.querySelector('.more[aria-expanded=true]')?.click();
   options.hidden=false;more.setAttribute('aria-expanded','true');
  };
  tile.onkeydown=e=>{
   if(e.key==='Escape'&&!options.hidden){collapse();more.focus()}
  };
  meta.textContent=Math.ceil(row.size/1024)+' KB';
  remove.textContent='Remove from shelf';
  remove.onclick=async()=>{
   collapse();more.focus();
   if(!confirm('Remove '+label+' '+(row.hash?.slice(0,10)||'')+' from this device? Your original file and saved preferences will stay intact.'))return;
   try{await store('delete',row.name);await refresh();say('Removed from shelf.')}catch(e){fail(e)}
  };
  options.append(meta,remove);
  tile.append(open,more,options);list.append(tile);
 }
}
el('picker').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value='';
 let count=0,duplicates=0,repaired=0;
 el('picker').disabled=true;
 try{
  for(const f of files){
   check(/\.(html?|zip|shelf)$/i.test(f.name)&&f.size,'Choose a ZIP, .shelf or HTML file.');
   say('Importing '+f.name+'…');
   const row=await packageRow(f);
   const previous=await store('get',row.name);
   if(previous){
    if(row.appId&&!previous.appId){
     await store('put',{...previous,appId:row.appId});repaired++;
    }else duplicates++;
    continue;
   }
   await store('add',{...row,imported:Date.now()});count++;
  }
  say([count&&count+' saved',duplicates&&duplicates+' already on shelf',repaired&&repaired+' upgraded for preferences'].filter(Boolean).join(' · '));
 }catch(err){say('Import stopped: '+err.message)}
 finally{el('picker').disabled=false;await refresh().catch(fail)}
};
// The host binds access to the active frame and approved package fingerprint.
// Keep this database separate from v1 apps so upgrades do not block open tabs.
let prefsDB, activePrefs;
function openPrefs(){
 prefsDB ??= new Promise((resolve,reject)=>{
  const r=indexedDB.open('pocket-shelf-preferences',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('prefs');
  r.onsuccess=()=>resolve(r.result);
  r.onerror=()=>reject(r.error);
 });
 return prefsDB;
}
function preferenceStore(key, value){
 return openPrefs().then(db=>new Promise((resolve,reject)=>{
  const read=value===undefined;
  const tx=db.transaction('prefs',read?'readonly':'readwrite');
  const store=tx.objectStore('prefs');
  const r=read?store.get(key):store.put(value,key);
  tx.oncomplete=()=>resolve(r.result);
  tx.onabort=()=>reject(tx.error);
 }));
}
async function settings(row,frame){
 if(!row.appId||!row.hash)return '';
 try{
  const key=row.appId;
  const record=await preferenceStore(key);
  if(record && !record.allowed.includes(row.hash)){
   if(!confirm(row.title+' ('+row.hash.slice(0,10)+') requests saved preferences for '+key+
    '. Only approve a trusted update. Cancel opens without saved preferences.'))return '';
   record.allowed.push(row.hash);
   await preferenceStore(key,record);
  }
  const state=record||{allowed:[row.hash],data:{}};
  if(!record)await preferenceStore(key,state);
  frame.prefSession={frame,key,state};
  const json=JSON.stringify(state.data).replaceAll('<','\\u003c');
  return '<script id="shelfPrefs">window.pocketState=JSON.parse('+JSON.stringify(json)+')</script>';
 }catch{alert('Device storage unavailable. Changes in this session will not save automatically.');return ''}
}
window.addEventListener('message',async e=>{
 const session=activePrefs;
 if(!session||e.source!==session.frame.contentWindow||e.data?.type!=='shelf:save')return;
 try{
  const text=JSON.stringify(e.data.data);
  check(text.length<=131072 && text.startsWith('{'),'Invalid preferences');
  session.state.data=JSON.parse(text);
  await preferenceStore(session.key,session.state);
 }catch{
  if(activePrefs===session)e.source.postMessage({type:'shelf:saveError'},'*');
 }
});
async function launch(row){
 const html=await expand(row);
 if(!el('viewer').hidden)return;
 const frame=document.createElement('iframe');
 frame.title=row.name;
 frame.setAttribute('sandbox','allow-scripts allow-downloads allow-modals allow-popups allow-popups-to-escape-sandbox');
 frame.referrerPolicy='no-referrer';
 const policy="default-src 'none'; script-src 'unsafe-inline' blob: data:; style-src 'unsafe-inline' data:; img-src data: blob:; font-src data: blob:; media-src data: blob:; base-uri 'none'; form-action 'none'";
 const init=await settings(row,frame);
 if(!el('viewer').hidden)return;
 activePrefs=frame.prefSession;
 frame.srcdoc='<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="'+policy+'">'+"<script>window.pocketReader=true</script>"+init+html.replace(/^\s*<!doctype html>/i,'');
 el('caption').textContent=(row.title||row.name)+(row.hash?' · '+row.hash.slice(0,10):'');
 document.querySelector('main').hidden=true;

 history.pushState({reading:true},'','#open');
 el('viewer').hidden=false;el('viewer').append(frame);
}
function returnHome(){
 activePrefs=null;
 closeReader();
 document.querySelector('iframe')?.remove();
 el('viewer').hidden=true;document.querySelector('main').hidden=false;say('');
}
el('back').onclick=()=>{
 returnHome();
 if(history.state?.reading)history.back();
};
window.onpopstate=e=>{
 if(!el('reader').hidden)closeReader();
 else if(!e.state?.reading)returnHome();
};
let promptEvent;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;el('install').hidden=false});
el('install').onclick=()=>{promptEvent.prompt();el('install').hidden=true};
refresh().catch(fail);
const limit=64*1024*1024;
function check(ok,msg='Invalid ZIP structure'){if(!ok)throw Error(msg)}
const crcTable=Uint32Array.from({length:256},(_,v)=>{
 for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0);
 return v;
});
function crc(bytes){
 let v=-1;
 for(const x of bytes)v=(v>>>8)^crcTable[(v^x)&255];
 return (~v)>>>0;
}
async function unpack(buffer){
 const view=new DataView(buffer),u=i=>view.getUint16(i,true),v=i=>view.getUint32(i,true);
 const text=new TextDecoder('utf-8',{fatal:true}),files=new Map();
 let end=buffer.byteLength-22;
 while(end>=0&&(v(end)!==0x06054b50||end+22+u(end+20)!==buffer.byteLength))end--;
 check(end>=0&&!u(end+4)&&!u(end+6)&&u(end+8)===u(end+10));
 let pos=v(end+16),total=0;
 check(u(end+10)<=256&&pos+v(end+12)===end);
 for(let i=0;i<u(end+10);i++){
  check(v(pos)===0x02014b50);
  const method=u(pos+10),size=v(pos+24),compressed=v(pos+20),local=v(pos+42);
  check(!(u(pos+8)&1)&&[0,8].includes(method),'Use an unencrypted ZIP with Store or Deflate compression.');
  check((total+=size)<=limit,'Expanded package exceeds 64 MiB.');
  const name=text.decode(new Uint8Array(buffer,pos+46,u(pos+28)));
  check(name&&!/[\\:\x00-\x1f]/.test(name)&&!name.startsWith('/')&&!name.split('/').some(x=>x==='.'||x==='..')&&!files.has(name),'Duplicate or unsafe ZIP path.');
  check(v(local)===0x04034b50&&u(local+8)===method&&text.decode(new Uint8Array(buffer,local+30,u(local+26)))===name);
  const start=local+30+u(local+26)+u(local+28);
  check(start+compressed<=v(end+16));
  let data=new Uint8Array(buffer,start,compressed);
  if(method===8){
   const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
   const reader=stream.getReader();let offset=0;data=new Uint8Array(size);
   while(true){
    const {done,value}=await reader.read();if(done)break;
    if(offset+value.length>size){await reader.cancel();throw Error('Invalid expanded size')}
    data.set(value,offset);offset+=value.length;
   }
   check(offset===size);
  }
  check(data.length===size&&crc(data)===v(pos+16),'Damaged ZIP entry: '+name);
  if(!name.endsWith('/'))files.set(name,data);
  pos+=46+u(pos+28)+u(pos+30)+u(pos+32);
 }
 check(pos===end&&files.has('index.html'),'Package needs index.html at the ZIP root.');
 const html=text.decode(files.get('index.html'));files.delete('index.html');
 const manifest=files.has('package.json')?JSON.parse(text.decode(files.get('package.json'))):null;
 if(manifest)check(/^[\w .-]{1,45}$/.test(manifest.name||'')&&/^[\w.-]{1,32}$/.test(manifest.version||''),'Check package name and version.');
 const assets=new Map();let budget=0;
 for(const [,path] of html.matchAll(/\{\{asset:([^{}]+)\}\}/g)){
  check(files.has(path),'Missing asset: '+path);
  const data=files.get(path);
  check((budget+=data.length)<=limit,'Too many embedded assets.');
  if(!assets.has(path)){
   const type=({pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',csv:'text/csv',css:'text/css',js:'text/javascript'})[path.split('.').pop().toLowerCase()]||'application/octet-stream';
   assets.set(path,new Blob([data],{type}));
  }
 }
 const appId=manifest?.app_id;
 if(appId!==undefined)check(typeof appId==='string'&&/^[a-z0-9._-]{1,64}$/.test(appId),'Invalid application ID');
 return {html,assets,appId,title:manifest?manifest.name+' '+manifest.version:null};
}
async function expand(row){
 if(!row.assets?.size)return row.html;
 const urls=new Map();
 for(const [path,blob] of row.assets){
  const data=new Uint8Array(await blob.arrayBuffer());let b64='';
  for(let i=0;i<data.length;i+=24576)b64+=btoa(String.fromCharCode(...data.subarray(i,i+24576)));
  urls.set(path,'data:'+blob.type+';base64,'+b64);
 }
 return row.html.replace(/\{\{asset:([^{}]+)\}\}/g,(_,path)=>urls.get(path));
}
async function packageRow(f){
 check(f.size<=limit,'File exceeds 64 MiB.');
 const buf=await f.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),n=>n.toString(16).padStart(2,'0')).join('');
 const pkg=/\.(zip|shelf)$/i.test(f.name)?await unpack(buf):{html:new TextDecoder().decode(buf)};
 return {...pkg,name:'sha256:'+hash,hash,size:f.size,title:pkg.title||f.name.replace(/\.(zip|shelf|html?)$/i,'')};
}
