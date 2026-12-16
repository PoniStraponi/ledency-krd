/* Пять карамелек из фирменного знака. Короткая волна без вечного цикла. */
(() => {
  const panel=document.querySelector('#reviews .candies');
  const root=document.documentElement;
  if(!panel || !panel.animate)return;
  const marks=Array.from(panel.querySelectorAll('.mark'));
  const sparkles=Array.from(panel.querySelectorAll('.glint'));
  let active=false;
  const soft=()=>root.classList.contains('subtle');
  const wave=[];
  function stop(){
    for(const effect of wave)effect.cancel();
    wave.length=0;
  }
  function cascade(focus=-1){
    if(!active || document.hidden || !root.matches('.moving,.subtle'))return;
    stop();
    const short=soft(), replay=focus>=0;
    marks.forEach((mark,i)=>{
      const delay=replay?Math.abs(focus-i)*74:90*i;
      const twist=(i-2)*12;
      const arrival=replay?
        [{transform:'none'},{transform:'translateY(-21%) rotate(9deg) scale(1.13)',offset:.35},{transform:'none'}]:
        [{opacity:0,transform:'translateY(50%) rotate('+twist+'deg) scale(.24,.58)'},
         {opacity:1,transform:'translateY(-13%) scale(.89,1.18)',offset:.45},
         {transform:'translateY(6%) scale(1.12,.91)',offset:.64},
         {transform:'translateY(-4%) scale(.96,1.04)',offset:.82},{transform:'none'}];
      wave.push(mark.animate(short?[{opacity:replay?1:.08},{opacity:1}]:arrival,
        {delay,duration:short?240:replay?510:730,easing:'cubic-bezier(.27,.64,.34,1)',fill:'backwards'}));
      const glint=sparkles[i];
      if(glint)wave.push(glint.animate(short?[{opacity:0},{opacity:1},{opacity:0}]:
        [{opacity:0,transform:'scale(.2) rotate(-60deg)'},{opacity:1,transform:'scale(1.32) rotate(5deg)',offset:.41},
         {opacity:0,transform:'scale(.46) rotate(76deg)'}],{delay:delay+(replay?80:360),duration:490,fill:'backwards'}));
    });
  }
  new IntersectionObserver(([entry])=>{
    active=entry.intersectionRatio>.25;
    if(active)cascade();else stop();
  },{threshold:[0,.28]}).observe(panel);
  const pulse=e=>{
    const i=marks.indexOf(e.target.closest('.mark'));
    if(i!==-1)cascade(i);
  };
  panel.addEventListener('pointerdown',pulse);
  panel.addEventListener('pointerover',e=>{
    if(e.pointerType==='mouse'&&!panel.contains(e.relatedTarget))pulse(e);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  new MutationObserver(()=>{if(active)cascade();if(!root.matches('.moving,.subtle'))stop()})
    .observe(root,{attributes:true,attributeFilter:['class']});
})();
