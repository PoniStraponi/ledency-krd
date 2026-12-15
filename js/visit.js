(() => {
  const section = document.getElementById('visit');
  const root = document.documentElement;
  const find = selector => section.querySelector(selector);
  const city = find('.city'), map = find('.map'), load = find('.load-map');
  const door = find('.front-door');
  const enter = document.querySelector('.entrance');
  const animations = new Set();
  let active = false;

  door.addEventListener('click', () => enter.showModal());

  // Сохранить возможность вернуться к схеме после открытия Яндекс Карт.
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'back-to-city';
  back.textContent = 'Вернуться к схеме';
  back.addEventListener('click', () => {
    find('.map iframe')?.remove();
    back.remove();
    city.hidden = false;
    load.hidden = false;
    load.focus({preventScroll:true});
    revealPin();
  });
  new MutationObserver(() => {
    if (!find('.map iframe') || back.isConnected) return;
    stop();
    city.hidden = true;
    map.append(back);
  }).observe(map, {childList:true});

  function stop(){
    for (const effect of animations) effect.cancel();
    animations.clear();
  }
  function animate(el, frames, duration, delay=0, easing='cubic-bezier(.25,.65,.25,1)'){
    const effect = el.animate(frames, {duration,delay,easing,fill:'backwards'});
    animations.add(effect);
    effect.onfinish = effect.oncancel = () => animations.delete(effect);
  }
  function revealPin(){
    if (!active || city.hidden || document.hidden || !city.animate) return;
    const subtle = root.classList.contains('subtle');
    if (!subtle && !root.classList.contains('moving')) return;
    stop();
    animate(door, [{transform:'translateY(0)'},{transform:subtle?'translateY(-1.5%)':'translateY(-4%)'},{transform:'translateY(0)'}],subtle?360:790,subtle?0:180,'ease-in-out');
    if (!subtle) {
      section.querySelectorAll('.coffee-grain').forEach((bean,index) => {
        animate(bean,[{transform:'translateY(-29%) rotate(-32deg)'},{transform:'translateY(0) rotate(0)'}],1210,index*86);
      });
    }
  }
  new IntersectionObserver(([entry]) => {
    active = entry.intersectionRatio >= .23;
    if (active) revealPin(); else stop();
  },{threshold:.23}).observe(map);
  new MutationObserver(() => {
    if (root.matches('.quiet:not(.subtle)')) stop();
    else revealPin();
  }).observe(root,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',() => {if(document.hidden)stop()});
})();
