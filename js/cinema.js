/* Момент смены сцены задаёт прокрутка, а не таймер. */
(() => {
  const box=document.querySelector('#ways .cinema');
  const root=document.documentElement;
  const {gsap}=window;
  if(!box||!gsap)return;
  const intro=box.querySelector('.film-intro'),invite=box.querySelector('.coffee-invitation');
  const sticker=box.querySelector('.cinema-art');
  const quotes=box.querySelectorAll('.dialogue span');
  const art=box.querySelectorAll('.coffee-still img');
  const copy=box.querySelectorAll('.invitation-copy > *');
  const stage=box.parentElement;
  const resizeEvent=root.style.getPropertyValue('--page-height')?'layoutresize':'resize';
  let context=null,mode='';
  function sync(){
    const next=root.classList.contains('moving')?'full':root.classList.contains('subtle')?'subtle':'off';
    if(next===mode)return;
    mode=next;
    context?.revert();
    context=null;
    box.classList.toggle('projecting',mode!=='off');
    if(mode==='off')return;
    context=gsap.context(()=>{
      const soft=mode==='subtle';
      let changed=false;
      function accessible(){
        intro.inert=pinned && changed;
        invite.inert=pinned && !changed;
        intro.setAttribute("aria-hidden",String(intro.inert));
        invite.setAttribute("aria-hidden",String(invite.inert));
      }
      const show=gsap.timeline({paused:true,defaults:{ease:'power3.out'}})
        .fromTo(sticker,soft?{opacity:0}:{xPercent:-72,rotation:-12,opacity:0},
          {xPercent:0,rotation:-3,opacity:1,duration:soft?.25:.63,ease:soft?'none':'back.out(1.25)'},0)
        .fromTo(quotes,{yPercent:soft?0:18,opacity:0},{yPercent:0,opacity:1,duration:.36,stagger:.26},.06);
      const change=gsap.timeline({paused:true,defaults:{ease:'power3.out'}})
        .fromTo(intro,{opacity:1,xPercent:0},{opacity:0,xPercent:soft?0:-9,duration:.26,ease:'power1.in'},0)
        .fromTo(invite,{opacity:0},{opacity:1,duration:.19},.19)
        .fromTo(art,{scale:soft?1:.62,yPercent:soft?0:14,rotation:soft?0:-12,opacity:0},
          {scale:1,yPercent:0,rotation:0,opacity:1,duration:soft?.26:.62,stagger:.055,ease:soft?'none':'back.out(1.44)'},.17)
        .fromTo(copy,{opacity:0,y:soft?0:15},{opacity:1,y:0,duration:.31,stagger:.09},.2);
      // Одна смена за проход. Точка возврата чуть ниже, чтобы от лёгкого
      // движения пальца в обратную сторону кадры не сменяли друг друга.
      let pinned=null,visible=false,phase=-1,frame=0,travel=1;
      let stickyTop=0, previousHeight=0;
      function display(next,immediate=false){
        changed=next;
        accessible();
        if(next)show.progress(1).pause();
        if(immediate)change.progress(next?1:0).pause();
        else if(next)change.timeScale(soft?2:1.32).play();
        else change.timeScale(soft?3:2.05).reverse();
      }
      function paint(){
        frame=0;
        if(!visible||!pinned||document.hidden)return;
        // В начале и конце sticky браузер ограничивает смещение
        // интервалом 0…travel. Для обоих порогов достаточно одной координаты.
        const progress=(stickyTop-stage.getBoundingClientRect().top)/travel;
        const side=progress>(phase===1?.4:.52)?1:0;
        if(phase===side)return;
        const entered=phase===-1;
        phase=side;
        display(side===1,entered);
        if(entered&&!side)show.restart();
      }
      function schedule(){
        if(!frame&&visible&&pinned&&!document.hidden)frame=requestAnimationFrame(paint);
      }
      // В невысоком окне каждый кадр входит в экран самостоятельно.
      let invitationIn;
      const stacked=new IntersectionObserver(entries=>{
        if(pinned)return;
        for(const {target,isIntersecting} of entries){
          if(target===intro){
            if(isIntersecting)show.restart();
            else show.pause();
          } else if(isIntersecting){
            invitationIn?.cancel();
            invitationIn=invite.animate([
              {opacity:0,transform:'translateY(24px)'},
              {opacity:1,transform:'translateY(0)'}
            ],{duration:540,easing:'cubic-bezier(.16,1,.3,1)'});
          }
        }
      },{rootMargin:'-65px 0px 0px'});
      function fit(){
        const h=Math.max(intro.offsetHeight,invite.offsetHeight);
        if(h!==previousHeight){
          stage.style.setProperty('--cinema-height',h+'px');
          previousHeight=h;
        }
        const available=parseFloat(root.style.getPropertyValue('--page-height'))||window.innerHeight;
        const canHold=h+110<=available;
        if(canHold!==pinned){
          pinned=canHold;
          stage.classList.toggle('hold',pinned);
          phase=-1;
          if (!pinned) {
            show.progress(1).pause();
            change.progress(1).pause();
            gsap.set(intro,{opacity:1,xPercent:0});
            stacked.observe(intro);
            stacked.observe(invite);
          } else {
            stacked.disconnect();
            invitationIn?.cancel();
            change.progress(0).pause();
            changed=false;
          }
          accessible();
        }
        if(!pinned)return;
        stickyTop=parseFloat(getComputedStyle(box).top)||0;
        travel=Math.max(1,stage.offsetHeight-box.offsetHeight);
        schedule();
      }
      function visibility(){
        if(!visible||document.hidden){
          show.pause();change.pause();
          return;
        }
        if(!pinned){
          show.resume();
          return;
        }
        if(phase!==-1){
          if(!changed)show.resume();
          change.resume();
        }
        paint();
      }
      const watch=new IntersectionObserver(entries=>{
        visible=entries.at(-1).isIntersecting;
        if(!visible)phase=-1;
        visibility();
      },{rootMargin:'-65px 0px 0px'});
      const resize=new ResizeObserver(fit);
      fit();
      resize.observe(intro);
      resize.observe(invite);
      watch.observe(box);
      window.addEventListener(resizeEvent,fit);
      window.addEventListener('scroll',schedule,{passive:true});
      document.addEventListener('visibilitychange',visibility);
      return ()=>{
        cancelAnimationFrame(frame);
        watch.disconnect();
        stacked.disconnect();
        invitationIn?.cancel();
        resize.disconnect();
        window.removeEventListener(resizeEvent,fit);
        window.removeEventListener('scroll',schedule);
        stage.classList.remove('hold');
        stage.style.removeProperty('--cinema-height');
        invite.inert=intro.inert=false;
        intro.removeAttribute('aria-hidden');
        invite.removeAttribute('aria-hidden');
        document.removeEventListener('visibilitychange',visibility);
      };
    },box);
  }
  sync();
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']});
})();
