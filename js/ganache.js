/* Леттеринг остаётся фирменным. Границы ниже проходят в просветах между
   глифами оригинальных прозрачных оттисков. Координаты в единицах SVG. */
window.temperLettering = function(title,options) {
  'use strict';
  const base=options?.wordOnly?'img/brand/cocoa-':'img/brand/ganache-';
  const subtle=options?.motion==='subtle';
  const still=options?.motion==='off'||!window.gsap;
  const drops=['#ffdea6','#ae6944','#6a3017','#361305','#743418'];
  const lines=[
    {name:'word', w:800,h:170,base:128,start:0,lag:.083,cut:[0,106,197,328,420,535,650,800]},
    {name:'tag',w:1000,h:111,base:88,start:.65,lag:.043,cut:[0,59,132,253,347,448,546,621,697,775,851,919,1000]}
  ];
  if(options?.wordOnly)lines.pop();
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const pi=Math.PI;
  const pad=52;
  let alive=true,shown=false,started=false,tween=null;
  for(const l of lines){
    l.el=title.querySelector('.glaze-'+l.name);
    const c=l.canvas=document.createElement('canvas');
    const g=l.g=c.getContext('2d');
    if(!g){title.classList.remove('will-glaze');return}
    const px=Math.min(2,Math.max(1,Math.ceil(title.clientWidth*devicePixelRatio/l.w)));
    c.width=(l.w+2*pad)*px;
    c.height=(l.h+2*pad)*px;
    c.style.cssText='width:'+(100+200*pad/l.w)+'%;left:'+(-100*pad/l.w)+'%;top:'+(-100*pad/l.h)+'%';
    c.setAttribute('aria-hidden','true');
    g.scale(px,px);g.translate(pad,pad);
    l.image=new Image();
    l.image.src=base+l.name+'.webp';
  }

  function bead(g,x,y,r,s=1,angle=0) {
    if(r<.1)return;
    g.save();g.translate(x,y);g.rotate(angle);g.scale(r,r*s);
    const gloss=g.createRadialGradient(-.36,-.5,.04,0,0,1.08);
    gloss.addColorStop(0,drops[0]);gloss.addColorStop(.14,drops[1]);
    gloss.addColorStop(.42,drops[2]);gloss.addColorStop(.83,drops[3]);gloss.addColorStop(1,drops[4]);
    g.fillStyle=gloss;g.beginPath();g.arc(0,0,1,0,pi*2);g.fill();
    g.restore();
  }

  // Изменяются только три прорези. На прозрачном слое размером с оригинал
  // подменяем участки 70 × 64 внутри букв, сохраняя исходные края и блики.
  const flow = new Image();
  if(!still) flow.src=base+'flow.webp?v=2';
  const strokes = [{x:108,lag:0},{x:332,lag:.33},{x:428,lag:.62}];
  let sheet=null, filling=null;
  function paintStrokes(l,time,intro){
    if(!sheet || l.name!=='word')return l.image;
    const start=subtle?.62:intro?1.52:.65;
    let original=true;
    strokes.forEach((s,i)=>{
      const age=(time-start-s.lag*(subtle?.55:1))/.96;
      const progress=!intro&&time<.52 ? 1-ease(time/.52) : ease(age);
      const frame=Math.round(29*progress);
      if(frame<29)original=false;
      if(frame===s.frame)return;
      s.frame=frame;
      const x=s.x*2;
      sheet.clearRect(x,88,140,128);
      if(frame===29)sheet.drawImage(l.image,x,88,140,128,x,88,140,128);
      else sheet.drawImage(flow,frame%5*420+140*i,Math.floor(frame/5)*128,140,128,x,88,140,128);
    });
    return original?l.image:sheet.canvas;
  }
  // Набор поз для взлёта, удара, амортизации и короткого второго отскока.
  // Время, ширина, высота, подъём, наклон.
  const poses=[[0,.22,.11,0,0],[.12,.46,.39,55,.15],[.235,.79,.87,38,.103],
    [.34,.87,1.13,0,-.045],[.405,1.095,.77,-1,-.078],[.52,.958,1.01,12,.04],
    [.65,1.035,.952,0,-.009],[.755,.989,1.018,0,.005],[.86,1,1,0,0]];
  function pose(t){
    if(t>=.86)return poses[poses.length-1];
    let i=1;
    while(poses[i][0]<t)i++;
    const a=poses[i-1],b=poses[i],u=clamp((t-a[0])/(b[0]-a[0]));
    let v=ease(u);
    if(i===1)v=1-(1-u)*(1-u);
    if(i===3||i===6)v=u*u;
    return a.map((n,j)=>mix(n,b[j],v));
  }
  function letter(l,i,time,image){
    const {g,base,cut,h}=l;
    const isWord=l===lines[0], left=cut[i], width=cut[i+1]-left;
    const x=left+width/2, direction=i%2?1:-1;
    const t=(time-l.start-i*l.lag)*(isWord?1:1.28);
    if(t<0)return;
    const [,sx,sy,up,tilt]=pose(t);
    if(t<.19){
      const r=(isWord?16:10)*ease(t/.072)*(1-ease((t-.107)/.083));
      bead(g,x+direction*7,base-up*base/128-r*.62,r,1+.28*Math.sin(pi*t/.19),direction*.32);
      if(t<=.068)return;
    }
    g.save();
    g.translate(x,base-up*base/128);g.rotate(tilt*direction);
    g.scale(sx,sy);g.translate(-x,-base);
    g.globalAlpha=ease((t-.068)/.105);
    g.drawImage(image,left*2,0,width*2,h*2,left,0,width,h);
    g.restore();
    if(isWord && t>.36 && t<.79){
      const u=(t-.36)/.43, spread=Math.sin(pi*u);
      const r=6.4*spread*(1-.5*u);
      bead(g,x+direction*width*(.32+.34*u),base-8-43*spread,r,1.24,direction*.74);
      bead(g,x-direction*width*(.34+.236*u),base-6-24*spread,r*.57,1.31,-.34*direction);
    }
  }
  // Хвостик «Ц» уже имеет форму капли. Тянем только шоколад под её
  // перекладиной, пользуясь исходной фактурой и прозрачностью оттиска.
  function finishDrop(l,t){
    if(t<=0||t>=1)return;
    const {g,image}=l;
    const px=g.getTransform().a;
    const gather=ease(t/.17),fall=ease((t-.17)/.32);
    const lift=ease((t-.49)/.19),bounce=ease((t-.68)/.16),set=ease((t-.84)/.16);
    const pull=-10*gather+33*fall-29*lift+9*bounce-3*set;
    const swing=-5*gather+16*fall-16*lift+7*bounce-2*set;
    const swell=.12*gather+.11*fall-.16*lift-.04*bounce-.03*set;
    // У основания смещение нулевое. Шейка сужается при растяжении,
    // а округлая часть смещается целиком и чуть набирает объём.
    g.clearRect(610,129,42,41);
    for(let i=0;i<(41+pull)*px;i++){
      const y=(i+.5)/px;
      const u=clamp(y/(23+pull));
      const source=y-pull*ease(u);
      const bulb=ease((source-9)/15);
      const round=swell*ease((source-16)/10);
      const tip=ease((source-27)/11);
      const scale=1+round*(1.38-1.24*tip)-.38*(pull/23)*4*u*(1-u);
      const axis=638-10*bulb;
      const x=axis+(610-axis)*scale+swing*ease(source/23)+round*(4-19*tip);
      g.drawImage(image,1220,258+2*source-1/px,84,2/px,x,129+i/px,42*scale,1/px);
    }
  }
  function paint(time,intro){
    for(const l of lines){
      const {g,w,h}=l;
      g.clearRect(-pad,-pad,w+2*pad,h+2*pad);
      const image=paintStrokes(l,time,intro);
      if(still||subtle||!intro||time>=1.82)g.drawImage(image,0,0,w,h);
      else for(let i=0;i<l.cut.length-1;i++)letter(l,i,time,image);
      if(l.name==='word'&&intro&&!options?.wordOnly&&!subtle&&!still)finishDrop(l,(time-2.85)/1.13);
    }
  }
  function play(intro){
    if(!alive||!shown||document.hidden||tween)return;
    const state={t:0};
    started=true;
    paint(0,intro);
    const duration=subtle?1.96:intro?(options?.wordOnly?3.12:3.98):2.28;
    tween=gsap.to(state,{t:duration,duration,ease:'none',onUpdate:()=>paint(state.t,intro),
      onComplete:()=>{
        tween=null;paint(4,false);sheet=null;
        if(alive && options?.wordOnly)filling=window.ledencyFilling?.(lines[0],{soft:subtle});
      }});
  }
  function sync(){
    if(!shown||document.hidden)filling?.reset();
    if(tween)tween.paused(!shown||document.hidden);
    else if(!started)play(true);
  }
  const visible=new IntersectionObserver(([entry])=>{
    shown=entry.isIntersecting && entry.intersectionRatio>0;
    sync();
  },{threshold:[0,.001]});
  const ready=lines.map(l=>l.image.decode());
  if(!still)ready.push(flow.decode().catch(()=>{}));
  Promise.all(ready).then(()=>{
    if(!alive)return;
    if(flow.naturalWidth===2100 && flow.naturalHeight===768){
      const layer=document.createElement('canvas');
      layer.width=1600;layer.height=340;
      sheet=layer.getContext('2d');
      sheet?.drawImage(lines[0].image,0,0);
    }
    for(const l of lines){
      l.el.classList.add('glazed');
      l.el.append(l.canvas);
    }
    if(still){paint(4,false);return}
    visible.observe(title);
    document.addEventListener('visibilitychange',sync);
  }).catch(()=>{
    if(!alive)return;
    title.classList.remove('will-glaze');
    lines.forEach(l=>l.el.classList.remove('glazed'));
  });
  return ()=>{
    alive=false;visible.disconnect();tween?.kill();sheet=null;
    filling?.clear();
    document.removeEventListener('visibilitychange',sync);
    lines.forEach(l=>{l.canvas.remove();l.el.classList.remove('glazed')});
  };
};

