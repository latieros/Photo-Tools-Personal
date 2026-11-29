/* pt-undo:start. Shared: undo and redo. Edit dev/shared/pt-undo.js, then run `python3 dev/build.py stamp`. */
/* Each tool hands over two things: get() gives its project, set(project) puts one back and redraws. Every change is noted (from the
   tool's save()); changes close together, like dragging a slider or typing, become one step. The buttons sit next to the tool's name,
   with Ctrl+Z / Ctrl+Shift+Z (or Ctrl+Y) as shortcuts; inside a text box those keys keep undoing the typing instead.
   The project is kept as text. Pictures, videos and other objects that aren't plain data are kept by reference, so undo puts the very
   same ones back rather than copies. */
const PTUNDO=(()=>{
  const MAX=80,refs=[],ids=new Map();let get=null,set=null,snap=null,past=[],future=[],busy=false,timer=0,first=0,bU=null,bR=null;
  const enc=v=>JSON.stringify(v,(k,x)=>{if(typeof x==='function')return undefined;
    if(x&&typeof x==='object'&&!Array.isArray(x)){const pr=Object.getPrototypeOf(x);if(pr!==Object.prototype&&pr!==null){let i=ids.get(x);if(i===undefined){i=refs.length;refs.push(x);ids.set(x,i);}return{__ptref:i};}}return x;});
  const dec=s=>JSON.parse(s,(k,x)=>x&&typeof x==='object'&&typeof x.__ptref==='number'&&Object.keys(x).length===1?refs[x.__ptref]:x);
  function bar(){if(bU)bU.disabled=!past.length&&!timer;if(bR)bR.disabled=!future.length;}
  function commit(){clearTimeout(timer);timer=0;first=0;if(!get||busy){bar();return;}let now;try{now=get();}catch(e){bar();return;}
    if(now!==snap){past.push(snap);if(past.length>MAX)past.shift();future=[];snap=now;}bar();}
  /* a change happened: it becomes a step once things go quiet for a moment (or after 1.5 seconds of constant change) */
  function note(){if(!get||busy)return;const t=performance.now();if(!first)first=t;clearTimeout(timer);timer=t-first>1500?(commit(),0):setTimeout(commit,400);bar();}
  function go(from,to){commit();if(!from.length)return;to.push(snap);snap=from.pop();busy=true;try{set(dec(snap));}catch(e){console.warn('undo',e);}finally{busy=false;}
    clearTimeout(timer);timer=0;first=0;bar();}
  const undo=()=>go(past,future),redo=()=>go(future,past);
  function buttons(){if(document.getElementById('ptUndo'))return;
    if(!document.getElementById('pt-undo-css')){const st=document.createElement('style');st.id='pt-undo-css';
      st.textContent='.pt-undo{display:inline-flex;gap:4px;align-self:center;flex:none}.pt-undo button{display:inline-grid;place-items:center;width:34px;height:34px;min-width:0;padding:0;margin:0;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--ink);cursor:pointer;box-shadow:none;line-height:0}'+
        '.pt-undo button:hover:not(:disabled){border-color:var(--accent);color:var(--accent)}.pt-undo button:disabled{opacity:.35;cursor:default}.pt-undo button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.pt-undo svg{width:17px;height:17px;display:block}';
      document.head.append(st);}
    const ic=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    const mk=(id,label,keys,d,fn)=>{const b=document.createElement('button');b.type='button';b.id=id;b.title=`${label} (${keys})`;b.setAttribute('aria-label',label);b.innerHTML=ic(d);b.onclick=fn;return b;};
    const mac=/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent),c=mac?'⌘':'Ctrl+';
    const w=document.createElement('div');w.className='pt-undo';w.setAttribute('role','group');w.setAttribute('aria-label','Undo and redo');
    bU=mk('ptUndo','Undo',c+'Z','M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',undo);bR=mk('ptRedo','Redo',mac?'⌘⇧Z':'Ctrl+Shift+Z','M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13',redo);w.append(bU,bR);
    const hd=document.querySelector('header'),nav=hd&&hd.querySelector('nav.switch');if(nav)nav.after(w);else if(hd)hd.append(w);bar();}
  document.addEventListener('keydown',e=>{if(!get||!(e.ctrlKey||e.metaKey)||e.altKey)return;const k=(e.key||'').toLowerCase();if(k!=='z'&&k!=='y')return;
    const t=e.target;if(t&&(t.isContentEditable||/^(TEXTAREA|SELECT)$/.test(t.tagName)||(t.tagName==='INPUT'&&!/^(range|checkbox|radio|button|color|file)$/.test(t.type))))return;
    e.preventDefault();if(k==='y'||e.shiftKey)redo();else undo();});
  /* o: {get, set}. Call once the tool has loaded your saved work, so the first step starts from there */
  function init(o){get=()=>enc(o.get());set=o.set;snap=get();past=[];future=[];buttons();}
  return{init,note,undo,redo,commit};})();
/* pt-undo:end */
