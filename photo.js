// Keep the poster editor mounted so switching modes preserves both projects.
(() => {
  const $ = id => document.getElementById(id);
  const landscape = document.querySelector('main');
  const choose = document.createElement('input');
  choose.type = 'file';
  choose.accept = 'image/jpeg,image/png,image/webp,image/avif';
  choose.hidden = true;
  document.body.append(choose);
  document.querySelector('header').insertAdjacentHTML('afterend',`
    <nav class="modes">
      <button id="switchMode">＋ Upload photo</button>
      <span id="hint">Drop a photo here to try filters</span>
      <button id="replace" hidden>Replace photo</button>
    </nav>
    <div role="alert" id="error"></div>
    <main id="photos" hidden>
      <section aria-label="Edited photo">
        <canvas id="image" aria-label="Filtered preview"></canvas>
        <div class="row"><small id="dimensions"></small><button id="compare" aria-pressed="false">View original</button></div>
      </section>
      <aside>
        <div class="row"><h2>Photo studio</h2><button id="clear">↺ Reset</button></div>
        <h3>Filters</h3><div id="filters"></div>
        <div id="adjustments"></div>
        <footer>Processed on this device. Export before closing.</footer>
      </aside>
    </main>
    <style>
      [hidden]{display:none!important}
      .modes{display:flex;align-items:center;gap:18px;padding:8px 3%;border-bottom:1px solid #d6d6cf}
      .modes button,#compare{border:1px solid #c8c8bf;font-size:13px}
      #switchMode{color:#a13313;border-color:#dca995}
      #hint{font-size:13px;color:#66665e}
      #replace{margin-left:auto}
      #error:not(:empty){padding:12px 3%;color:#982c0d;background:#ffe6d7}
      main{min-height:calc(100dvh - 130px)}
      .paper{width:min(80%,max(360px,calc(80dvh - 190px)))}
      #image{width:auto;height:auto;max-width:89%;max-height:calc(100dvh - 260px);box-shadow:0 10px 26px #211f1826}
      #photos section{min-width:0;grid-template-columns:minmax(0,1fr)}
      #photos section .row{gap:18px}
      #compare{background:#fbfaf6}
      #compare[aria-pressed=true]{background:#242520;color:white}
      #filters{display:grid;grid-template-columns:repeat(4,1fr);gap:15px 11px;padding-bottom:20px;border-bottom:1px solid #dddcd3}
      #filters button{min-width:0;display:block;padding:0;font-size:12px;font-weight:400}
      #filters canvas{border-radius:4px;margin-bottom:7px}
      #adjustments label{margin:16px 0 4px}
      @media(max-width:760px){
        #hint{display:none}
        .modes{justify-content:space-between}
        #image{max-height:35dvh;max-width:92%}
        .paper{width:min(72vw,33dvh)}
        #photos section{gap:10px;padding:12px 0}
        #compare{padding:7px}
      }
      @media(max-height:520px){#image{max-height:68dvh}}
    </style>`);
  const preview = $('image');
  const context = preview.getContext('2d');
  const defaults = {filter:0, Strength:100, Brightness:0, Contrast:0, Saturation:0, Warmth:0};
  const presets = ['Original','Amber','Glacier','Noir','Fade','Olive','Rose','Chrome'];
  let current = {...defaults}, source, pixels, showingOriginal=false, active=false;
  let history=[], redo=[], animation, request=0, busy=false;
  const posterActions={};
  for(const key of ['undo','redo','save']){
    posterActions[key]=$(key).onclick;
    $(key).onclick=()=>active ? photoActions[key]() : posterActions[key]();
  }

  // Work in unpremultiplied RGB and leave the alpha channel intact.
  function process(buffer, options){
    const {filter, Strength, Brightness, Contrast, Saturation, Warmth}=options;
    const amount=Strength/100, gain=1+Contrast/100, sat=1+Saturation/100;
    const d=buffer.data;
    for(let i=0;i<d.length;i+=4){
      const r=d[i],g=d[i+1],b=d[i+2],l=.213*r+.715*g+.072*b;
      let R=r,G=g,B=b;
      switch(filter){
        case 1: R=r*1.08+12;G=g*1.01+3;B=b*.84+4;break;
        case 2: R=r*.84+3;G=g*1.02+6;B=b*1.08+9;break;
        case 3: R=G=B=(l-128)*1.24+128;break;
        case 4: R=.72*r+46;G=.72*g+40;B=.69*b+44;break;
        case 5: R=.92*r+.09*l;G=.94*g+14;B=.77*b+6;break;
        case 6: R=1.05*r+12;G=.87*g+5;B=.95*b+15;break;
        case 7: R=1.42*r-.22*l-22;G=1.42*g-.22*l-24;B=1.42*b-.22*l-19;break;
      }
      R=r+(R-r)*amount;G=g+(G-g)*amount;B=b+(B-b)*amount;
      const base=(.213*R+.715*G+.072*B)*(1-sat);
      const bias=(base-128)*gain+128+Brightness*1.5;
      d[i]=R*sat*gain+bias+Warmth;
      d[i+1]=G*sat*gain+bias;
      d[i+2]=B*sat*gain+bias-Warmth;
    }
    return buffer;
  }
  function refresh(){
    $('undo').disabled=history.length<2;
    $('redo').disabled=!redo.length;
    $('save').disabled=busy;
    $('compare').setAttribute('aria-pressed',showingOriginal);
    $('compare').textContent=showingOriginal?'View edit':'View original';
    [...$('filters').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===current.filter));
    for(const input of $('adjustments').querySelectorAll('input')){
      input.value=current[input.id];
      input.disabled=input.id==='Strength' && !current.filter;
      $(input.id+'Out').value=input.value;
      input.style.setProperty('--fill',100*(input.value-input.min)/(input.max-input.min)+'%');
    }
    cancelAnimationFrame(animation);
    animation=requestAnimationFrame(()=>{
      const frame=showingOriginal?pixels:process(new ImageData(pixels.data.slice(),pixels.width,pixels.height),current);
      context.putImageData(frame,0,0);
    });
  }
  function record(){
    showingOriginal=false;
    if(JSON.stringify(history.at(-1))!==JSON.stringify(current)){
      history.push({...current});
      if(history.length>100)history.shift();
      redo=[];
    }
    refresh();
  }
  const photoActions={
    undo(){redo.push(history.pop());current={...history.at(-1)};showingOriginal=false;refresh()},
    redo(){history.push(redo.pop());current={...history.at(-1)};showingOriginal=false;refresh()},
    async save(){
      if(busy)return;
      busy=true;
      $('error').textContent='';
      showingOriginal=false;
      refresh();
      const canvas=document.createElement('canvas');
      const original=source, settings={...current};
      try{
        canvas.width=original.naturalWidth;
        canvas.height=original.naturalHeight;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(original,0,0);
        // Bound temporary pixel storage even when editing a phone camera photo.
        for(let y=0;y<canvas.height;y+=256){
          const tile=ctx.getImageData(0,y,canvas.width,Math.min(256,canvas.height-y));
          ctx.putImageData(process(tile,settings),0,y);
          if(y%1024===0)await new Promise(resolve=>setTimeout(resolve,0));
        }
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        if(!blob)throw Error();
        const link=document.createElement('a');
        link.download='flowprint-'+presets[settings.filter].toLowerCase()+'.png';
        link.href=URL.createObjectURL(blob);
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      }catch{
        $('error').textContent='Export failed. Try a smaller image.';
      }finally{
        canvas.width=0;busy=false;
        if(active)refresh();
      }
    }
  };
  presets.forEach((name,filter)=>{
    const button=document.createElement('button'), thumb=document.createElement('canvas');
    thumb.width=thumb.height=140;
    button.append(thumb,name);
    button.onclick=()=>{current.filter=filter;record()};
    $('filters').append(button);
  });
  for(const key of Object.keys(defaults).slice(1)){
    const strength=key==='Strength';
    $('adjustments').insertAdjacentHTML('beforeend',
      '<label class="row" for="'+key+'">'+key+'<output id="'+key+'Out"></output></label>'+
      '<input type="range" id="'+key+'" min="'+(strength?0:-60)+'" max="'+(strength?100:60)+'">');
    $(key).oninput=e=>{current[key]=e.target.valueAsNumber;showingOriginal=false;refresh()};
    $(key).onchange=record;
  }
  $('compare').onclick=()=>{showingOriginal=!showingOriginal;refresh()};
  $('clear').onclick=()=>{current={...defaults};record()};
  function switchMode(photo){
    active=photo;
    landscape.hidden=photo;
    $('photos').hidden=!photo;
    $('replace').hidden=!photo;
    $('switchMode').textContent=photo?'← Poster studio':'Return to photo';
    $('hint').textContent=photo?'Your photo stays on this device':'Your photo edit is still here';
    document.querySelector('.tag').textContent=photo?'Photo studio':'Poster studio';
    $('save').disabled=false;
    if(photo)refresh();
    else window.refresh();
    window.scrollTo(0,0);
  }
  async function open(file){
    if(!file)return;
    const id=++request;
    const url=URL.createObjectURL(file);
    $('error').textContent='';
    try{
      if(!/^image\/(jpeg|png|webp|avif)$/.test(file.type))throw Error();
      const img=new Image();
      img.src=url;
      await img.decode();
      if(id!==request)return;
      const w=img.naturalWidth,h=img.naturalHeight;
      const scale=Math.min(1,1400/Math.max(w,h));
      preview.width=Math.max(1,Math.round(w*scale));
      preview.height=Math.max(1,Math.round(h*scale));
      context.drawImage(img,0,0,preview.width,preview.height);
      pixels=context.getImageData(0,0,preview.width,preview.height);
      source=img;
      $('dimensions').textContent=w+' × '+h+' PX';
      const size=Math.min(w,h);
      $('filters').querySelectorAll('canvas').forEach((thumb,filter)=>{
        const ctx=thumb.getContext('2d');
        ctx.clearRect(0,0,140,140);
        ctx.drawImage(img,(w-size)/2,(h-size)/2,size,size,0,0,140,140);
        ctx.putImageData(process(ctx.getImageData(0,0,140,140),{...defaults,filter}),0,0);
      });
      current={...defaults};history=[];redo=[];
      record();switchMode(true);
    }catch{
      if(id===request)$('error').textContent='Could not open that file. Choose a JPG, PNG, WebP or AVIF photo.';
    }finally{URL.revokeObjectURL(url)}
  }
  $('switchMode').onclick=()=>source?switchMode(!active):choose.click();
  $('replace').onclick=()=>choose.click();
  choose.onchange=()=>{open(choose.files[0]);choose.value=''};
  document.addEventListener('dragover',e=>e.preventDefault());
  document.addEventListener('drop',e=>{e.preventDefault();open(e.dataTransfer.files[0])});
})();
