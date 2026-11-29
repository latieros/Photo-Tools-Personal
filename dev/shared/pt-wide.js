/* pt-wide:start. Shared: wide screens: settings on both sides of the picture. Edit dev/shared/pt-wide.js, then run `python3 dev/build.py stamp`. */
const ptMoves=[];
function ptMove(el,parent,before){if(!el||!parent)return;ptMoves.push({el,p:el.parentNode,n:el.nextSibling});parent.insertBefore(el,before||null);}
function ptUnmove(){while(ptMoves.length){const m=ptMoves.pop();m.p.insertBefore(m.el,m.n);}}
/* everything in the settings panel before the section called firstRight moves to a second panel on the left */
function ptSplit(panel,firstRight){if(!panel)return;let left=document.querySelector('.pt-left');
  if(isWide()){if(!left){left=document.createElement('aside');left.className=panel.className+' pt-left';left.setAttribute('aria-label','Settings');left.id='';panel.before(left);}
    for(const el of[...panel.children]){const f=el.querySelector&&(el.querySelector('.fold')||el.querySelector(':scope>h2'));if(f&&f.firstChild.textContent.trim()===firstRight)break;left.append(el);}}
  else if(left){panel.prepend(...left.children);left.remove();}}
/* o: {panel, key, open:[sections open the first time], firstRight, fold(panel), wide(), narrow()} */
function ptWide(o){globalThis.ptKey=o.key||'';const p=o.panel;const apply=()=>{
  if(isWide()&&!apply.loaded){apply.loaded=true;let v=null;try{v=JSON.parse(localStorage.getItem(o.key)||'null');}catch(e){}(Array.isArray(v)?v:o.open||[]).forEach(n=>openSecs.add(n));}
  if(isWide()&&p&&!p.querySelector('.fsec'))(o.fold||(x=>foldSections(x,'h4.fhead')))(p);
  ptUnmove();if(o.firstRight)ptSplit(p,o.firstRight);if(isWide()&&o.wide)o.wide();if(!isWide()&&o.narrow)o.narrow();};
  apply();wideMQ.addEventListener('change',apply);return apply;}
function keepOpen(){if(isWide()&&globalThis.ptKey)try{localStorage.setItem(globalThis.ptKey,JSON.stringify([...openSecs]));}catch(e){}}
/* pt-wide:end */
