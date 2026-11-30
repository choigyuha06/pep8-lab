const root=document.getElementById('workspace');
const key='pep8-layout-v1';
const defaults={code:12,trace:11,history:10,object:11,listing:11,cpu:11,input:12,output:13,terminal:12,memory:11};
let settings={fonts:{},heights:{},columns:[1.8,1,.88]};
try{const s=JSON.parse(localStorage.getItem(key));if(s&&typeof s==='object')settings={...settings,...s,fonts:s.fonts||{},heights:s.heights||{}};}catch{}
const save=()=>{try{localStorage.setItem(key,JSON.stringify(settings));}catch{}};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const grips=[];const panels=[['editor','Code / Trace / History',420],['object','Object Code',160],['listing','Listing / Symbols / Stack',200],['cpu','CPU',400],['io','Input / Output',382],['memory','Memory Dump',794]];
const css=document.createElement('style');document.head.append(css);
function applyFonts(){
 const f={};for(const k in defaults)f[k]=clamp(Number(settings.fonts[k])||defaults[k],8,28);
 const rule=(sel,k)=>`${sel}{font-size:${f[k]}px!important;line-height:${Math.ceil(f[k]*1.8)}px!important;}`;
 css.textContent=rule('#editor,#highlight,#gutter','code')+`#gutter{width:${Math.max(45,f.code*4)}px}`+
 rule('.trace-row,.trace-bytes,.trace-source','trace')+rule('.history-scroll table','history')+
 rule('#object','object')+rule('#listing,#symbols,#stack,.symbol-table td,.symbol-table th','listing')+
 rule('.cpu-pane .register-row>span,.cpu-pane .register-row input,.cpu-pane .register-row code,.cpu-pane .ir-row>span,.cpu-pane .ir-row code,.cpu-pane .flag,.cpu-pane .flag button,.cpu-pane .next-instruction','cpu')+
 rule('#stdin','input')+rule('#stdout','output')+rule('#terminalOutput,#terminalInput','terminal')+
 rule('.mem-byte,.mem-addr,.mem-ascii','memory')+
 `.cpu-pane .register-row,.cpu-pane .ir-row{height:auto;min-height:${Math.ceil(f.cpu*1.8)}px}.cpu-pane .register-row input,.cpu-pane .register-row code{height:auto}.mem-row{height:${Math.ceil(f.memory*1.8)+2}px;min-width:${f.memory*24}px}.mem-byte{height:auto}.mem-addr{width:${f.memory*4.5}px}.mem-ascii{width:${f.memory*5}px}.trace-bytes{width:${f.trace*6}px}`;
 const e=document.getElementById('editor');document.getElementById('gutter').scrollTop=e.scrollTop;document.getElementById('highlight').scrollTop=e.scrollTop;
}
const fixed=matchMedia('(min-width:1001px)');
// flex-basis 0 still reserves padding and borders, so ratios are stored for the remaining height only.
const chrome=q=>{const c=getComputedStyle(q);return parseFloat(c.paddingTop)+parseFloat(c.paddingBottom)+parseFloat(c.borderTopWidth)+parseFloat(c.borderBottomWidth);};
const paneId=el=>panels.find(([id])=>el.classList.contains(id+'-pane'))?.[0];
function applyLayout(){
 const c=Array.isArray(settings.columns)&&settings.columns.length===3?settings.columns:[1.8,1,.88];
 c.forEach((n,i)=>root.style.setProperty('--column-'+i,`${clamp(Number(n)||1,.2,8)}fr`));
 const extra=fixed.matches?clamp(Number(settings.extra)||0,0,4000):0; // height added below the window by the bottom grips
 document.documentElement.style.setProperty('--extra',extra+'px');document.documentElement.classList.toggle('grown',extra>0);
 // Wide screens: the page is fixed to the window and stored heights act as flex ratios within each column.
 for(const [id,,height] of panels){const p=document.querySelector('.'+id+'-pane'),h=Number(settings.heights[id])||height;if(fixed.matches){p.style.height='';p.style.flex=`${clamp(h,40,4000)} 1 0px`;}else{p.style.flex='';p.style.height=clamp(h,120,2000)+'px';}}
 for(const [g,p] of grips)g.setAttribute('aria-valuenow',Math.round(p.getBoundingClientRect().height));
 for(const h of document.querySelectorAll('.column-resizer'))h.setAttribute('aria-valuenow',Math.round(h.previousElementSibling.getBoundingClientRect().width));
}
const TOP=24; // px from the top of the window that scrolls up while dragging
// Column grips use the pointer travel (update). Panel grips instead pass follow(y), which puts the grip under the pointer's current position:
// the page scroll can change under the drag (auto-scroll, or the browser clamping it when the page gets shorter), so accumulated travel would drift.
// While a panel grip is held at the bottom edge (footer or below) the page grows and scrolls down.
function drag(handle,axis,getValue,update,done,follow,grow){
 handle.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();const start=axis==='x'?e.clientX:e.clientY,value=getValue?.();handle.setPointerCapture(e.pointerId);handle.classList.add('dragging');
 let last=start,timer=0;
 const edge=()=>innerHeight-(document.querySelector('footer')?.offsetHeight||0)-8;
 // While the page is scrolled, the grip cannot rise above floor(): the top edge, or the point where the page end would leave the window bottom.
 // A pointer above it parks the grip there and the page scrolls back up step by step (faster the farther the pointer is), shrinking the panel.
 const floor=()=>{if(scrollY<=0)return -Infinity;const r=handle.getBoundingClientRect(),below=document.documentElement.scrollHeight-scrollY-innerHeight;return Math.max(TOP,r.top+r.height/2-below);};
 const near=()=>last>=edge()||last<floor();
 const target=()=>Math.max(last,floor());
 const tick=()=>{timer=0;const before=scrollY,f=floor();
   if(last>=edge()){const step=clamp(Math.round((last-edge())/3),4,30),grown=grow(step);if(grown>0)scrollBy(0,grown);}
   else if(last<f)scrollBy(0,-clamp(Math.round((f-last)/3),4,30));
   else return;
   follow(target());if(scrollY!==before)timer=requestAnimationFrame(tick);};
 // A missed pointerup (focus loss, screenshot tools) must not leave the drag running, or plain hovering would keep resizing.
 const move=ev=>{if(!(ev.buttons&1))return end();
   if(!follow)return update(value,(axis==='x'?ev.clientX:ev.clientY)-start);
   last=ev.clientY;follow(target());if(!timer&&near())timer=requestAnimationFrame(tick);};
 const end=()=>{cancelAnimationFrame(timer);timer=0;handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',end);handle.removeEventListener('pointercancel',end);handle.removeEventListener('lostpointercapture',end);handle.classList.remove('dragging');done();};
 handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',end);handle.addEventListener('lostpointercapture',end);
 });
}
const dialog=document.createElement('dialog');dialog.className='appearance-dialog';dialog.setAttribute('aria-labelledby','appearanceTitle');dialog.innerHTML=`<form method="dialog"><button class="appearance-close" aria-label="설정 닫기">✕</button></form><h2 id="appearanceTitle">영역별 글자 크기</h2><label>영역 <select id="fontArea"></select></label><div class="font-adjust"><button type="button" id="fontMinus" aria-label="글자 작게">A−</button><input id="fontSize" type="number" min="8" max="28" aria-label="글자 크기"><span>px</span><button type="button" id="fontPlus" aria-label="글자 크게">A+</button></div><button id="fontReset" type="button">이 영역 기본 크기</button><p>각 영역에만 적용되며, 설정은 이 브라우저에 저장됩니다.</p>`;document.body.append(dialog);
const names={code:'Code',trace:'Trace',history:'History',object:'Object Code',listing:'Listing / Symbols / Stack',cpu:'CPU',input:'Input',output:'Output',terminal:'Terminal',memory:'Memory Dump'};
const select=dialog.querySelector('#fontArea'),input=dialog.querySelector('#fontSize');
for(const k in names)select.add(new Option(names[k],k));
function refresh(){input.value=settings.fonts[select.value]||defaults[select.value];}
function setFont(n){settings.fonts[select.value]=clamp(Number(n)||defaults[select.value],8,28);refresh();applyFonts();save();}
select.onchange=refresh;input.onchange=()=>setFont(input.value);input.oninput=()=>{if(input.value&&Number(input.value)>=8&&Number(input.value)<=28)setFont(input.value);};dialog.querySelector('#fontMinus').onclick=()=>setFont(Number(input.value)-1);dialog.querySelector('#fontPlus').onclick=()=>setFont(Number(input.value)+1);dialog.querySelector('#fontReset').onclick=()=>setFont(defaults[select.value]);
for(const [id,name,height] of panels){
 const p=document.querySelector('.'+id+'-pane');
 const head=p.querySelector('.pane-head');if(id==='cpu'){const body=document.createElement('div');body.className='cpu-body';for(const child of [...p.children])if(child!==head)body.append(child);p.append(body);}const b=document.createElement('button');b.className='font-settings';b.textContent='Aa';b.title=name+' 글자 크기';b.setAttribute('aria-label',b.title);head.append(b);
 b.onclick=()=>{select.value=id==='editor'?(document.querySelector('[data-view].active')?.dataset.view||'code'):id==='io'?(document.querySelector('[data-io].active')?.dataset.io==='terminal'?'terminal':'input'):id;refresh();dialog.showModal();};
 const grip=document.createElement('div');grip.className='panel-resizer';grip.tabIndex=0;grip.setAttribute('role','separator');grip.setAttribute('aria-orientation','horizontal');grip.setAttribute('aria-label',name+' 높이 조절');grip.title='위아래로 드래그 · 방향키로 조절 · 두 번 클릭하면 초기화';grip.setAttribute('aria-valuemin','120');grip.setAttribute('aria-valuemax','2000');grips.push([grip,p]);p.append(grip);
 const sibling=dir=>{let n=p[dir];while(n&&!n.classList.contains('pane'))n=n[dir];return n;};
 // Fixed layout: a grip trades height with every pane below it, scaled to keep their proportions.
 // Once those panes are at their minimum (or there are none, for the bottom pane), growing lengthens the page past the window so it scrolls;
 // shrinking removes that extra length first, then trades again (the bottom pane trades with the pane above).
 const snapshot=()=>{for(const q of p.parentElement.querySelectorAll(':scope>.pane')){const k=paneId(q);if(k)settings.heights[k]=q.getBoundingClientRect().height-chrome(q);}};
 const limit=others=>{const hs=others.map(n=>n.getBoundingClientRect().height),b=hs.reduce((x,y)=>x+y,0);return p.getBoundingClientRect().height+b-b*80/Math.min(...hs);};
 const trade=(h,others)=>{const a=p.getBoundingClientRect().height,hs=others.map(n=>n.getBoundingClientRect().height),b=hs.reduce((x,y)=>x+y,0),na=clamp(h,80,limit(others)),k=(a+b-na)/b;snapshot();settings.heights[id]=na-chrome(p);others.forEach((n,j)=>settings.heights[paneId(n)]=hs[j]*k-chrome(n));applyLayout();};
 const belowAll=()=>{const r=[];let n=p;while((n=n.nextElementSibling))if(n.classList.contains('pane'))r.push(n);return r;};
 const resize=h=>{if(fixed.matches){const below=sibling('nextElementSibling'),above=sibling('previousElementSibling');
   const others=below?belowAll():above?[above]:[];if(!others.length)return;
   const cur=()=>p.getBoundingClientRect().height,lengthen=d=>{snapshot();settings.extra=(Number(settings.extra)||0)+d;settings.heights[id]=cur()+d-chrome(p);applyLayout();};
   if(h>cur()){const max=below?Math.max(cur(),limit(others)):cur();if(below&&max>cur())trade(Math.min(h,max),others);if(h>max)lengthen(h-max);}
   else{const use=Math.max(h-cur(),-(Number(settings.extra)||0));if(use<0)lengthen(use);const rest=h-cur();if(rest<0)trade(cur()+rest,others);}}
  else{settings.heights[id]=clamp(h,120,2000);p.style.height=settings.heights[id]+'px';}grip.setAttribute('aria-valuenow',Math.round(p.getBoundingClientRect().height));};
 // Repeats because a shorter page can clamp the scroll and leave the grip short of the pointer; each pass closes the remaining gap.
 const follow=y=>{for(let i=0;i<4;i++){const r=grip.getBoundingClientRect(),d=y-(r.top+r.height/2);if(Math.abs(d)<.5)break;resize(p.getBoundingClientRect().height+d);}};
 drag(grip,'y',null,null,save,follow,step=>{const a=p.getBoundingClientRect().height;resize(a+step);return p.getBoundingClientRect().height-a;});
 grip.onkeydown=e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();resize(p.getBoundingClientRect().height+(e.key==='ArrowDown'?20:-20));save();}};
 grip.ondblclick=()=>{resize(height);save();};
}
const columns=[document.querySelector('.left-column'),document.querySelector('.middle-column'),document.querySelector('.memory-pane')];
for(let i=0;i<2;i++){
 const h=document.createElement('div');h.className='column-resizer col-'+i;h.tabIndex=0;h.setAttribute('role','separator');h.setAttribute('aria-orientation','vertical');h.setAttribute('aria-label',i===0?'Code 열 너비 조절':'CPU 열 너비 조절');h.title='좌우로 드래그 · 방향키로 조절';h.setAttribute('aria-valuemin','240');columns[i].after(h);
 const sizes=()=>columns.map(c=>c.getBoundingClientRect().width);
 // Every visible column is stored in the same unit; mixing units would rescale the untouched column and make the edge jump.
 const resize=(values,dx)=>{const s=[...values];const a=root.classList.contains('no-cpu')?0:i,b=i+1;const available=s[a]+s[b],first=clamp(s[a]+dx,240,available-240);s[a]=first;s[b]=available-first;const old=Array.isArray(settings.columns)&&settings.columns.length===3?settings.columns:[1.8,1,.88];settings.columns=s.map((w,j)=>w>0?w/300:old[j]);applyLayout();h.setAttribute('aria-valuenow',Math.round(first));};
 drag(h,'x',sizes,resize,save);h.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();resize(sizes(),e.key==='ArrowRight'?20:-20);save();}};
}
document.querySelector('[data-action="restoreLayout"]').addEventListener('click',()=>{settings={fonts:{},heights:{},columns:[1.8,1,.88]};applyLayout();applyFonts();save();});
applyLayout();applyFonts();
fixed.addEventListener('change',applyLayout);
