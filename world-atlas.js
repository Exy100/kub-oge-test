// Coordinates on the illustrated 1200 × 675 world sheet, independent of island scene coordinates.
const places = {
  'island.computer-in-danger': {x:911,y:300,width:156,height:110,icon:'M4 5h16v14H4z M8 9h8v6H8z M2 9h2m16 0h2M2 15h2m16 0h2'},
  'island.dreamers': {x:95,y:578,width:153,height:116,icon:'M5 21V10l7-6 7 6v11h-4V11l-3-3-3 3v10z'},
  'island.turtle': {x:219,y:444,width:151,height:119,icon:'M3 15c0-5 3-8 8-8s8 4 8 8zm3 0-2 4m10-4 2 4m3-7 2-2 2 1-1 3-3 1M7 12l3-3 4 1 2 3'},
  'island.processor-lab': {x:366,y:584,width:158,height:112,icon:'M6 6h12v12H6z M9 9h6v6H9z M9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3'},
  'island.data-forge': {x:548,y:505,width:163,height:124,icon:'M2 9h20l-4 5h-5v3l4 3H7l3-3v-3H7z M12 6l2-3'},
  'island.meteor-meadow': {x:783,y:457,width:168,height:134,icon:'M4 18l4-9 2 5 8-12-2 14 5-4-3 7-9 2z M10 17l5-8'},
  'island.three-arches': {x:948,y:566,width:144,height:102,icon:'M2 20v-9q3-6 6 0v9-11q4-9 8 0v11-9q3-6 6 0v9'},
  'island.discovery-garden': {x:1102,y:421,width:150,height:126,icon:'M12 21V9m0 7Q3 17 3 9q7 0 9 7zm0-3q0-8 9-9 0 8-9 9z'},
  'island.master-x': {x:624,y:343,width:129,height:94,icon:'M4 4l16 16m-2-17-4 4 3 3 4-4q1 8-6 7L6 22l-3-3 9-9q-2-6 6-7z'},
};
const routes = [
  ['island.dreamers','island.turtle'], ['island.turtle','island.processor-lab'],
  ['island.processor-lab','island.data-forge'], ['island.data-forge','island.meteor-meadow'],
  ['island.three-arches','island.meteor-meadow','one-way'], ['island.three-arches','island.discovery-garden'],
  ['island.meteor-meadow','island.master-x'], ['island.meteor-meadow','island.computer-in-danger'],
  ['island.computer-in-danger','island.three-arches'],
];
const width=1200, height=675, storageKey='kub.world-atlas.visits.v1';
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

// Each island has its own key so two tabs can discover different places concurrently.
function readVisits() {
  try {return Object.keys(places).filter(id=>localStorage.getItem(storageKey+'.'+id)==='1')}
  catch {return []}
}

export function createWorldAtlas(dialog,locations){
  const find=s=>dialog.querySelector(s),viewport=find('.atlas-viewport'),sheet=find('.atlas-sheet');
  const markers=find('.atlas-markers'),name=find('.atlas-name'),exits=find('.atlas-exits');
  const visited=new Set(readVisits()),names=new Map(locations.map(l=>[l.id,l.name]));
  const fresh=new Set();
  let current,zoom=1,panX=0,panY=0,drag=null;
  function visit(id){
    current=id;
    if(!places[id] || visited.has(id))return;
    visited.add(id);fresh.add(id);
    try{localStorage.setItem(storageKey+'.'+id,'1')}catch{}
  }
  function layout(){
    const w=viewport.clientWidth,h=viewport.clientHeight;
    if(!w || !h)return;
    const scale=Math.min(w/width,h/height)*zoom;
    const sw=width*scale,sh=height*scale;
    const limitX=Math.max(0,(sw-w)/2),limitY=Math.max(0,(sh-h)/2);
    panX=clamp(panX,-limitX,limitX);panY=clamp(panY,-limitY,limitY);
    sheet.style.width=sw+'px';sheet.style.height=sh+'px';
    sheet.style.left=((w-sw)/2+panX)+'px';sheet.style.top=((h-sh)/2+panY)+'px';
    find('[data-zoom="in"]').disabled=zoom>=3;
    find('[data-zoom="out"]').disabled=zoom<=1;
  }
  function centerOn(id){
    const p=places[id];
    panX=(.5-p.x/width)*sheet.clientWidth;
    panY=(.5-p.y/height)*sheet.clientHeight;
    layout();
  }
  function select(id){
    name.textContent=names.get(id);
    find('.atlas-status').textContent=id===current?'Вы здесь':'Посещённая локация';
    exits.replaceChildren();
    for(const [a,b,direction] of routes){
      const dest=a===id?b:b===id && direction!=='one-way'?a:null;
      if(!dest || !visited.has(dest))continue;
      const button=document.createElement('button');button.type='button';button.textContent=names.get(dest);
      button.onclick=()=>{select(dest);centerOn(dest);markers.querySelector('[aria-pressed="true"]').focus({preventScroll:true})};
      exits.append(button);
    }
    if(!exits.childElementCount)exits.textContent='Пока не открыты';
    for(const button of markers.children)button.setAttribute('aria-pressed',String(button.dataset.place===id));
  }
  function render(){
    const islands=find('.atlas-islands');
    islands.replaceChildren();
    let links='';
    for(const [a,b] of routes){
      if(!visited.has(a) || !visited.has(b))continue;
      const from=places[a],to=places[b],mid=(from.x+to.x)/2;
      links+='M'+from.x+' '+from.y+'C'+mid+' '+from.y+' '+mid+' '+to.y+' '+to.x+' '+to.y;
    }
    find('.atlas-routes').setAttribute('d',links);
    markers.replaceChildren();
    for(const [id,p] of Object.entries(places)){
      if(!visited.has(id))continue;
      const island=document.createElementNS('http://www.w3.org/2000/svg','image');
      island.dataset.island=id;
      island.setAttribute('href','assets/atlas/'+id.slice('island.'.length)+'.webp');
      island.setAttribute('x',p.x-p.width/2);
      island.setAttribute('y',p.y-p.height/2);
      island.setAttribute('width',p.width);
      island.setAttribute('height',p.height);
      island.setAttribute('preserveAspectRatio','none');
      islands.append(island);
      const button=document.createElement('button');
      button.type='button';button.dataset.place=id;button.className='atlas-pin';
      if(fresh.has(id))button.classList.add('atlas-new');
      button.style.left=(p.x/width*100)+'%';button.style.top=((p.y+p.height*.24)/height*100)+'%';
      button.setAttribute('aria-label',names.get(id)+(id===current?' · Вы здесь':''));
      if(id===current)button.setAttribute('aria-current','location');
      button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+p.icon+'"/></svg><span></span>';
      button.lastElementChild.textContent=names.get(id);
      button.onclick=()=>select(id);
      button.onfocus=()=>{if(button.matches(':focus-visible'))centerOn(id)};
      markers.append(button);
    }
    fresh.clear();select(current);
  }
  function zoomAt(factor,x=0,y=0){
    const next=clamp(zoom*factor,1,3),ratio=next/zoom;
    panX=x+(panX-x)*ratio;panY=y+(panY-y)*ratio;zoom=next;layout();
  }
  find('[data-zoom="in"]').onclick=()=>zoomAt(1.5);
  find('[data-zoom="out"]').onclick=()=>zoomAt(1/1.5);
  find('.atlas-locate').onclick=()=>{
    select(current);
    if(zoom===1)zoomAt(1.5);
    centerOn(current);
  };
  viewport.onwheel=e=>{
    e.preventDefault();
    const r=viewport.getBoundingClientRect();
    zoomAt(e.deltaY<0?1.2:1/1.2,e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
  };
  viewport.onpointerdown=e=>{
    if(e.button!==0 || e.target.closest('button') || drag)return;
    viewport.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX-panX,y:e.clientY-panY};
  };
  viewport.onpointermove=e=>{
    if(drag?.id===e.pointerId){panX=e.clientX-drag.x;panY=e.clientY-drag.y;layout()}
  };
  viewport.onlostpointercapture=()=>{drag=null};
  new ResizeObserver(layout).observe(viewport);
  return {
    visit,
    open(){
      for(const id of readVisits())visited.add(id);
      zoom=1;panX=panY=0;dialog.showModal();layout();render();
      find('.atlas-close').focus({preventScroll:true});
    },
    reset(){
      visited.clear();fresh.clear();
      try{for(const id of Object.keys(places))localStorage.removeItem(storageKey+'.'+id)}catch{}
    },
  };
}
