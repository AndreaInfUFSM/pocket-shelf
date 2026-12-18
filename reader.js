'use strict';
const ui=id=>document.getElementById(id),pages=ui('pages');
let documents=[],index=0,zoom=1,generation=0,loading,downloadURL,gesture;
function resetPages(){
 generation++;
 loading?.destroy().catch(()=>{});loading=null;
 if(downloadURL)URL.revokeObjectURL(downloadURL);
 downloadURL=null;
 pages.replaceChildren();setZoom(1);
}
function closeReader(){
 resetPages();documents=[];ui('reader').hidden=true;
 ui('viewer').inert=false;
}
ui('closeDoc').onclick=()=>{
 closeReader();
 if(history.state?.documentOpen)history.back();
};
window.addEventListener('message',e=>{
 const m=e.data,frame=document.querySelector('iframe');
 if(!frame||e.source!==frame.contentWindow||m?.type!=='shelf:pdf'||!ui('reader').hidden)return;
 if(!Array.isArray(m.files)||!m.files.length||m.files.length>100||
 !m.files.every(f=>typeof f?.name==='string'&&typeof f.url==='string'&&f.url.startsWith('data:application/pdf;base64,')))return;
 documents=m.files;
 history.pushState({documentOpen:true},'','#document');
 ui('viewer').inert=true;ui('reader').hidden=false;ui('closeDoc').focus();
 showDocument(Number.isInteger(m.index)&&documents[m.index]?m.index:0);
});
async function showDocument(i){
 if(!documents[i])return;
 resetPages();const token=generation,doc=documents[index=i];
 ui('prevDoc').disabled=i===0;ui('nextDoc').disabled=i===documents.length-1;
 ui('counter').textContent=(i+1)+' / '+documents.length;
 ui('docname').textContent=doc.name;
 pages.textContent='Opening…';
 try{
  const bytes=Uint8Array.from(atob(doc.url.split(',')[1]),c=>c.charCodeAt(0));
  downloadURL=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
  const pdfjs=await import('./pdf.min.mjs');
  if(token!==generation)return;
  pdfjs.GlobalWorkerOptions.workerSrc='./pdf.worker.min.mjs';
  loading=pdfjs.getDocument({data:bytes,isEvalSupported:false,useWasm:false});
  const pdf=await loading.promise;
  if(token!==generation)return;
  pages.replaceChildren();
  for(let n=1;n<=pdf.numPages;n++){
   const page=await pdf.getPage(n);
   if(token!==generation)return;
   const size=page.getViewport({scale:1});
   const viewport=page.getViewport({scale:Math.min(1500/size.width,2200/size.height)});
   const canvas=document.createElement('canvas');
   canvas.width=viewport.width;canvas.height=viewport.height;
   canvas.style.width=zoom*100+'%';pages.append(canvas);
   await page.render({canvas,viewport}).promise;
   if(token!==generation)return;
   page.cleanup();
  }
 }catch(e){if(token===generation)pages.textContent='Preview unavailable. Use Save to open this PDF separately.'}
}
ui('saveDoc').onclick=()=>{
 if(!downloadURL)return;
 const link=document.createElement('a');link.href=downloadURL;
 link.download=documents[index].name.replace(/\.pdf$/i,'')+'.pdf';link.click();
};
ui('prevDoc').onclick=()=>showDocument(index-1);
ui('nextDoc').onclick=()=>showDocument(index+1);
function setZoom(value){
 const old=zoom;zoom=Math.max(1,Math.min(4,value));
 const y=pages.scrollTop,x=pages.scrollLeft;
 for(const c of pages.querySelectorAll('canvas'))c.style.width=zoom*100+'%';
 pages.style.touchAction=zoom===1?'pan-y':'pan-x pan-y';
 pages.scrollTop=(y+pages.clientHeight/2)*zoom/old-pages.clientHeight/2;
 pages.scrollLeft=(x+pages.clientWidth/2)*zoom/old-pages.clientWidth/2;
}
ui('less').onclick=()=>setZoom(zoom-.5);
ui('more').onclick=()=>setZoom(zoom+.5);
ui('scale').onclick=()=>setZoom(1);
const distance=([a,b])=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
pages.ontouchstart=e=>{
 const t=e.touches;
 gesture=t.length===2?{ratio:zoom/Math.max(1,distance(t))}:{x:t[0].clientX,y:t[0].clientY};
};
pages.addEventListener('touchmove',e=>{
 if(e.touches.length===2&&gesture?.ratio){
  if(e.cancelable)e.preventDefault();setZoom(gesture.ratio*distance(e.touches));
 }
},{passive:false});
pages.ontouchcancel=()=>gesture=null;
pages.ontouchend=e=>{
 if(gesture&&!gesture.ratio&&zoom===1){
  const t=e.changedTouches[0],dx=t.clientX-gesture.x;
  if(Math.abs(dx)>55&&Math.abs(dx)>2*Math.abs(t.clientY-gesture.y))showDocument(index-Math.sign(dx));
 }
 gesture=null;
};
window.addEventListener('keydown',e=>{
 if(ui('reader').hidden)return;
 if(e.key==='Escape')ui('closeDoc').click();
 if(e.key==='ArrowRight')showDocument(index+1);
 if(e.key==='ArrowLeft')showDocument(index-1);
});
