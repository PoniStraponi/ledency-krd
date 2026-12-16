import * as T from './lib/three.module.min.js';

// Одна модель, одни материалы и одно разрешение для обоих путей рендеринга.
export function createCup(canvas, sources, width, meter) {
  // Браузер выбирает графический адаптер с учётом экрана и питания.
  const options={alpha:true,antialias:true,powerPreference:'default'};
  const gl=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options);
  if(!gl)throw new Error('WebGL unavailable');
  const [print,label]=sources.map(source=>{
    const texture=new T.CanvasTexture(source);
    texture.wrapT=texture.wrapS=T.RepeatWrapping;
    texture.anisotropy=4;
    return texture;
  });
  const render=new T.WebGLRenderer({canvas,context:gl,...options});
  render.sortObjects=false;
  // Угол и размер составляют единый кадр. Не очищаем холст между resize и render.
  let previousWidth=0;
  const scene = new T.Scene();
  scene.matrixAutoUpdate = false;
  // The projected rim and foot share an axis, with a shallower ellipse at the foot.
  const distance = 13.5;
  const camera = new T.PerspectiveCamera(2*Math.atan(1.4/distance)*180/Math.PI,4/5,.1,30);
  camera.position.z = distance;
  camera.updateMatrixWorld();
  camera.matrixWorldAutoUpdate = false;
  const cup = new T.Group();
  scene.add(cup);
  function surface(profile,kind) {
    const geo = new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),128);
    const ao = new Float32Array(geo.attributes.position.count);
    for(let i=0;i<ao.length;i++) ao[i] = profile[i%profile.length][2] ?? 1;
    geo.setAttribute('occlusion',new T.BufferAttribute(ao,1));
    const mat = new T.ShaderMaterial({
      uniforms: {paper:{value:print},seal:{value:label}},
      vertexShader:`
        attribute float occlusion;
        varying vec3 p,n;
        varying float ao;
        void main(){
          p=position;
          n=normalMatrix*normal;
          ao=occlusion;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D paper,seal;
        varying vec3 p,n;
        varying float ao;
        float grain(vec2 st) {
          vec3 q = fract(vec3(st.xyx) * .1031);
          q += dot(q,q.yzx+33.33);
          return fract((q.x+q.y)*q.z)-.5;
        }
        float band(float z,float width){return exp(-z*z/(width*width));}
        void main() {
          vec3 N=normalize(n);
          float a=atan(p.x,p.z);
          vec2 uv=vec2(a*.318309886,p.y*.53);
          float g=grain(floor(vec2(a*.57+p.z*.1,p.y+p.z*.2)*455.));
          float key = max(0.,dot(N,normalize(vec3(-.72,.42,.67))));
          float glow = max(0.,dot(N,normalize(vec3(.94,.28,-.43))));
          vec3 color;
          #if KIND == 0
            vec3 ink=texture2D(paper,uv+vec2(.17,.14)).rgb;
            // Rolled and glued edge at the foot.
            ink=mix(vec3(.93,.68,.49),ink,smoothstep(-1.134,-1.129,p.y));
            float r=length(p.xz);
            vec2 pos=vec2(a*r*.945,p.y+.143+(1.-cos(a))*.069);
            float rad=.457;
            float d=length(pos)-rad;
            float shade=length(pos-vec2(.011,-.014))-rad;
            ink*=1.-.33*exp(-max(0.,shade)*56.)-.13*exp(-max(0.,shade)*16.);
            vec2 logo=mat2(.97,-.243,.243,.97)*pos;
            vec3 decal=texture2D(seal,.5+logo/(2.*rad)*.994).rgb;
            ink=mix(decal,ink,smoothstep(-.002,.002,d));
            ink+=band(d+.002,.0022)*.18*clamp((pos.y-pos.x)*2.1,0.,1.);
            float diffuse=.57+.49*key+.25*glow+.086*max(N.z,0.);
            float lip=max(0.,.824-p.y);
            float shadow=1.-.51*exp(-lip*33.)-.14*exp(-lip*8.);
            color=ink*diffuse*shadow*ao;
            color*=mix(vec3(1.,.83,.77),vec3(1.,.985,.957),key);
            color+=vec3(.039,.015,.006)+.055*band(N.x+.38,.29)*shadow;
            color+=g*.039;
          #elif KIND == 1
            // Softbox reflections, top strip and rim light on satin plastic.
            vec3 R=reflect(vec3(0.,0.,-1.),N);
            vec3 warm=vec3(1.,.89,.84);
            float panel=band(N.x+.43,.235)*band(N.y-.10,.54);
            float rim=band(N.x-.96,.055)*band(N.y,.49);
            float edge=pow(1.-max(0.,N.z),4.);
            float soft=band(R.y-.69,.18)*band(R.x+.40,.57);
            float strip=band(R.y-.87,.052)*band(R.x+.22,.50);
            float top=max(N.y,0.);
            color=vec3(.102,.035,.019)+vec3(.123,.067,.05)*key;
            color+=warm*(panel*.37+rim*.19+edge*.065+soft*.37+strip*.52);
            color+=warm*top*top*(.09+.13*band(p.x+.24,.49));
            color+=vec3(.08,.034,.018)*glow;
            color*=ao;
            if(p.y>1.125) {
              vec2 q=mat2(.888,.46,-.46,.888)*(p.xz-vec2(.267,.5));
              float slit=length(vec2(max(0.,abs(q.x)-.071),q.y))-.045;
              color=mix(vec3(.042,.012,.007),color,smoothstep(-.003,.003,slit));
              color+=band(slit-.005,.005)*.3;
            }
            color+=g*(.035+.08*panel);
          #else
            color=vec3(.82,.56,.395)*ao;
          #endif
          gl_FragColor=vec4(color,1.);
        }`,
        defines:{KIND:kind},
    });
    const mesh = new T.Mesh(geo,mat);
    // Вращается только общая группа, все детали остаются в поле камеры.
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    cup.add(mesh);
  }
  surface([[.498,-1.15,.66],[.509,-1.155,.76],[.526,-1.155,.73],[.535,-1.15,.83],[.539,-1.14],[.541,-1.13],[.704,.855]],0);
  surface([[0,-1.12],[.491,-1.12,.66],[.498,-1.15,.62]],2);
  surface([
    [.695,.826,.48],[.732,.816,.54],[.762,.816,.78],[.768,.819],[.769,.823],[.768,.827],[.764,.831],
    [.743,.884],[.741,.895,.88],[.74,.90,.63],[.739,.902,.58],[.742,.906,.70],
    [.744,.911],[.745,.921],[.745,.948],[.743,.958],[.739,.967],[.732,.971],[.725,.973],
    [.697,.973,.60],[.689,.969,.46],[.685,.961,.36],[.683,.951,.34],[.679,.946,.41],
    [.672,.947,.48],[.668,.955,.63],[.663,.979,.85],[.628,1.132],[.627,1.138],
    [.625,1.142],[.622,1.144],[.614,1.145],[.502,1.145],[.487,1.144],
    [.481,1.14],[.479,1.135,.75],[.475,1.099,.62],[.471,1.09,.55],[.466,1.087,.58],[.45,1.085,.69],[.41,1.085],[0,1.085]
  ],1);
  function pose(yaw,pitch,width){
    if(previousWidth===width && cup.rotation.x===.193+pitch && cup.rotation.y===yaw)return;
    if(previousWidth!==width){
      render.setSize(width,width*1.25,false);
      previousWidth=width;
    }
    cup.rotation.set(.193+pitch,yaw,0,'XYZ');
    render.render(scene,camera);
    if(meter)meter.draws++;
  }
  pose(0,0,width);
  return {canvas,pose,dispose(){
    cup.children.forEach(o=>{o.geometry.dispose();o.material.dispose()});
    print.dispose();label.dispose();render.dispose();
  }};
}
