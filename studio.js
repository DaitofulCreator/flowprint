const byId=id=>document.getElementById(id);
const poster=byId('print');
const initial={palette:0,seed:4826,relief:65,sun:141,grain:32,x:491,y:258,title:'Stillwater',lettering:true};
let state={...initial}, frame;
const past=[],future=[];
function commit(){
  const previous=past.at(-1);
  if(JSON.stringify(previous)===JSON.stringify(state))return;
  past.push({...state});
  if(past.length>100)past.shift();
  future.length=0;
  refresh();
}
function refresh(){
  byId('undo').disabled=past.length<2;
  byId('redo').disabled=!future.length;
  byId('seed').textContent='Nº '+state.seed;
  byId('lettering').checked=state.lettering;
  byId('title').disabled=!state.lettering;
  byId('title').value=state.title;
  document.querySelectorAll('#inks button').forEach((b,i)=>b.setAttribute('aria-pressed',i===state.palette));
  for(const slider of document.querySelectorAll('#sliders [type=range]')){
    slider.value=state[slider.id];
    slider.style.setProperty('--fill',100*(slider.value-slider.min)/(slider.max-slider.min)+'%');
    byId(slider.id+'Value').value=slider.value;
  }
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>render(poster,state));
}
palettes.forEach(([name],palette)=>{
  const b=document.createElement('button');
  const c=document.createElement('canvas');
  c.width=160;c.height=144;
  render(c,{...initial,palette},true);
  b.append(c,name);
  b.onclick=()=>{state.palette=palette;commit()};
  byId('inks').append(b);
});
for(const [key,label,min,max] of [['relief','Ruggedness',10,110],['sun','Sun radius',0,220],['grain','Paper grain',0,80]]){
  byId('sliders').insertAdjacentHTML('beforeend',
    '<label class="row" for="'+key+'">'+label+'<output id="'+key+'Value"></output></label>'+
    '<input id="'+key+'" type="range" min="'+min+'" max="'+max+'">');
  byId(key).oninput=e=>{state[key]=e.target.valueAsNumber;refresh()};
  byId(key).onchange=commit;
}
byId('shuffle').onclick=()=>{
  state.seed=1000+(state.seed-1000+1+Math.floor(Math.random()*8999))%9000;
  commit();
};
byId('reset').onclick=()=>{state={...initial};commit()};
byId('undo').onclick=()=>{
  future.push(past.pop());
  state={...past.at(-1)};
  refresh();
};
byId('redo').onclick=()=>{
  past.push(future.pop());
  state={...past.at(-1)};
  refresh();
};
byId('lettering').onchange=e=>{state.lettering=e.target.checked;commit()};
byId('title').oninput=e=>{state.title=e.target.value;refresh()};
byId('title').onchange=commit;
function moveSun(e){
  const rect=poster.getBoundingClientRect();
  const x=(e.clientX-rect.left)/rect.width;
  const y=(e.clientY-rect.top)/rect.height;
  state.x=Math.max(36,Math.min(764,state.lettering?800*x:36+728*x));
  state.y=Math.max(36,Math.min(808,state.lettering?1000*y:36+772*y));
  refresh();
}
poster.onpointerdown=e=>{poster.setPointerCapture(e.pointerId);moveSun(e)};
poster.onpointermove=e=>{if(poster.hasPointerCapture(e.pointerId))moveSun(e)};
poster.onlostpointercapture=commit;
byId('save').onclick=()=>{
  const large=document.createElement('canvas');
  large.width=2400;large.height=3000;
  const link=document.createElement('a');
  link.download='flowprint-'+state.seed+'.png';
  render(large,state);
  large.toBlob(blob=>{
    link.href=URL.createObjectURL(blob);
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
};
commit();
