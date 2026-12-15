/* Повторяем шоколадную надпись обложки, без второй строки. */
(() => {
  'use strict';
  const word=document.querySelector('footer .footer-word');
  if(!word||!window.temperLettering||!window.IntersectionObserver)return;

  word.classList.add('will-glaze');
  const hint=document.querySelector('footer .snap-hint');
  hint?.addEventListener('click',()=>{
    const arrow=hint.querySelector('svg').getBoundingClientRect();
    const tip=arrow.left+arrow.width*.71;
    const letter=[...word.querySelectorAll('.snap-letter')].find(button=>{
      const r=button.getBoundingClientRect();
      return r.left<=tip && tip<r.right;
    });
    letter?.click();
  });
  const root=document.documentElement;
  let active=false, mode=null, clear;
  function refresh(){
    const next=!active?null:root.classList.contains('moving')?'full':
      root.classList.contains('subtle')?'subtle':'off';
    if(next===mode)return;
    clear?.();
    mode=next;
    clear=mode?window.temperLettering(word,{wordOnly:true,motion:mode}):null;
  }
  // Никаких фоновых циклов. Канвас живёт только пока виден логотип.
  new IntersectionObserver(entries=>{
    active=entries[entries.length-1].intersectionRatio>=.18;
    refresh();
  },{threshold:.18}).observe(word);
  new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['class']});
})();
