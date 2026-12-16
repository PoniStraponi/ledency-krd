/* Раскадровка секций. У всех анимаций общая пауза с обложкой. */
'use strict';
window.initChapters = function ({$, $$}) {
  // Несколько событий мыши между двумя кадрами дают одну конечную
  // координату. Читаем геометрию перед обновлением анимаций GSAP.
  function followPointer(node,apply,allowTouch){
    let latest=null;
    function flush(){
      const event=latest;
      latest=null;
      apply(event);
    }
    function queue(event){
      if(event.pointerType==='touch'&&!allowTouch?.())return;
      const scheduled=latest!==null;
      latest=event;
      if(!scheduled)gsap.ticker.add(flush,true,true);
    }
    node.addEventListener('pointermove',queue,{passive:true});
    node.addEventListener('pointerleave',queue);
    return ()=>{
      node.removeEventListener('pointermove',queue);
      node.removeEventListener('pointerleave',queue);
      gsap.ticker.remove(flush);
      latest=null;
    };
  }

  const enrolled = $$('.about,.shelf-head,.bubbles,.menu,.ways-layout,.visit,footer');
  const about = $('.about');
  // Храним только запущенные нами эффекты. Чтение getAnimations() между
  // записями в DOM заставляло браузер многократно пересчитывать стили.
  const effects=new WeakMap();
  function animate(el,frames,options){
    effects.get(el)?.cancel();
    const effect=el.animate(frames,{duration:650,easing:'cubic-bezier(.2,.82,.22,1)',...options});
    effects.set(el,effect);
    return effect;
  }

  const onscreen=new IntersectionObserver(entries=>{
    for(const entry of entries){
      entry.target.classList.toggle('alive',entry.isIntersecting && entry.intersectionRatio>0);
    }
  },{threshold:[0,.001]});
  enrolled.forEach(el=>onscreen.observe(el));

  // Точка крепления неподвижна, подвижный подвес остаётся внутри кнопки.
  const light=$('.pendant'), swing=$('.swing');
  function nudge(dir) {
    const angles=[0,13,-9.6,6.6,-4.5,2.7,-1.5,.65,0];
    animate(swing,angles.map(a=>({transform:'rotate('+(dir*a)+'deg)',easing:'ease-in-out'})),{duration:4550,easing:'linear'});
  }
  $('.motes',about).addEventListener('transitionend',event=>{
    if(event.propertyName==='opacity' && about.classList.contains('dim'))about.classList.add('lights-out');
  });
  light.addEventListener('click',()=>{
    const dim=about.classList.toggle('dim');
    if(!dim)about.classList.remove('lights-out');
    light.setAttribute('aria-pressed',String(dim));
    light.title=dim?'Зажечь свет':'Приглушить свет';
    light.setAttribute('aria-label',light.title);
    nudge(dim?1:-1);
  });
  light.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')nudge(-1)});

  const shelf=$(".shelf");
  const blends=$$('.blend');
  const pieces=blends.map(blend=>$$('.piece',blend));
  const rows=$$('.mgroup').map(group=>$$('tbody tr',group));
  let chosen=0, outgoing=null;
  function drink(index,effect){
    const dir=index<chosen?-1:1;
    const old=blends[chosen],current=blends[index];
    outgoing?.cancel();
    for(const el of pieces[chosen])effects.get(el)?.cancel();
    for(const row of rows[chosen])effects.get(row)?.cancel();
    old.classList.remove('selected');
    current.classList.add('selected');
    chosen=index;
    if(!effect||old===current)return;
    outgoing=animate(old,[{visibility:'visible',opacity:1,transform:'rotate(0) scale(1)'},{visibility:'visible',opacity:0,transform:'rotate('+(-dir*28)+'deg) scale(.67)'}],{duration:310});
    pieces[index].forEach((piece,i)=>{
      const spin=i===0?102:i===1?32:52;
      animate(piece,[{transform:'rotate('+(dir*spin)+'deg) scale(.43) translateY('+(i%2?34:-25)+'%)',opacity:0},
        {opacity:1,offset:.46},{transform:'none',opacity:1}],{fill:'backwards',delay:90+i*36,duration:740,easing:'cubic-bezier(.18,.91,.26,1.15)'});
    });
    rows[index].forEach((tr,i)=>animate(tr,[{opacity:.42,transform:'translateX('+(12*dir)+'px)'},{opacity:1,transform:'none'}],{duration:380,delay:i*28,fill:'backwards'}));
  }
  const prints=$$('.ways-photo picture'), stack=$('.ways-photo .photos');
  function shuffle(i){
    const old=$('.ways-photo picture.current');
    prints.forEach((el,k)=>el.classList.toggle('current',k===i));
    if(old===prints[i])return;
    animate(stack,[{transform:'translate3d(-9%,5%,-80px) rotateZ(-14deg) rotateY(-14deg)',opacity:.43},{transform:'translate3d(0,0,0) rotateZ(0) rotateY(0)',opacity:1}],{duration:690});
    animate($('.paper-mid'),[{transform:'rotate(-3deg)'},{transform:'rotate(12deg)'},{transform:'rotate(0deg)'}],{duration:850});
    animate($('.ways-photo .stamp'),[{scale:'.62'},{scale:'1.1',offset:.65},{scale:'1'}],{duration:550});
    $$('.garnish .piece').forEach((el,n)=>animate(el,[{transform:'rotate(-45deg) translateX(-58%) scale(.6)'},{transform:'rotate(9deg) translateX(14%) scale(1.07)'},{transform:'none'}],{duration:780,delay:n*42}));
  }

  function reveal(){
    // Все ScrollTrigger создаются внутри общего контекста GSAP обложки.
    const scrub=trigger=>({trigger,start:'top bottom',end:'bottom top',scrub:.58});
    const once=(trigger,start='top 88%')=>({trigger,start,once:true});
    // Двигаем фотографии вместе с круглыми рамками, сохраняя маски в Safari.
    // Одинаковая дистанция прокрутки у всех кругов и наклейки.
    // translate отделён от transform появления фотографий в Safari.
    const circles=['.interior','.beans','.window-seat'].map(sel=>$(sel,about));
    const depth=[-1.6,12,-9];
    const parallax=gsap.timeline({scrollTrigger:scrub(about)});
    parallax.fromTo(circles,{translate:i=>'0% '+depth[i]+'%'},
      {translate:i=>'0% '+(-depth[i])+'%',ease:'none'},0);
    parallax.fromTo('.collage .stamp',{rotation:-75},{rotation:48,yPercent:-17,ease:'none'},0);
    gsap.from('.story h2 span',{yPercent:34,opacity:.08,rotate:3,stagger:.13,duration:1,ease:'power3.out',scrollTrigger:once('.story h2')});
    gsap.from('.pendant',{yPercent:-104,duration:1.15,ease:'back.out(1.05)',scrollTrigger:once(about),onComplete:()=>{if(about.classList.contains('alive'))nudge(1)}});
    gsap.fromTo('.sweets .piece span',{yPercent:i=>i%2?70:-60,rotation:i=>i%2?-25:36},{yPercent:i=>i%2?-70:60,rotation:i=>i%2?45:-30,scrollTrigger:scrub('.shelf-head'),ease:'none'});
    gsap.from('.bubbles .rail li:nth-child(-n+7)',{opacity:0,scale:.64,stagger:{each:.054,from:'center'},duration:.86,ease:'back.out(1.38)',scrollTrigger:once(shelf,'top 94%')});
    gsap.from('.sugar-air i',{scale:0,stagger:.046,duration:.86,ease:'back.out(1.7)',scrollTrigger:once(shelf,'top 88%')});
    gsap.from('.bar',{scale:.65,rotation:-39,opacity:.14,duration:1.05,ease:'back.out(1.32)',scrollTrigger:once('.menu')});
    gsap.fromTo('.ways-photo .stamp',{rotation:20},{rotation:-64,ease:'none',scrollTrigger:scrub('.ways-layout')});
    gsap.from('.ways-photo',{rotation:-13,yPercent:13,scale:.82,duration:.95,ease:'power3.out',scrollTrigger:once('.ways-photo')});
    gsap.from('.paper-back',{rotation:18,duration:.95,scrollTrigger:once('.ways-photo'),ease:'power2.out'});
    gsap.fromTo('.choices summary .i path',{strokeDasharray:'0 170'},{strokeDasharray:'170 0',duration:.92,ease:'power2.out',stagger:.075,scrollTrigger:once('.choices'),clearProps:'strokeDasharray'});
    gsap.fromTo('.scheme use[href="#streets"]',{attr:{'stroke-dasharray':'0 1300'}},{attr:{'stroke-dasharray':'1300 0'},duration:1.35,ease:'power2.inOut',scrollTrigger:once('.map')});
    gsap.from('.map-pin,.scheme .map-brand',{opacity:0,duration:.6,delay:.52,ease:'back.out(2)',scrollTrigger:once('.map')});
    const tilt=$('.bar-tilt');
    const spin=gsap.quickTo(tilt,'rotation',{duration:.98,ease:'power2.out'});
    const pitch=gsap.quickTo(tilt,'yPercent',{duration:.75,ease:'power2.out'});
    const layout=$('.menu-layout');
    return followPointer($('.menu'),e=>{
      if(e.type==='pointerleave'){spin(0);pitch(0);return}
      const r=layout.getBoundingClientRect();
      spin(18*((e.clientX-r.left)/r.width-.5));pitch(9*((e.clientY-r.top)/r.height-.5));
    });
  }
  return {drink,shuffle,reveal,followPointer};
};

