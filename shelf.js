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
 for(const row of rows){
  const tile=document.createElement('article'),open=document.createElement('button'),meta=document.createElement('small'),remove=document.createElement('button');
  open.textContent=row.name.replace(/\.html?$/i,'');
  meta.textContent=Math.ceil(row.size/1024)+' KB · Open →';
  open.append(meta);
  open.onclick=()=>launch(row);
  remove.textContent='Remove';
  remove.onclick=async()=>{if(confirm('Remove '+row.name+' from this device?'))try{await store('delete',row.name);await refresh();say('Removed.')}catch(e){fail(e)}};
  tile.append(open,remove);list.append(tile);
 }
}
el('picker').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value='';
 let count=0;
 try{
  for(const f of files){
   if(!/\.html?$/i.test(f.name)||!f.size)continue;
   if(await store('get',f.name)&&!confirm('Replace the saved copy of '+f.name+'?'))continue;
   await store('put',{name:f.name,size:f.size,html:await f.text()});count++;
  }
  say(count+' saved on this device.');await refresh();
 }catch(err){fail(err);refresh().catch(fail)}
};
function launch(row){
 const frame=document.createElement('iframe');
 frame.title=row.name;
 frame.setAttribute('sandbox','allow-scripts allow-downloads allow-modals allow-popups allow-popups-to-escape-sandbox');
 frame.referrerPolicy='no-referrer';
 const policy="default-src 'none'; script-src 'unsafe-inline' blob: data:; style-src 'unsafe-inline' data:; img-src data: blob:; font-src data: blob:; media-src data: blob:; base-uri 'none'; form-action 'none'";
 frame.srcdoc='<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="'+policy+'">'+row.html.replace(/^\s*<!doctype html>/i,'');
 el('caption').textContent=row.name;
 document.querySelector('main').hidden=true;
 el('viewer').hidden=false;el('viewer').append(frame);
 history.pushState({reading:true},'','#open');
}
el('back').onclick=()=>history.back();
window.onpopstate=()=>{
 const frame=document.querySelector('iframe');
 if(frame){frame.remove();el('viewer').hidden=true;document.querySelector('main').hidden=false;say('')}
};
let promptEvent;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;el('install').hidden=false});
el('install').onclick=()=>{promptEvent.prompt();el('install').hidden=true};
refresh().catch(fail);
if('serviceWorker' in navigator && location.protocol!=='file:'){
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>el('status').textContent='Offline ready').catch(()=>el('status').textContent='Offline setup failed');
}else el('status').textContent='Requires HTTPS';
