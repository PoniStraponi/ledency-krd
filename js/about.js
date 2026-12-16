/* Обе детали проявляются один раз и остаются на своих местах. */
(() => {
  const collage = document.querySelector('#about .collage');
  if (!collage) return;
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    if (document.documentElement.classList.contains('moving')) collage.classList.add('composed');
    observer.disconnect();
  }, { threshold: .22 });
  observer.observe(collage);

  // Тёплый отсвет следует за указателем в пределах текущей фотографии.
  for (const photo of collage.querySelectorAll('.interior,.glimpse')) {
    let frame=0, x=0, y=0;
    function moveLight(){
      frame=0;
      const rect=photo.getBoundingClientRect();
      if(!rect.width || !rect.height)return;
      photo.style.setProperty('--light-x', (((x-rect.left)/rect.width*100-50)/1.12).toFixed(3)+'%');
      photo.style.setProperty('--light-y', (((y-rect.top)/rect.height*100-50)/1.12).toFixed(3)+'%');
    }
    photo.addEventListener('pointermove',event=>{
      if(event.pointerType!=='mouse' || !document.documentElement.classList.contains('moving'))return;
      x=event.clientX;
      y=event.clientY;
      if(!frame)frame=requestAnimationFrame(moveLight);
    },{passive:true});
  }
})();
