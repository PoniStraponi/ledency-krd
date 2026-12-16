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
        <path fill="none" stroke="black" stroke-width="108" stroke-linecap="round"
          d="M92 -46 Q190 35 228 79 C250 103 252 63 266 36 C291 -9 304 31 293 67 C262 173 314 178 387 77 L458 8"/>
      </mask>
    </defs>
    <path class="candy-bead" d="${bead}"/>
    <g class="candy-disc"><circle cx="256.5" cy="121.5" r="121.5" mask="url(#candy-swipe)"/></g>`;
  const drop=layer.querySelector('.candy-bead');
  const disc=layer.querySelector('.candy-disc');
  const cut=layer.querySelector('mask path');
  const length=cut.getTotalLength()+2;
  cut.setAttribute('stroke-dasharray',length+' '+length);
  layer.prepend(stick);
  disc.prepend(base,swirl);
  layer.append(dot);
  logo.append(layer);

  // Во время мазка снимаем только верхний круг. Точный фирменный рисунок
  // под ним не масштабируется, даже на маленькой версии закреплённой шапки.
  const build=gsap.timeline({paused:true,onComplete:()=>{
    symbol.style.visibility='';
    layer.style.display='none';
  }});
  build.set([disc,stick,dot],{opacity:0},0)
    .set(drop,{opacity:1,attr:{d:bead}},0)
    .set(cut,{attr:{'stroke-dashoffset':length}},0)
    .to(drop,{attr:{d:falling},duration:.38,ease:'power2.in'},0)
    .to(drop,{attr:{d:spread},duration:.15,ease:'power2.out'})
    .to(drop,{attr:{d:round},duration:.30,ease:'back.out(1.6)'})
    .set(disc,{opacity:1},.83)
    .set(drop,{opacity:0},.83)
    .to(cut,{attr:{'stroke-dashoffset':0},duration:.82,ease:'sine.inOut'},.75)
    .fromTo(stick,{x:-145,y:47,rotation:-9,svgOrigin:'152 179',opacity:0},
      {x:0,y:0,rotation:0,opacity:1,duration:.46,ease:'back.out(1.4)'},1.46)
    .to(disc,{x:6,y:-2,rotation:3,svgOrigin:'256.5 121.5',duration:.085},1.72)
    .to(disc,{x:0,y:0,rotation:0,duration:.26,ease:'back.out(1.8)'})
    .set(dot,{y:-275,scaleX:.77,scaleY:1.26,opacity:1,svgOrigin:'395 244'},1.83)
    .to(dot,{y:0,duration:.32,ease:'power2.in'},1.83)
    .to(dot,{scaleX:1.32,scaleY:.69,duration:.075,ease:'power2.out'})
    .to(dot,{scaleX:.94,scaleY:1.04,y:-21,duration:.13,ease:'power2.out'})
    .to(dot,{scaleX:1,scaleY:1,y:0,duration:.18,ease:'bounce.out'});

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
