/* Леденец в шапке. Для готового знака и его частей используем одни контуры. */
(() => {
  const logo=document.querySelector('.brand .mark');
  const source=document.querySelector('#g-mark');
  if(!logo || !source || !window.gsap)return;
  const [stick,base,swirl,dot]=[...source.children].map(path=>path.cloneNode(false));
  const symbol=logo.querySelector('use');
  const layer=document.createElementNS(logo.namespaceURI,'g');
  const round='M256.5 0 C323.6 0 378 54.4 378 121.5 C378 188.6 323.6 243 256.5 243 C189.4 243 135 188.6 135 121.5 C135 54.4 189.4 0 256.5 0 Z';
  const bead='M256.5 -142 C261 -79 307 -59 307 -13 C307 17 286 36 256.5 36 C227 36 206 17 206 -13 C206 -59 252 -79 256.5 -142 Z';
  const falling='M256.5 4 C258 89 334 129 334 173 C334 212 302 243 256.5 243 C211 243 179 212 179 173 C179 129 255 89 256.5 4 Z';
  const spread='M256.5 42 C339 42 394 99 394 168 C394 227 332 243 256.5 243 C181 243 119 227 119 168 C119 99 174 42 256.5 42 Z';
  layer.innerHTML=`
    <defs>
      <mask id="candy-swipe" maskUnits="userSpaceOnUse" x="125" y="-10" width="270" height="264">
        <rect x="125" y="-10" width="270" height="264" fill="white"/>
        <path class="swipe-track" fill="black"/>
      </mask>
      <linearGradient id="spatula-metal">
        <stop stop-color="#f8c785"/><stop offset=".43" stop-color="#fff5df"/>
        <stop offset=".84" stop-color="#ffdea9"/><stop offset="1" stop-color="#cb8852"/>
      </linearGradient>
    </defs>
    <path class="candy-bead" d="${bead}"/>
    <g class="candy-disc"><circle cx="256.5" cy="121.5" r="121.5" mask="url(#candy-swipe)"/></g>`;
  const drop=layer.querySelector('.candy-bead');
  const disc=layer.querySelector('.candy-disc');
  const track=layer.querySelector('.swipe-track');
  const blade=document.createElementNS(logo.namespaceURI,'g');
  blade.setAttribute('class','spatula');
  blade.innerHTML=`
    <path d="M-9 -78L-11 -126Q-10 -141 1 -141Q13 -141 13 -126L10 -78Z" fill="#613013"/>
    <path d="M-4 -126Q-4 -136 2 -134L0 -94Z" fill="#d18450"/>
    <path d="M-11 -89H11V-74H-11Z" fill="#d08a50"/>
    <path d="M-10 -77H10C10 -61 19 -62 20 -43L21 -4Q20 11 0 11Q-19 10 -20 -3L-19 -45C-19 -60 -10 -60 -10 -77Z"
      fill="url(#spatula-metal)" stroke="#743918" stroke-width="3.5"/>
    <path d="M-20 -7Q-12 -11 -3 -5C4 -1 11 -16 21 -10Q23 3 14 9Q-14 19 -20 -7Z" fill="#54240d"/>
    <path d="M-12 -4Q-4 3 8 -4Q-5 8 -12 -4" fill="#f3a268"/>`;
  layer.prepend(stick);
  disc.prepend(base,swirl);
  layer.append(dot,blade);
  logo.append(layer);

  // Пары точек обрамляют будущий вырез. В узком повороте след
  // сужается, на выходе снова расширяется. Под ним лежит исходный знак.
  const trail=[
    [105,22,201,-56,37],[150,58,242,-3,34],[188,89,227,23,30],
    [221,118,241,50,24],[243,132,253,47,19],[256,99,266,31,16],
    [270,57,280,14,18],[284,45,300,12,24],[281,61,312,35,34],
    [264,98,295,83,40],[257,132,294,104,39],[266,171,309,104,34],
    [306,193,331,87,28],[349,173,357,47,24],[386,136,380,29,25],
    [432,83,424,-11,32]
  ];
  const wipe={step:0};
  function scrape(){
    const i=Math.min(Math.floor(wipe.step),trail.length-2);
    const a=trail[i],b=trail[i+1],u=wipe.step-i;
    const [x,y,r,s,angle]=a.map((v,k)=>v+(b[k]-v)*u);
    const cx=(x+r)/2,cy=(y+s)/2;
    const frontX=cx+(cy-s)*.4,frontY=cy+(r-cx)*.4;
    let d='M'+x+' '+y+'Q'+frontX+' '+frontY+' '+r+' '+s;
    for(let j=i;j>=0;j--)d+='L'+trail[j][2]+' '+trail[j][3];
    for(let j=0;j<=i;j++)d+='L'+trail[j][0]+' '+trail[j][1];
    track.setAttribute('d',d+'Z');
    blade.setAttribute('transform','translate('+((cx+frontX)*.5)+' '+((cy+frontY)*.5)+') rotate('+angle+') scale(.96 .87)');
  }
  const cover=disc.querySelector('circle');
  const build=gsap.timeline({paused:true,onComplete:()=>{
    symbol.style.visibility='';
    layer.style.display='none';
  }});
  build.set([disc,stick,dot,blade],{opacity:0},0)
    .set(drop,{opacity:1,attr:{d:bead}},0)
    .set(cover,{opacity:1},0)
    .set(wipe,{step:0,onUpdate:scrape},0)
    .to(drop,{attr:{d:falling},duration:.42,ease:'power2.in'},0)
    .to(drop,{attr:{d:spread},duration:.18,ease:'power2.out'})
    .to(drop,{attr:{d:round},duration:.34,ease:'back.out(1.35)'})
    .set(disc,{opacity:1},.94)
    .set(drop,{opacity:0},.94)
    .to(blade,{opacity:1,duration:.16},1.12)
    .to(wipe,{step:trail.length-1,duration:1.75,ease:'sine.inOut',onUpdate:scrape},1.06)
    .to(cover,{opacity:0,duration:.14},2.55)
    .to(blade,{opacity:0,duration:.17},2.54)
    .fromTo(stick,{x:-145,y:47,rotation:-9,svgOrigin:'152 179',opacity:0},
      {x:0,y:0,rotation:0,opacity:1,duration:.56,ease:'power3.out'},2.77)
    .set(dot,{y:-275,scaleX:.85,scaleY:1.15,opacity:1,svgOrigin:'395 244'},3.18)
    .to(dot,{y:0,duration:.42,ease:'power2.in'})
    .to(dot,{scaleX:1.14,scaleY:.85,duration:.08,ease:'power2.out'})
    .to(dot,{scaleX:1,scaleY:1,duration:.23,ease:'back.out(1.5)'});

  function pour(){
    if(build.isActive())return;
    layer.style.display='';
    symbol.style.visibility='hidden';
    build.restart();
  }
  pour();
  logo.parentElement.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')pour()});
  logo.parentElement.addEventListener('click',pour);
})();
