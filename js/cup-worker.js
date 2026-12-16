import {createCup} from './cup-render.js?v=21';

let cup;
self.onmessage=({data})=>{
  if(data.canvas){
    const {canvas,textures,width}=data;
    canvas.addEventListener('webglcontextlost',()=>self.postMessage('lost'));
    // CanvasTexture одинаково ориентирована в обоих путях. Для ImageBitmap
    // разные реализации WebGL игнорируют флаг переворота по вертикали.
    const sources=textures.map(bitmap=>{
      const surface=new OffscreenCanvas(bitmap.width,bitmap.height);
      surface.getContext('2d').drawImage(bitmap,0,0);
      bitmap.close();
      return surface;
    });
    cup=createCup(canvas,sources,width);
    self.postMessage('ready');
    return;
  }
  cup.pose(data.yaw,data.pitch,data.width);
  self.postMessage('drawn');
};
