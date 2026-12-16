// Включается только по ?fps=1. Никаких запросов статистики или записи в хранилище.
// rAF считает вызовы браузера, 3D — переданные рендереру позы, включая Worker.
export function startMeter(meter,isDrawing){
  const panel=document.createElement('button');
  panel.type='button';
  panel.setAttribute('aria-label','Скрыть показатели плавности');
  panel.title='Вызовы страницы и обновления 3D за секунду. Нажмите, чтобы скрыть';
  panel.style.cssText='position:fixed;inset:auto 12px max(12px,env(safe-area-inset-bottom)) auto;'+
    'z-index:9999;contain:content;background:#40200f;color:#fff4ea;border:1px solid #fcb598;'+
    'border-radius:16px;padding:10px 14px;cursor:pointer;font:600 12px/1.5 monospace;white-space:pre';
  const text=document.createTextNode('Замер плавности…   ×');
  panel.append(text);
  document.body.append(panel);
  let first,previous,raf,frames,stalls,draws;
  function reset(t){
    first=previous=t;
    frames=stalls=0;
    draws=meter.draws;
  }
  function tick(t){
    if(first==null)reset(t);
    else {
      frames++;
      if(t-previous>50.5)stalls++;
      previous=t;
      const ms=t-first;
      if(ms>=1000){
        const page=Math.round(frames*1000/ms);
        const cup=isDrawing()?Math.round((meter.draws-draws)*1000/ms):'—';
        text.data='rAF '+page+'  ·  3D '+cup+'  ·  >50 мс '+stalls+'   ×';
        reset(t);
      }
    }
    raf=requestAnimationFrame(tick);
  }
  function visibility(){
    cancelAnimationFrame(raf);
    first=null;
    if(!document.hidden)raf=requestAnimationFrame(tick);
  }
  panel.addEventListener('click',()=>{
    document.removeEventListener('visibilitychange',visibility);
    cancelAnimationFrame(raf);
    panel.remove();
  },{once:true});
  document.addEventListener('visibilitychange',visibility);
  visibility();
}
