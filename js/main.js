/* Леденцы — все данные, цены и основная навигация доступны и без сценариев. */
(() => {
  'use strict';
  const root = document.documentElement;
  const $ = (s, node=document) => node.querySelector(s);
  const $$ = (s, node=document) => Array.from(node.querySelectorAll(s));
  // В iOS при перемещении панелей встроенного браузера меняется даже 100svh.
  // Сохраняем геометрию во время пролистывания, но учитываем поворот и смену окна.
  const touchLayout = matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints>0 && !matchMedia('(hover:hover)').matches);
  let pageWidth=0, pageHeight=0, resizeTimer=0, refreshTimer=0, touching=false;
  function setViewport(){
    pageWidth=root.clientWidth;
    pageHeight=window.innerHeight;
    if(touchLayout){
      root.style.setProperty('--page-height',pageHeight+'px');
      root.style.setProperty('--page-unit',(pageHeight/100)+'px');
    }
    root.classList.toggle('compact-height',pageHeight<=700);
  }
  setViewport();
  // Обновляем сцены по отдельности после жеста и инерции. Глобальный
  // refresh во время раскрытия галереи сбрасывал прокрутку в начало.
  function refreshLayout(){
    if(!window.ScrollTrigger)return;
    clearTimeout(refreshTimer);
    refreshTimer=setTimeout(()=>{
      refreshTimer=0;
      if(touching||ScrollTrigger.isScrolling())return refreshLayout();
      if(document.hidden)return;
      ScrollTrigger.getAll().forEach(trigger=>trigger.refresh());
      ScrollTrigger.update();
    },touchLayout?245:90);
  }
  if(touchLayout){
    const touchState=e=>{touching=e.touches.length>0};
    for(const event of ['touchstart','touchend','touchcancel'])addEventListener(event,touchState,{passive:true});
    addEventListener('scroll',()=>{if(refreshTimer)refreshLayout()},{passive:true});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)touching=false});
  }
  addEventListener('resize',()=>{
    if(!touchLayout){setViewport();refreshLayout();return}
    clearTimeout(resizeTimer);
    if(pageWidth===root.clientWidth && Math.abs(innerHeight-pageHeight)<pageHeight*.25)return;
    resizeTimer=setTimeout(()=>{
      setViewport();
      window.dispatchEvent(new Event('layoutresize'));
      refreshLayout();
    },135);
  });
  root.classList.replace('no-js','js');
  // На любом устройстве активна полная версия всех видимых сцен.
  root.classList.add('moving');

  // Включая видеоплеер, созданный после загрузки страницы, и ссылки на исходники.
  function protectMedia(e){
    if(e.target.closest?.('img,video,canvas,picture,.scene,.dessert,.viewer-player,.glaze,.brand,.front-door,.footer-glaze'))
      e.preventDefault();
  }
  document.addEventListener('contextmenu',protectMedia,true);
  document.addEventListener('dragstart',protectMedia,true);

  // Часы из исходной версии. Местное время Краснодара.
  var CAFE_HOURS = [[480, 1200], [480, 1200], [480, 1200], [480, 1200], [480, 1200], [480, 1200], [480, 1200]];
  var CAFE_TZ = "Europe/Moscow";
  var WD_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  var WD_RU = ["в воскресенье", "в понедельник", "во вторник", "в среду", "в четверг", "в пятницу", "в субботу"];
  var cafeFmt = null;
  try {
    cafeFmt = new Intl.DateTimeFormat("en-US", { timeZone: CAFE_TZ, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  } catch (e) { cafeFmt = null; }

  function cafeClock(date) {
    if (cafeFmt && cafeFmt.formatToParts) {
      var p = {};
      cafeFmt.formatToParts(date).forEach(function (x) { p[x.type] = x.value; });
      var day = WD_INDEX[p.weekday], h = parseInt(p.hour, 10) % 24, m = parseInt(p.minute, 10);
      if (day !== undefined && !isNaN(h) && !isNaN(m)) return { day: day, mins: h * 60 + m };
    }
    var t = new Date(date.getTime() + 3 * 3600 * 1000); // Москва: UTC+3 без перевода часов
    return { day: t.getUTCDay(), mins: t.getUTCHours() * 60 + t.getUTCMinutes() };
  }
  function hhmm(mins) {
    var h = Math.floor(mins / 60), m = mins % 60;
    return h + ":" + (m < 10 ? "0" : "") + m;
  }
  function minutesRu(n) { // «через 1 минуту», «через 3 минуты», «через 15 минут»
    var a = n % 100, b = n % 10;
    return n + " " + (a > 10 && a < 20 ? "минут" : b === 1 ? "минуту" : b > 1 && b < 5 ? "минуты" : "минут");
  }
  function cafeStatus(date) {
    var c = cafeClock(date || new Date()), today = CAFE_HOURS[c.day];
    if (today && c.mins >= today[0] && c.mins < today[1]) {
      var left = today[1] - c.mins;
      return { open: true, soon: left <= 60, text: left <= 30 ? "Закрываемся через " + minutesRu(left) : "Открыто до " + hhmm(today[1]), short: "до " + hhmm(today[1]) };
    }
    for (var i = 0; i <= 7; i++) {
      var d = (c.day + i) % 7, h = CAFE_HOURS[d];
      if (!h || (i === 0 && c.mins >= h[0])) continue;
      var wait = i * 1440 + h[0] - c.mins, when = i === 0 ? "" : i === 1 ? "завтра " : WD_RU[d] + " ";
      return { open: false, soon: wait <= 60, text: wait <= 30 ? "Откроемся через " + minutesRu(wait) : "Закрыто, откроемся " + when + "в " + hhmm(h[0]), short: "с " + hhmm(h[0]) };
    }
    return { open: false, soon: false, text: "Закрыто", short: "закрыто" };
  }
  function mountStatus() {
    var nodes = $$("[data-cafe-status]");
    if (!nodes.length) return;
    function render() {
      var now = new Date(), s = cafeStatus(now), c = cafeClock(now);
      var msk = c.mins !== now.getHours() * 60 + now.getMinutes() && /\d:\d\d/.test(s.text) ? " (МСК)" : "";
      nodes.forEach(function (n) {
        var short = n.getAttribute("data-cafe-status") === "short";
        var label = (short ? s.short : s.text + msk);
        if (n.textContent !== label) n.textContent = label;
        n.setAttribute("data-state", s.open ? (s.soon ? "closing" : "open") : (s.soon ? "opening" : "closed"));
        // у короткой плашки в шапке полное название — на ссылке, и в нём есть видимый текст
        if (short) (n.closest("a") || n).setAttribute("aria-label", s.text + msk + (s.text.indexOf(s.short) < 0 ? " (" + s.short + ")" : ""));
      });
    }
    render();
    setTimeout(function () { render(); setInterval(render, 60000); }, 60000 - (Date.now() % 60000) + 50);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) render(); });
  }

  mountStatus();

  // Панель возвращается при прокрутке вверх. Ссылки открываются и с клавиатуры.
  const header = $('.header'), hero = $('.hero');
  let lastY = scrollY, clearance = null, heroHeight=hero.offsetHeight;
  const heroSize=new ResizeObserver(([entry])=>{
    const height=Math.round(entry.borderBoxSize?.[0]?.blockSize ?? hero.offsetHeight);
    if(heroHeight===height)return;
    heroHeight=height;
    onScroll();
  });
  heroSize.observe(hero);
  function onScroll() {
    const y = Math.max(scrollY,0);
    const past = y - heroHeight;
    // Пока видны адрес и часы, меню остаётся частью первой сцены.
    // При возвращении вверх граница этой сцены плавно выталкивает панель.
    const room = Math.min(100,Math.max(0,past));
    if(room!==clearance){
      header.style.setProperty('--past-hero',room+'px');
      clearance=room;
    }
    header.classList.toggle('docked',past>0);
    const visible=header.classList.contains('visible');
    if(visible && (past<=0 || y>lastY+8))header.classList.remove('visible');
    else if(!visible && past>0 && y<lastY-12)header.classList.add('visible');
    if(past<=0 || Math.abs(y-lastY)>12) lastY=y;
  }
  addEventListener('scroll',onScroll,{passive:true});
  addEventListener('layoutresize',onScroll);
  onScroll();
  const drawer = $('#navigation'), burger = $('.burger');
  burger.addEventListener('click', () => {
    drawer.showModal();
    burger.setAttribute('aria-expanded','true');
  });
  drawer.addEventListener('close',()=>burger.setAttribute('aria-expanded','false'));
  drawer.addEventListener('click',e=>{ if(e.target.closest('a')) drawer.close() });
  $$('dialog:not(.viewer)').forEach(dialog=>{
    $('.close',dialog).addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',e=>{
      if(e.target!==dialog) return;
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) dialog.close();
    });
  });
  matchMedia('(min-width:971px)').addEventListener('change',()=>drawer.close());

  // Сохранение активного раздела при открытии прямой ссылки.
  const tablist=$('.tabs'), tabs=$$('a',tablist), groups=$$('.mgroup');
  const bar=document.createElement('span');
  bar.className='tab-bar';
  tablist.setAttribute('role','tablist');
  tablist.append(bar);
  const shelf=$('.shelf'), cards=$$('.dessert',shelf), viewer=$('.viewer'), large=$('img',viewer);
  const cycle=(index,n)=>(index+n)%n;
  const chapters=initChapters({$, $$});
  let active=0, panelIntro;
  const menu=$('#menu');
  // Светлые буквы проявляются под глазурью. Скринридеры видят только сами вкладки.
  bar.setAttribute('aria-hidden','true');
  bar.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" focusable="false">
    <defs>
      <clipPath id="menu-cocoa-cut"><path/></clipPath>
    </defs>
    <path fill="url(#menu-cocoa)"/>
    <path fill="url(#menu-honey)" opacity=".68"/>
    <path fill="#ffe2af" opacity=".6"/>
  </svg><span class="tab-ink"></span>`;
  const [cut,fill,shine,glints]=$$('path',bar),ink=$('.tab-ink',bar);
  ink.style.clipPath='url(#menu-cocoa-cut)';
  const labels=tabs.map(tab=>{
    const label=document.createElement('span');
    label.textContent=tab.textContent;
    ink.append(label);
    return label;
  });
  // Центр, ширина, глубина и запаздывание отдельных подтёков.
  const drops=[
    [[.73,.195,.213,0],[.57,.108,.042,.08]],
    [[.43,.123,.075,.08],[.28,.157,.18,0]],
    [[.70,.117,.091,.09],[.53,.174,.216,0],[.26,.105,.065,.05]],
    [[.62,.21,.17,.025]],
    [[.76,.112,.127,.07],[.36,.196,.195,0]]
  ];
  const smooth=v=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t)};
  const mix=(a,b,t)=>a+(b-a)*t;
  let pools=[],flowFrame=0;
  function chocolateShape(surfaces,stream){
    let body='',light='',sparks='';
    for(const pool of surfaces){
      const {x,y,w,h,id,rise,gloss,recipe=drops[id]}=pool;
      if(h<.35||w<.35)continue;
      const p=(u,v)=>(x+(u-.5)*w)+' '+(y+(v-.5)*h);
      if(h<pool.size*.42){
        const k=smooth(h/(pool.size*.42));
        const f=.28-.185*k;
        body+='M'+p(0,.52)+' C'+p(0,f)+' '+p(.17,0)+' '+p(.5,0)
          +' C'+p(.82,0)+' '+p(1,f)+' '+p(1,.52)
          +' C'+p(1,1-f)+' '+p(.83,1)+' '+p(.5,1)
          +' C'+p(.18,1)+' '+p(0,1-f)+' '+p(0,.52)+'Z';
        sparks+='M'+p(.095,.45)+' Q'+p(.16,.06)+' '+p(.48,.13)+' Q'+p(.23,.18)+' '+p(.095,.45);
        continue;
      }
      const rim=Math.min(.34,.51*h/w);
      // Мягкие плечики у верхнего края, чуть более тяжёлый нижний край.
      const pinch=pool.pinch||0;
      const waist=.5+pinch*.055;
      const upper=pinch*.283,lower=pinch*.195;
      body+='M'+p(0,.52)+' C'+p(0,.19)+' '+p(rim*.38,.027)+' '+p(rim,.018)
        +' C'+p(rim+.1,.004)+' '+p(.39,.008+upper)+' '+p(waist,.008+upper)
        +' C'+p(.71,.008+upper)+' '+p(1-rim-.13,.004)+' '+p(1-rim,.018)
        +' C'+p(1-rim*.36,.025)+' '+p(1,.2)+' '+p(1,.52)
        +' C'+p(1,.81)+' '+p(1-rim*.32,.966)+' '+p(.845,.966);
      for(const [u,b,depth,lag] of pinch>0?[]:recipe){
        const v=rise>=1?1:smooth((rise-lag)/(1-lag));
        const d=depth*(v+pool.bounce*Math.sin(Math.PI*v));
        const foot=.966+d;
        const bend=.018*(1-v);
        body+=' L'+p(u+b*.5,.966)
          +' C'+p(u+b*.17,.966)+' '+p(u+b*.24+bend,foot)+' '+p(u+bend,foot)
          +' C'+p(u-b*.22+bend,foot)+' '+p(u-b*.1,.966)+' '+p(u-b*.5,.966);
        if(d>.075)sparks+='M'+p(u-b*.1+bend,foot-d*.46)+' Q'+p(u-b*.14+bend,foot)+' '+p(u+bend,foot-.035)
          +' Q'+p(u-b*.07+bend,foot-.06)+' '+p(u-b*.1+bend,foot-d*.46);
      }
      if(pinch>0){
        body+=' C'+p(.74,.966)+' '+p(.7,.966-lower)+' '+p(waist,.966-lower)
          +' C'+p(.36,.966-lower)+' '+p(.27,.966)+' '+p(.15,.966);
      }else body+=' L'+p(.15,.966);
      body+=' C'+p(rim*.25,.966)+' '+p(0,.8)+' '+p(0,.52)+'Z';
      const edge=rim*.24,reach=.48+.22*gloss;
      light+='M'+p(edge,.43)+' Q'+p(edge+.025,.081)+' '+p(rim+.03,.079)
        +' L'+p(reach,.098)+' Q'+p(rim,.127)+' '+p(rim*.8,.159)
        +' Q'+p(edge+.041,.215)+' '+p(edge,.43)+'Z'
        +' M'+p(.74,.085)+' Q'+p(.91,.065)+' '+p(.944,.325)
        +' Q'+p(.886,.131)+' '+p(.74,.085)+'Z';
      sparks+='M'+p(.115,.19)+' Q'+p(.15,.111)+' '+p(.254,.107)
        +' Q'+p(.165,.13)+' '+p(.115,.19);
    }
    // Короткий хвостик отделяется от капли. На дальних переходах он
    // скользит под буквами, а на телефоне — в просвете между рядами.
    if(stream){
      const {x,y,r,dir,tail}=stream;
      const p=(u,v)=>(x+u*dir)+' '+(y+v*r);
      body+='M'+p(-tail,0)+' C'+p(-tail,-.56*dir)+' '+p(-r*1.7,-dir)+' '+p(0,-dir)
        +' C'+p(1.55*r,-dir)+' '+p(1.55*r,dir)+' '+p(0,dir)
        +' C'+p(-r*1.7,dir)+' '+p(-tail,.59*dir)+' '+p(-tail,0)+'Z';
      sparks+='M'+p(-r,-.32)+' Q'+p(0,-1)+' '+p(.52*r,-.42)+' Q'+p(0,-.68)+' '+p(-r,-.32);
    }
    return {body,light,sparks};
  }
  function paintChocolate(stream){
    const {body,light,sparks}=chocolateShape(pools,stream);
    cut.setAttribute('d',body);
    fill.setAttribute('d',body);
    shine.setAttribute('d',light);
    glints.setAttribute('d',sparks);
  }
  function alignBar(animate) {
    cancelAnimationFrame(flowFrame);
    const origin=tablist.getBoundingClientRect();
    const bounds=tabs.map(tab=>tab.getBoundingClientRect());
    const boxes=bounds.map(({left,top,width:w,height:h},id)=>{
      const l=left-origin.left,t=top-origin.top;
      const label=labels[id];
      label.classList.toggle('current',active===id);
      label.style.cssText='left:'+l+'px;top:'+t+'px;width:'+w+'px;height:'+h+'px';
      return {id,x:l+w/2,y:t+h/2,w:w-2,h,size:h,rise:1,bounce:0,gloss:0};
    });
    const target=boxes[active];
    const settleBar=()=>{pools=[target];paintChocolate()};
    if(!animate||!pools.length){settleBar();return}
    const previous=pools.filter(p=>p.h>1);
    const source=previous.reduce((a,b)=>a.w*a.h>b.w*b.h?a:b,{w:0,h:0});
    if(!source.h){settleBar();return}
    const dx=target.x-source.x,dy=target.y-source.y;
    const dir=dx<0?-1:1,across=Math.abs(dy)>target.h*.68;
    const close=!across&&Math.abs(target.id-source.id)===1&&Math.abs(dx)<2.4*target.w;
    const lower=across&&dy<0?-1:1;
    const offset=Math.min(Math.abs(dx)*.32,target.w*.32);
    const startX=source.x+dir*offset,endX=target.x-dir*offset;
    const lane=across?(source.y+target.y)/2:target.y+target.h*.428;
    const seed=previous.find(p=>p.id===active)||{...target,x:endX,y:lane,w:0,h:0,rise:0};
    const clock=performance.now(),duration=close?545:575;
    function pour(now){
      const t=Math.max(0,(now-clock)/duration);
      if(t>=1){settleBar();return}
      // При повторном выборе собираем только уже видимые порции. Их
      // края замыкаются локально, без протягивания через остальные слова.
      // Между соседними вкладками передний край движется раньше заднего.
      // Пока шоколад тянется, в центре образуется плавная перетяжка.
      if(close&&source.id!==active&&previous.length===1){
        const ahead=smooth((t-.105)/.45),behind=smooth((t-.265)/.43);
        const left=dir>0?behind:ahead,right=dir>0?ahead:behind;
        const x1=mix(source.x-source.w/2,target.x-target.w/2,left);
        const x2=mix(source.x+source.w/2,target.x+target.w/2,right);
        const pinch=Math.min(1,Math.max(0,(ahead-behind)*1.85));
        const first=t<.21,rest=Math.sin(Math.PI*smooth((t-.66)/.33));
        pools=[{...target,id:first?source.id:target.id,
          x:(x1+x2)/2,y:mix(source.y,target.y,ahead)+pinch*target.h*.028,
          w:(x2-x1)*(1+.024*rest),h:mix(source.h,target.h,ahead)*(1-pinch*.066-.021*rest),
          rise:first?source.rise*(1-smooth(t/.105)):smooth((t-.695)/.305),
          pinch,gloss:-.97*pinch,bounce:.38}];
        paintChocolate();
        flowFrame=requestAnimationFrame(pour);
        return;
      }
      const drain=smooth(t/(close?.54:.38));
      const bloom=smooth((t-(close?.2:.315))/(close?.50:.396));
      const tension=Math.sin(Math.PI*smooth((t-.53)/.44));
      pools=previous.filter(p=>p.id!==active&&drain<1).map(p=>({
        ...p,x:p.x+(p===source?dir*offset:0)*drain,
        y:mix(p.y,p.y+lower*p.h*.41,drain),
        w:p.w*(1-drain),h:p.h*Math.pow(1-drain,.74),
        rise:p.rise*(1-smooth(t/.27)),gloss:drain*dir,bounce:0
      }));
      pools.push({...target,x:mix(seed.x,target.x,bloom),y:mix(seed.y,target.y,bloom),
        w:mix(seed.w,target.w,bloom)*(1+.026*tension),
        h:mix(seed.h,target.h,Math.pow(bloom,.76))*(1-.025*tension),
        rise:mix(seed.rise,1,smooth((t-.47)/.53)),bounce:.46,
        gloss:Math.sin(Math.PI*bloom)+tension*.36});
      const travel=(t-.12)/.37;
      let stream=null;
      if(travel>0&&travel<1&&Math.abs(dx)>.35*target.w&&source.id!==active){
        const weight=Math.sin(Math.PI*travel);
        const length=Math.abs(endX-startX);
        const reach=close?Math.min(target.w*.68,length*.93):Math.min(target.w*.85,length*.45);
        const r=target.h*(across?.105:.147)*weight;
        const tail=Math.max(r*1.68,reach*weight);
        stream={x:mix(startX,endX,smooth(travel))+dir*tail*.4,
          y:lane+(across?0:target.h*.025*weight),r,dir,tail};
      }
      paintChocolate(stream);
      flowFrame=requestAnimationFrame(pour);
    }
    flowFrame=requestAnimationFrame(pour);
  }
  function select(index,animate=true) {
    panelIntro?.cancel();
    active=index;
    groups.forEach((g,i)=>{
      tabs[i].setAttribute('aria-selected',String(index===i));
      tabs[i].tabIndex=index===i?0:-1;
      g.hidden=index!==i;
    });
    alignBar(animate);
    chapters.drink(index,animate);
    if(animate) panelIntro=groups[index].animate([{opacity:.55,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'});
  }
  tabs.forEach((tab,i)=>{
    const g=groups[i];
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls',g.id);
    g.setAttribute('role','tabpanel');
    g.setAttribute('aria-labelledby',tab.id);
    g.tabIndex=0;
    tab.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
      e.preventDefault();
      if(i!==active) select(i);
      const pos=menu.getBoundingClientRect();
      if(pos.height<=innerHeight+2 && Math.abs(pos.top)>1) menu.scrollIntoView({behavior:'smooth',block:'start'});
      if(location.protocol!=='file:') history.replaceState(null,'',tab.hash);
    });
    tab.addEventListener('keydown',e=>{
      const idx={Home:0,End:tabs.length-1,ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length}[e.key];
      if(idx===undefined)return;
      e.preventDefault();
      tabs[idx].focus({preventScroll:true});
      tabs[idx].click();
    });
  });
  function followHash(initial=false) {
    const index=tabs.findIndex(a=>a.hash===location.hash);
    if(initial || index!==-1) select(Math.max(index,0),false);
    const target=index>=0 ? $('#menu') : document.getElementById(location.hash.slice(1));
    if(target && target!==document.body && (initial || index>=0)) requestAnimationFrame(()=>target.scrollIntoView({behavior:'instant'}));
  }
  followHash(true);
  addEventListener('hashchange',()=>followHash());
  // Якорь цены ведёт к началу всего меню, включая заголовок и категории.
  function alignMenu(){
    const offset=$('.prices').getBoundingClientRect().top-menu.getBoundingClientRect().top;
    alignBar(false);
    menu.style.setProperty('--panel-start',offset+'px');
  }
  const sizeWatch=new ResizeObserver(alignMenu);
  sizeWatch.observe(tablist);
  sizeWatch.observe(menu);
  alignMenu();
  document.fonts.ready.then(alignMenu);
  if(tabs.some(tab=>tab.hash===location.hash)){
    const initialHash=location.hash;
    const restore=()=>{if(initialHash===location.hash && Math.abs(menu.getBoundingClientRect().top)<innerHeight*.65)menu.scrollIntoView({behavior:'instant'})};
    addEventListener('load',restore,{once:true});
  }

  // У каждого десерта своё место. Кнопка раскрывает оставшиеся фотографии в том же облаке.
  // Готовим следующую секцию до прокрутки к ней. Скрытые карточки
  // и видеоролики вне галереи не занимают канал на первом экране.
  const economical=!!navigator.connection?.saveData || /(^|-)2g$/.test(navigator.connection?.effectiveType||'');
  function warmImage(img){
    if(img.loading==='lazy')img.loading='eager';
    return img.decode().catch(()=>{});
  }
  function nearby(selector,prepare,distance=1.5){
    const watch=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        watch.unobserve(entry.target);
        prepare(entry.target);
      }
    },{rootMargin:Math.round(innerHeight*(economical ? .3 : distance))+'px 0px'});
    $$(selector).forEach(el=>watch.observe(el));
  }
  const warmSection=el=>$$('img',el).forEach(warmImage);
  nearby('#menu .blend.selected, .cinema, #visit .map',warmSection);
  // Обложка следующей категории нужна уже в начале перетекания шоколада.
  if(!economical)nearby('.tabs',()=>$$('.blend:not(.selected) img',menu).forEach(warmImage),.8);
  // Не ждём первого касания: за один экран до кнопки готовим первый ряд.
  if(!economical)nearby('.more-sweets',()=>{
    const first=matchMedia('(max-width:760px)').matches?5:7;
    for(const card of cards.slice(first,first+4)){
      const video=$('video',card);
      if(video)video.poster=video.dataset.poster;
      else warmSection(card);
    }
  },.7);
  nearby('.footer-word',()=>{
    for(const file of ['word.webp','flow.webp?v=2']){
      const image=new Image();
      image.fetchPriority='low';
      image.src='img/brand/cocoa-'+file;
    }
  });
  // В раскрытой галерее соседние ряды начинают движение до входа в кадр.
  // Во время открытия диалога действует общая пауза всех видимых превью.
  const drifting=new IntersectionObserver(entries=>{
    for(const entry of entries)entry.target.classList.toggle('out-of-view',!entry.isIntersecting);
  },{rootMargin:'100px 0px'});
  for(const card of cards)drifting.observe(card.parentElement);
  drifting.observe($('.sugar-air'));
  const more=$('.more-sweets');
  let lastExpand;
  const arrivals=[];
  // Если второе касание пришлось туда же, под пальцем уже может быть десерт.
  shelf.addEventListener('click',e=>{
    if(!lastExpand || !e.detail || e.timeStamp-lastExpand.time>340)return;
    if(Math.hypot(e.clientX-lastExpand.x,e.clientY-lastExpand.y)>28)return;
    e.preventDefault();
    e.stopPropagation();
  },true);
  more.addEventListener('click',e=>{
    const firstNew=matchMedia('(max-width:760px)').matches?5:7;
    const before=more.getBoundingClientRect().top;
    for(const animation of arrivals)animation.cancel();
    arrivals.length=0;
    const open=shelf.classList.toggle('open');
    more.setAttribute('aria-expanded',String(open));
    $('span',more).textContent=open?'Показать меньше':'Ещё десерты';
    if(open){
      lastExpand=e.detail ? {time:e.timeStamp,x:e.clientX,y:e.clientY} : null;
      const added=cards.slice(firstNew);
      added.forEach(warmSection);
      added.forEach((a,i)=>arrivals.push(a.parentNode.animate([
        {opacity:0,transform:'scale(.64)'},{opacity:1,transform:'scale(1.045)',offset:.7},{transform:'scale(1)'}
      ],{delay:36*i,duration:540,easing:'cubic-bezier(.22,.69,.22,1)',fill:'backwards'})));
      if(!e.detail)cards[firstNew].focus({preventScroll:true});
      const item=cards[firstNew].parentElement;
      const top=item.offsetTop-item.offsetHeight/2+shelf.getBoundingClientRect().top;
      if(top>innerHeight*.54)scrollBy({top:top-innerHeight*.23,behavior:'smooth'});
    }else{
      const newTop=scrollY+more.getBoundingClientRect().top;
      const target=newTop-Math.min(before,innerHeight*.85);
      scrollTo({top:Math.max(target,0),behavior:'instant'});
    }
    refreshLayout();
  });
  const captions=cards.map(card=>$('span',card).textContent.trim());
  const clips=cards.map(card=>{
    const movie=$('video',card);
    return movie ? {src:movie.dataset.src, preview:movie.dataset.preview||movie.dataset.src, paused:false} : null;
  });
  const indexOfCard=el=>cards.indexOf(el);
  function makeToggle(){
    const button=document.createElement('button');
    button.type='button';
    button.className='video-toggle round';
    button.innerHTML=`
      <svg aria-hidden="true" class="i" viewBox="0 0 24 24"><use href="#play"/></svg>
      <svg aria-hidden="true" class="i" viewBox="0 0 24 24"><use href="#pause"/></svg>`;
    return button;
  }
  function reflect(video,button,name) {
    button.classList.toggle('playing',!video.paused);
    button.setAttribute('aria-label',(video.paused?'Воспроизвести видео «':'Приостановить видео «')+name+'»');
  }
  function unload(video) {
    if(!video.hasAttribute('src'))return;
    video.pause();
    video.removeAttribute('src');
    video.load();
  }

  // У каждой карточки собственная пауза. Остановка одного видео не влияет на соседние.
  const previews=new Map();
  function syncMovie() {
    const blocked=document.hidden || !!$('dialog[open]');
    for(const entry of previews.values()){
      const {video,clip,button,index}=entry;
      const run=entry.visible && !blocked && !clip.paused;
      if(!run) {
        if(!video.paused)video.pause();
        continue;
      }
      if(!video.paused)continue;
      if(!video.hasAttribute('src'))video.src=clip.preview;
      // Браузер может отказать до первого жеста. Только кнопка меняет clip.paused.
      video.play().catch(()=>reflect(video,button,captions[index]));
    }
  }
  // Забираем обложки и первые кадры на подходе к галерее.
  // Воспроизведение запускается только когда ролик появляется на экране.
  nearby('.bubbles video',video=>{if(!video.poster)video.poster=video.dataset.poster});
  // Встроенный WebKit может ждать появления невидимого видео и не
  // завершить загрузку страницы. Сначала загружаем фото и шрифты.
  if(!economical){
    const warmClips=()=>nearby('.bubbles video',video=>{
      if(video.hasAttribute('src'))return;
      video.preload='auto';
      video.src=previews.get(video).clip.preview;
    },.8);
    if(document.readyState==='complete')warmClips();
    else window.addEventListener('load',warmClips,{once:true});
  }
  const inFrame=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting,intersectionRatio} of entries)
      previews.get(target).visible=isIntersecting && intersectionRatio>0;
    syncMovie();
  },{threshold:[0,.001]});

  cards.forEach((card,index)=>{
    const name=captions[index],clip=clips[index];
    card.setAttribute('aria-haspopup','dialog');
    if(!clip)return;
    const video=$('video',card),button=makeToggle();
    card.after(button);
    card.setAttribute('aria-label','Открыть видео «'+name+'»');
    video.muted=true;
    const entry={video,button,index,clip,visible:false};
    previews.set(video,entry);
    const update=()=>reflect(video,button,name);
    update();
    video.addEventListener('play',update);
    video.addEventListener('pause',update);
    button.addEventListener('click',()=>{
      clip.paused=!video.paused;
      entry.visible=true;
      syncMovie();
      update();
    });
  });
  // При прямой ссылке на галерею Safari иначе может ждать старта видео
  // до окончания загрузки страницы. Обложки доступны с первого кадра.
  const watchVideos=()=>previews.forEach(({video})=>inFrame.observe(video));
  if(document.readyState==='complete')watchVideos();
  else window.addEventListener('load',watchVideos,{once:true});
  $$('dialog').forEach(d=>new MutationObserver(syncMovie).observe(d,{attributes:true,attributeFilter:['open']}));

  const caption=$('figcaption',viewer);
  const player=document.createElement('div');
  player.className='viewer-player';
  player.hidden=true;
  player.innerHTML=`
    <video muted playsinline loop preload="none"></video>
    <div class="movie-controls">
      <input type="range" min="0" max="1" value="0" step="0.05" aria-label="Перемотка видео">
    </div>`;
  large.after(player);
  viewer.setAttribute('aria-label','Фото и видео десертов');
  $('.close',viewer).setAttribute('aria-label','Закрыть просмотр');
  caption.setAttribute('aria-atomic','true');
  const movie=$('video',player), toggle=makeToggle(), seek=$('input',player);
  seek.before(toggle);
  let current=0, movieWanted=false;
  function updateSeek() {
    const duration=Number.isFinite(movie.duration)?movie.duration:0;
    seek.disabled=!duration;
    seek.max=String(duration||1);
    seek.value=String(movie.currentTime);
    seek.setAttribute('aria-valuetext',Math.floor(movie.currentTime)+' из '+Math.ceil(duration)+' сек.');
    seek.style.setProperty('--played',(duration?100*movie.currentTime/duration:0)+'%');
  }
  function syncViewer(){
    if(document.hidden || !viewer.open || player.hidden || !movieWanted){
      if(!movie.paused)movie.pause();
    }else if(movie.paused){
      movie.play().catch(()=>reflect(movie,toggle,captions[current]));
    }
  }
  function toggleMovie(){
    movieWanted=movie.paused;
    syncViewer();
  }
  movie.addEventListener('play',()=>reflect(movie,toggle,captions[current]));
  movie.addEventListener('pause',()=>reflect(movie,toggle,captions[current]));
  movie.addEventListener('loadedmetadata',updateSeek);
  movie.addEventListener('timeupdate',updateSeek);
  movie.addEventListener('click',toggleMovie);
  toggle.addEventListener('click',toggleMovie);
  seek.addEventListener('input',()=>{
    movie.currentTime=seek.valueAsNumber;
    updateSeek();
  });
  function showImage(){
    movieWanted=false;
    player.hidden=true;
    const thumb=$('img',cards[current]);
    large.src=thumb?.currentSrc || cards[current].href;
    large.alt=captions[current];
    large.hidden=false;
  }
  movie.addEventListener('error',()=>{
    if(!viewer.open || !movie.error)return;
    showImage();
    caption.textContent=captions[current]+' · Видео недоступно';
  });
  // Сохраняем фокус и блокировку прокрутки до конца исчезновения подложки.
  const veil=$('.viewer-veil',viewer);
  let closing=false,closeTimer;
  function finishClose(){
    if(!closing)return;
    clearTimeout(closeTimer);
    closing=false;
    viewer.close();
  }
  function dismissViewer(){
    if(!viewer.open || closing)return;
    closing=true;
    viewer.classList.remove('presented');
    if(document.hidden)finishClose();
    else closeTimer=setTimeout(finishClose,450);
  }
  veil.addEventListener('transitionend',e=>{
    if(e.propertyName==='opacity' && closing)finishClose();
  });
  $('.close',viewer).addEventListener('click',dismissViewer);
  viewer.addEventListener('click',e=>{if(e.target===viewer)dismissViewer()});
  viewer.addEventListener('cancel',e=>{e.preventDefault();dismissViewer()});
  const background=$$('.header, #about, #vitrina .shelf-head, #vitrina li, #vitrina .more-sweets, #vitrina .sugar-air i, #menu');
  function showPhoto(i) {
    // Собираем видимые границы до изменения размеров и содержимого диалога.
    const visible=background.filter(el=>{
      const r=el.getBoundingClientRect();
      return r.bottom>0 && r.top<innerHeight && r.width>0;
    });
    current=cycle(i,cards.length);
    const name=captions[current], clip=clips[current];
    caption.textContent=name;
    unload(movie);
    if(clip){
      large.hidden=true;
      player.hidden=false;
      movie.poster=cards[current].href;
      movie.setAttribute('aria-label',name);
      movie.src=clip.src;
      movie.muted=true;
      updateSeek();
      reflect(movie,toggle,name);
    }else showImage();
    visible.forEach(el=>el.classList.add('viewer-behind'));
    viewer.showModal();
    // Фиксируем начальный кадр после выхода dialog из display:none.
    void veil.offsetWidth;
    viewer.classList.add('presented');
    if(clip){
      const preview=$('video',cards[current]);
      if(preview.readyState>=1 && preview.currentTime>0)movie.currentTime=preview.currentTime;
      movieWanted=true;
      syncViewer();
    }
  }
  viewer.addEventListener('close',()=>{
    if(viewer.open)return;
    $$('.viewer-behind').forEach(el=>el.classList.remove('viewer-behind'));
    clearTimeout(closeTimer);
    closing=false;
    viewer.classList.remove('presented');
    movieWanted=false;
    unload(movie);
    player.hidden=true;
    syncMovie();
  });
  function resumeMedia(){
    syncMovie();
    syncViewer();
  }
  document.addEventListener('visibilitychange',resumeMedia);
  window.addEventListener('pageshow',resumeMedia);
  window.addEventListener('focus',resumeMedia);
  // Повторяем play() в рамках пользовательского жеста, если автозапуск был заблокирован.
  document.addEventListener('click',resumeMedia);
  shelf.addEventListener('click',e=>{
    const card=e.target.closest('.dessert');
    if(!card||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    showPhoto(indexOfCard(card));
  });
  const ways=$$('.choices details');
  ways.forEach((item,i)=>item.addEventListener('toggle',()=>{
    if(!item.open) return;
    for(const other of ways) if(item!==other) other.open=false;
    chapters.shuffle(i);
  }));

  const copy=$('.copy'), notice=$('.copied');
  let erase;
  copy.addEventListener('click',async()=>{
    const addr='Краснодар, Кожевенная ул., 58';
    let ok=false;
    try{ await navigator.clipboard.writeText(addr); ok=true }catch{
      const field=document.createElement('textarea');
      field.style.cssText='position:fixed;inset:0 auto auto 0;opacity:0';
      field.value=addr;
      document.body.append(field);
      field.select();
      try{ ok=document.execCommand('copy') }catch{}
      field.remove();
      copy.focus({preventScroll:true});
    }
    if(!ok) {
      const range=document.createRange(),selection=getSelection();
      range.selectNodeContents($('.address strong'));
      selection.removeAllRanges();
      selection.addRange(range);
    }
    notice.textContent=ok?'Адрес скопирован':'Адрес выделен для копирования';
    clearTimeout(erase);
    erase=setTimeout(()=>notice.textContent='',2600);
  });
  $('.load-map').addEventListener('click',e=>{
    const map=$('.map'), frame=document.createElement('iframe');
    frame.title='Кофейня «Леденцы» на Яндекс Картах';
    frame.src=map.dataset.src;
    frame.allowFullscreen=true;
    map.append(frame);
    e.currentTarget.hidden=true;
    frame.focus({preventScroll:true});
  });


  const canTween=!!(window.gsap && window.ScrollTrigger);
  // На кнопках та же глазурь, что под активной категорией. На наведении
  // растягивается сам край шоколада без масштабирования букв и иконок.
  function coatButton(button,width,recipe){
    const chocolate=button.closest('#about,#visit')?'milk-chocolate':'menu-cocoa';
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','chocolate-shell');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('focusable','false');
    svg.setAttribute('viewBox','0 0 '+width+' 100');
    svg.setAttribute('preserveAspectRatio','none');
    svg.innerHTML='<path fill="url(#'+chocolate+')"/><path fill="url(#menu-honey)" opacity=".6"/><path fill="#ffe2af" opacity=".58"/>';
    const [base,edge,dots]=svg.children;
    const pool={x:width/2,y:50,w:width,h:100,size:100,recipe,rise:.7,bounce:0,gloss:0};
    function draw(){
      const {body,light,sparks}=chocolateShape([pool]);
      base.setAttribute('d',body);
      edge.setAttribute('d',light);
      dots.setAttribute('d',sparks);
    }
    draw();
    button.prepend(svg);
    button.classList.add('coated');
    if(!canTween)return;
    let hovered=false;
    const pour=active=>{
      if(hovered===active)return;
      hovered=active;
      gsap.to(pool,{rise:active?1:.7,gloss:active ? .58 : 0,
        duration:active ? .94 : .65,ease:'sine.inOut',overwrite:true,onUpdate:draw});
    };
    button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')pour(true)});
    button.addEventListener('pointerleave',()=>pour(false));
    button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))pour(true)});
    button.addEventListener('blur',()=>pour(false));
    button.addEventListener('pointercancel',()=>pour(false));
  }
  coatButton($('.primary'),455,[[.764,.082,.244,0],[.694,.043,.094,.1]]);
  coatButton($('.more-sweets'),383,[[.71,.067,.088,.09],[.30,.096,.224,0]]);

  coatButton($('#about .story .button'),384,[[.731,.09,.212,0],[.644,.049,.112,.12]]);
  coatButton($('.guest-link'),655,[[.78,.056,.197,0],[.724,.033,.091,.13],[.226,.042,.127,.09]]);
  coatButton($('#visit .contact .button'),476,[[.69,.06,.105,.15],[.29,.073,.198,0]]);
  coatButton($('.load-map'),545,[[.72,.067,.201,.06],[.36,.043,.114,.09]]);

  // Тонкая полоска тёплого шоколада под каждой ссылкой в шапке.
  $$('.header nav a,.header .phone').forEach((a,i)=>{
    const x=[83,37,71,55,96][i];
    const stroke=document.createElementNS('http://www.w3.org/2000/svg','svg');
    stroke.setAttribute('class','chocolate-trail');
    stroke.setAttribute('aria-hidden','true');
    stroke.setAttribute('focusable','false');
    stroke.setAttribute('viewBox','0 0 120 14');
    stroke.setAttribute('preserveAspectRatio','none');
    stroke.innerHTML=`
      <g transform="translate(${x} 3)">
        <g class="trail-drop">
          <path fill="#461a0b" d="M-9 0 C-3 0-3.8 3-3.2 6.5 C-2.7 11 2.8 11 3.2 6.5 Q3.4 0 9 0Z"/>
          <path fill="#e88e50" d="M-2.15 4 Q-2.4 8 .1 8 Q-1 7-2.15 4"/>
        </g>
      </g>
      <path fill="url(#menu-cocoa)" d="M0 3 Q1 .2 8 .5 Q34 1.2 78 .55 C91 .44 119 -1 120 2.5 Q120 5.7 109 5 Q64 4.7 12 5.1 Q-.1 5.4 0 3Z"/>
      <path fill="url(#menu-honey)" opacity=".6" d="M3 2.6 Q11 .1 43 2 Q18 1.9 3 2.6"/> `;
    a.append(stroke);
  });

  // Вращение стакана и смена композиций. Без WebGL остаётся кадр той же модели.
  const scene=$('.scene'), groupsArt=$$('.composition',scene);
  const canvas=$('.object canvas');
  if(canTween){
    gsap.registerPlugin(ScrollTrigger);
    // ResizeObserver, fonts.ready и load уже сводятся в один refreshLayout.
    // Двойной глобальный refresh здесь заставлял повторно измерять все сцены.
    ScrollTrigger.config({ignoreMobileResize:touchLayout,autoRefreshEvents:'none'});
  }
  let carousel,transition,activeArt=0,sceneVisible=false,drag=null;
  const floats=[];
  const shadow=$('.shadow',scene);
  let cup=null,drawing=false,loadStarted=false;
  // Отдельная локальная проверка на реальном экране. В обычной версии
  // дополнительный модуль не загружается и ещё один цикл кадров не нужен.
  const meter=new URLSearchParams(location.search).get('fps')==='1'?{draws:0}:null;
  if(meter)import('./frame-meter.js?v=22').then(({startMeter})=>startMeter(meter,()=>drawing));
  const pointer={x:0,y:0};
  const activeStage=()=>!document.hidden && sceneVisible && !$('dialog[open]');
  const prepared=new Map();
  function prepareArt(group){
    if(!prepared.has(group)){
      const pictures=$$('img',group).map(img=>{
        if(img.dataset.srcset)img.srcset=img.dataset.srcset;
        if(img.dataset.src)img.src=img.dataset.src;
        return warmImage(img);
      });
      prepared.set(group,Promise.all(pictures));
    }
    return prepared.get(group);
  }
  const firstScene=prepareArt(groupsArt[0]);
  firstScene.then(()=>{
    const room=$('#about .interior img');
    room.fetchPriority='high';
    warmSection($('#about .collage'));
    if(!economical && !document.hidden){
      prepareArt(groupsArt[1]).then(()=>prepareArt(groupsArt[2]));
    }
  });
  // Пока следующая композиция декодируется, оставляем текущую на месте.
  let artRequest=0;
  function initCup(){
    if(loadStarted||!window.makeCup||location.protocol==='file:') return;
    loadStarted=true;
    function lost(){
      if(!cup)return;
      cup.canvas.parentElement.classList.remove('model-ready');
      cup.dispose();
      cup=null;
      sync();
    }
    firstScene.then(()=>makeCup(canvas,lost,meter)).then(obj=>{
      cup=obj;
      cup.canvas.parentElement.classList.add('model-ready');
      sync();
    }).catch(()=>{ /* Статичный рендер в разметке уже виден. */ });
  }
  function drawCup(time){
    if(!cup)return;
    const t=time*.98;
    cup.pose(.2*Math.sin(t)+pointer.x*.67, .035*Math.cos(t*1.3)+pointer.y*.15);
  }
  function describeScene(){
    const name=groupsArt[activeArt].dataset.name;
    scene.setAttribute('aria-label','Показать следующую композицию. Сейчас «'+name+'», '+(activeArt+1)+' из '+groupsArt.length);
  }
  function autoplay(){
    carousel?.kill();
    if(!canTween) return;
    carousel=gsap.delayedCall(7.6,()=>changeArt(activeArt+1));
    sync();
  }
  function settle(){
    if(transition) {transition.progress(1); transition.kill();transition=null}
    for(const animation of floats)animation.cancel();
    floats.length=0;
  }
  // Передаём повторяющиеся движения композитору. Та же синусоида, что
  // в GSAP sine.inOut, с ошибкой интерполяции менее 0.00004 по прогрессу.
  const sine=Array.from({length:129},(_,i)=>(1-Math.cos(Math.PI*i/128))/2);
  const sineEase='linear('+sine.map(v=>v.toFixed(7)).join(',')+')';
  const supportsCurve=CSS.supports('animation-timing-function',sineEase);
  function floatLoop(el,pose,duration,delay=0){
    const frames=supportsCurve?[pose(0),pose(1)]:sine.map(pose);
    floats.push(el.animate(frames,{duration,delay,iterations:Infinity,
      direction:'alternate',easing:supportsCurve?sineEase:'linear'}));
  }
  function floatCurrent(){
    const layers=$$('.layer .float',groupsArt[activeArt]);
    const angles=layers.map(el=>parseFloat(getComputedStyle(el).getPropertyValue('--angle'))||0);
    layers.forEach((el,k)=>{
      const sign=k%2?-1:1;
      const main=el.closest('.object,.pastry'),fluid=el.closest('.spray,.foam');
      const spin=sign*(main?5.8:fluid?13:44);
      const dx=sign*(main?2:fluid?1:13),dy=sign*(main?4.8:fluid?2:24);
      floatLoop(el,t=>({transform:'translate('+(dx*t)+'%,'+(dy*t)+'%) rotate('+(angles[k]+spin*t)+'deg)'}),
        2080+(k%4)*430,k*120);
    });
    floatLoop(shadow,t=>({transform:'scaleX('+(1-.21*t)+')',opacity:.8-.34*t}),2540);
  }
  function changeArt(index,dir=1,enter=false){
    index=cycle(index,groupsArt.length);
    const request=++artRequest;
    prepareArt(groupsArt[index]).then(()=>{
      if(request===artRequest)showArt(index,dir,enter);
    });
  }
  function showArt(index,dir,enter){
    const prev=groupsArt[activeArt],next=groupsArt[index];
    settle();
    activeArt=index;
    describeScene();
    if(!canTween){
      prev.classList.remove('current');
      next.classList.add('current');
      return;
    }
    const tl=transition=gsap.timeline({defaults:{ease:'power3.out'},onComplete:()=>{
      if(prev!==next) prev.classList.remove('current');
      // clearProps перечитывает матрицу после каждого сброса. Возвращаем
      // нейтральную позу группе и убираем только наши inline-свойства.
      const layers=prev===next?$$('.arrival',next):[...$$('.arrival',prev),...$$('.arrival',next)];
      gsap.set(layers,{xPercent:0,yPercent:0,rotation:0,scale:1,opacity:1});
      for(const layer of layers){
        layer.style.removeProperty('transform');
        layer.style.removeProperty('opacity');
      }
    }});
    next.classList.add('current');
    if(prev!==next) {
      tl.to($$('.arrival',prev),{opacity:0,xPercent:-dir*27,yPercent:18,rotation:-dir*26,scale:.76,duration:.32,stagger:.013,ease:'power2.in'},0);
    }
    const start=enter?0:.18;
    tl.fromTo($$('.spray .arrival,.foam .arrival',next),{opacity:0,scale:.32,rotation:-100*dir},
      {opacity:1,scale:1,rotation:0,duration:1.13,stagger:.065,ease:'expo.out'},start+.035)
      .fromTo($('.object .arrival',next),{opacity:0,yPercent:-48,xPercent:18*dir,rotation:dir*37,scale:.7},
        {opacity:1,yPercent:0,xPercent:0,rotation:0,scale:1,duration:1.03,ease:'back.out(1.33)'},start)
      .fromTo($('.pastry .arrival',next),{opacity:0,yPercent:48,xPercent:-24*dir,rotation:-dir*55,scale:.65},
        {opacity:1,yPercent:0,xPercent:0,rotation:0,scale:1,duration:.94,ease:'back.out(1.42)'},start+.14)
      .fromTo($$('.layer[class*="bit"] .arrival',next),{opacity:0,scale:.46,xPercent:i=>i%2?130:-76,yPercent:175,rotation:-110*dir},
        {opacity:1,scale:1,xPercent:0,yPercent:0,rotation:0,stagger:.048,duration:.89,ease:'back.out(1.45)'},start+.16);
    floatCurrent();
    autoplay();
  }
  scene.setAttribute('role','button');
  scene.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight');
  scene.tabIndex=0;
  describeScene();
  scene.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight','Enter',' '].includes(e.key))return;
    e.preventDefault();
    if(e.repeat)return;
    const dir=e.key==='ArrowLeft'?-1:1;
    changeArt(activeArt+dir,dir);
  });
  // Активация экранным диктором не сопровождается событиями указателя.
  scene.addEventListener('click',e=>{if(e.detail===0)changeArt(activeArt+1)});
  scene.addEventListener('focus',sync);
  scene.addEventListener('blur',sync);

  scene.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0) return;
    drag={x:e.clientX,y:e.clientY,t:performance.now()};
    if(e.pointerType==='mouse')scene.setPointerCapture(e.pointerId);
    carousel?.pause();
  });
  scene.addEventListener('pointerup',e=>{
    if(!drag) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    const elapsed=performance.now()-drag.t;
    drag=null;
    if(Math.abs(dx)>Math.abs(dy)*1.25 && (Math.abs(dx)>46 || (Math.abs(dx)>16 && Math.abs(dx)/(elapsed+1)>.38))){
      const dir=-Math.sign(dx);
      changeArt(activeArt+dir,dir);
    }else if(Math.hypot(dx,dy)<12) changeArt(activeArt+1);
    else sync();
  });
  scene.addEventListener('pointercancel',()=>{drag=null;sync()});
  function sync(){
    const stage=activeStage(),stop=!stage||!!drag;
    const run=!!(cup && activeArt===0 && stage && canTween);
    if(run!==drawing){
      drawing=run;
      if(run)gsap.ticker.add(drawCup);
      else {gsap.ticker.remove(drawCup);cup?.pause()}
    }
    for(const animation of floats){
      if(stop && animation.playState!=='paused')animation.pause();
      else if(!stop && animation.playState==='paused')animation.play();
    }
    if(transition && transition.progress()<1)transition.paused(!stage);
    carousel?.paused(stop || scene.matches(':focus-visible'));
  }
  new IntersectionObserver(entries=>{
    const e=entries[entries.length-1];
    sceneVisible=e.isIntersecting && e.intersectionRatio>0;
    if(sceneVisible && canTween)initCup();
    sync();
  },{threshold:[0,.001]}).observe(hero);
  document.addEventListener('visibilitychange',sync);
  $$('dialog').forEach(d=>new MutationObserver(sync).observe(d,{attributes:true,attributeFilter:['open']}));

  function choreograph(){
    gsap.context(()=>{
      const clearChocolate=window.temperLettering?.($('#brand-title'));
      if(scrollY<20){
        gsap.timeline({defaults:{ease:'power3.out'}})
          .from('.primary',{opacity:0,duration:.49},.53)
          .from('.header,.hero-foot',{opacity:.15,duration:.55},.05);
      }
      const aimX=gsap.quickTo(pointer,'x',{duration:.72,ease:'power3.out'});
      const aimY=gsap.quickTo(pointer,'y',{duration:.72,ease:'power3.out'});
      const movers=$$('.composition').map(el=>({
        x:gsap.quickTo(el,'x',{duration:.72,ease:'power3.out'}),
        y:gsap.quickTo(el,'y',{duration:.72,ease:'power3.out'}),
        spin:gsap.quickTo(el,'rotation',{duration:.92,ease:'power3.out'})
      }));
      const stopFollowing=chapters.followPointer(hero,e=>{
        const rect=scene.getBoundingClientRect();
        const norm=v=>Math.max(-1,Math.min(1,v));
        const dx=e.type==='pointerleave'?0:norm(2*(e.clientX-rect.left)/rect.width-1);
        const dy=e.type==='pointerleave'?0:norm(2*(e.clientY-rect.top)/rect.height-1);
        aimX(dx);aimY(dy);
        movers.forEach(m=>{
          m.x(dx*rect.width*.022);m.y(dy*rect.height*.02);m.spin(dx*4-dy*1.5);
        });
      },()=>!!drag);
      const cover=gsap.timeline({scrollTrigger:{trigger:hero,start:'top top',end:'bottom top',scrub:.56},
        defaults:{duration:1,ease:'none'}});
      cover.to('.stage',{yPercent:21,rotation:18,scale:.8},0)
        .to('#brand-title',{yPercent:-21,rotation:-4,scale:.98},0);
      const closeChapters=chapters.reveal();
      gsap.from('.guest-quotes figure',{opacity:0,y:30,scale:.88,stagger:.13,duration:.72,ease:'back.out(1.38)',scrollTrigger:{trigger:'.guest-quotes',start:'top 94%',once:true}});
      return ()=>{
        stopFollowing();
        gsap.ticker.remove(drawCup);
        drawing=false;
        closeChapters();
        clearChocolate?.();
      };
    });
  }
  if(canTween){
    choreograph();
    if(scrollY<100)changeArt(activeArt,1,true);
    else { floatCurrent(); autoplay() }
    const resize=new ResizeObserver(refreshLayout);
    resize.observe($('.choices'));
    if(!touchLayout)resize.observe($('.prices'));
    document.fonts.ready.then(refreshLayout);
    if(document.readyState!=='complete')window.addEventListener('load',refreshLayout,{once:true});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshLayout()});
  }
})();
