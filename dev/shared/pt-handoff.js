/* pt-handoff:start. Shared: passing files between tools, and from the Share menu. Edit dev/shared/pt-handoff.js, then run `python3 dev/build.py stamp`. */
/* ================= passing files between tools, and from your gallery's Share menu (installed app only) ================= */
const HANDOFF={name:'pt-handoff',
  ok(){try{return window.top===window.self&&'caches' in window;}catch(e){return false;}},
  async put(files){const c=await caches.open(this.name);for(const k of await c.keys())await c.delete(k);let i=0;
    for(const f of files)await c.put(new Request(`handoff/${Date.now()}-${i++}`),new Response(f,{headers:{'content-type':f.type||'application/octet-stream','x-name':encodeURIComponent(f.name||'file')}}));},
  async take(){if(!this.ok()||!/[?&]handoff\b/.test(location.search))return[];const out=[];
    try{const c=await caches.open(this.name);for(const k of await c.keys()){const r=await c.match(k);if(r){const b=await r.blob();out.push(new File([b],decodeURIComponent(r.headers.get('x-name')||'file'),{type:b.type||r.headers.get('content-type')||''}));}await c.delete(k);}}catch(e){}
    try{history.replaceState(null,'',location.pathname+location.hash);}catch(e){}return out;},
  async send(files,page){try{await this.put(files);}catch(e){toast('Couldn’t pass it along. Save it and add it there instead.');return;}
    try{await Promise.race([flushAutosave(),new Promise(r=>setTimeout(r,1500))]);}catch(e){}location.href=page+'?handoff=1';}};
/* pt-handoff:end */
