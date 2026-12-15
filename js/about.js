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
    photo.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || !document.documentElement.classList.contains('moving')) return;
      const rect = photo.getBoundingClientRect();
      photo.style.setProperty('--light-x', ((event.clientX - rect.left) / rect.width * 100).toFixed(1) + '%');
      photo.style.setProperty('--light-y', ((event.clientY - rect.top) / rect.height * 100).toFixed(1) + '%');
    }, { passive: true });
  }
})();
