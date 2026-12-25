// Inks run from sky through distant haze to the foreground.
const palettes = [
  ['Ember','#f6dfb2','#f34e21','#e8ad71','#d27a49','#925044','#524445','#293e40','#142a2d'],
  ['Fjord','#dbe3da','#f9f1ce','#a8c5c9','#81aab8','#5e90a4','#426d83','#224860','#102b40'],
  ['Moss','#f4e9c9','#edaa33','#c6c69a','#a3ae75','#71845d','#496953','#254840','#132f2a'],
  ['Dusk','#f7ccc4','#fff1bf','#da999d','#b1748a','#865e83','#604671','#382e54','#211f3a']
];

function randomStream(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function render(canvas, state, miniature=false) {
  const g = canvas.getContext('2d');
  const inks = palettes[state.palette];
  const random = randomStream(state.seed);
  const tau = 2*Math.PI;
  g.save();
  g.scale(canvas.width/800,canvas.height/1000);
  g.fillStyle='#f8f2e3';
  g.fillRect(0,0,800,1000);
  g.save();
  if(miniature || !state.lettering) {
    g.scale(800/728,1000/772);
    g.translate(-36,-36);
  }
  g.beginPath();
  g.rect(36,36,728,772);
  g.clip();
  g.fillStyle=inks[1];
  g.fillRect(36,36,728,772);
  g.fillStyle=inks[2];
  g.beginPath();
  g.arc(state.x,state.y,state.sun,0,tau);
  g.fill();

  // Each ridge combines broad folds with progressively finer noise.
  for(let i=0;i<6;i++){
    const phase=random()*tau;
    const noise=Array.from({length:513},()=>random()-.5);
    const ridge=x=>{
      let y=355+i*73+78*Math.sin(x/165+phase)+32*Math.cos(x/89+phase*2);
      for(let step=96;step>=1;step/=2){
        const u=x/step, n=Math.floor(u);
        y+=Math.pow(step,.85)*1.3*(noise[n%513]*(1-u+n)+noise[(n+1)%513]*(u-n));
      }
      return 355+i*73+(y-355-i*73)*state.relief/65;
    };
    g.fillStyle=inks[i+3];
    g.beginPath();
    g.moveTo(36,810);
    for(let x=36;x<=764;x++) g.lineTo(x,ridge(x));
    g.lineTo(764,810);
    g.fill();
    if(i<3 || miniature) continue;
    for(let x=36;x<764;x+=1+random()*3){
      const y=ridge(x)+6, h=(.15+random()**3)*[0,0,0,18,42,105][i];
      g.beginPath();
      g.moveTo(x,y-h);
      for(const side of [1,-1]){
        for(let j=0;j<12;j++){
          const t=side===1?j/12:1-j/12;
          g.lineTo(x+side*h*(.02+t*.14)*(.45+random()*.7),y-h+t*h);
          g.lineTo(x+side*h*t*.05,y-h+t*h);
        }
        if(side===1)g.lineTo(x,y+4);
      }
      g.fill();
    }
  }
  g.strokeStyle=inks[8];
  g.lineWidth=2.4;
  for(const [x,y,r] of [[172,219,13],[217,188,16],[260,212,9],[293,170,7],[136,252,7]]){
    g.beginPath();
    g.moveTo(x-r,y-r*.4);
    g.quadraticCurveTo(x-r*.4,y-r*.4,x,y+r*.3);
    g.quadraticCurveTo(x+r*.3,y-r*.6,x+r,y-r*.7);
    g.stroke();
  }
  g.restore();
  if(!miniature && state.lettering){
    g.fillStyle=inks[8];
    g.font='96px Georgia,serif';
    g.fillText(state.title,34,923,725);
    g.font='18px monospace';
    g.fillText('F L O W P R I N T    /    '+inks[0].toUpperCase(),39,971);
    g.textAlign='right';
    g.fillText('Nº '+state.seed,762,971);
  }
  g.restore();
  if(!miniature && state.grain){
    const pixels=g.getImageData(0,0,canvas.width,canvas.height);
    const data=pixels.data, grain=randomStream(10);
    for(let i=0;i<data.length;i+=4){
      const offset=(grain()-.5)*state.grain*(canvas.width/800)**.55;
      data[i]+=offset;
      data[i+1]+=offset;
      data[i+2]+=offset;
    }
    g.putImageData(pixels,0,0);
  }
}
