/* Только нижний оттиск. Все размеры рельефа — в координатах исходного логотипа. */
(() => {
  'use strict';
  const {min,max,abs,sqrt,sin,cos,PI}=Math;
  const unit=x=>max(0,min(1,x));
  const ease=x=>{x=unit(x);return x*x*(3-2*x)};
  const mix=(a,b,u)=>a+(b-a)*u;
  const berries=[
    ['Малина', [77,0,10],[198,4,36],[255,65,57]],
    ['Клубника',[77,1,13],[219,13,28],[255,96,60]],
    ['Вишня',[52,0,18],[164,1,35],[255,39,74]],
    ['Смородина',[59,0,28],[141,3,57],[240,38,95]]
  ];
  const flavors=[0,1,2,0,3,1,2];
  const colors=[];
  function lighting(which){
    if(colors[which])return colors[which];
    const [,shadow,body,clear]=berries[which];
    const table=new Uint32Array(65536);
    const bell=x=>Math.exp(-x*x);
    // У однокоординатных составляющих блика всего 256 разных значений.
    const axis=Array.from({length:256},(_,i)=>{
      const a=(i-128)/127;
      return {a, bounceX:bell((a-.17)/.64),bounceY:bell((a-.59)/.34),
        softY:bell((a+.3)/.19),fineY:bell((a+.27)/.19),edgeX:bell((a-.02)/.23),
        sideX:.73*bell((a-.57)/.071),sideY:bell((a-.1)/.32),
        rimY:.43*bell((a-.72)/.06),rimX:bell((a-.21)/.35),
        glowX:.13*bell((a+.22)/.23),glowY:bell((a+.33)/.27)};
    });
    const highlight=[255,246,233];
    for(let i=0;i<65536;i++){
      const x=axis[i&255],y=axis[i>>8],u=x.a,v=y.a;
      const z=sqrt(max(0,1-u*u-v*v));
      const key=unit(.64*z-.45*u-.58*v);
      const bounce=y.bounceY*x.bounceX,edge=(1-z)**3;
      const lit=unit(.23+.75*key+.27*bounce-edge*.32);
      const glaze=unit(1.48*bell((u+.32+v*.19)/.081)*y.softY
        +.85*bell((u+.44+v*.2)/.027)*y.fineY
        +1.25*bell((v+.46-.16*u)/.044)*x.edgeX
        +x.sideX*y.sideY+y.rimY*x.rimX+x.glowX*y.glowY+.22*edge);
      const clarity=.64*bounce+.23*key**5;
      let c=0;
      for(let j=0;j<3;j++){
        const hue=mix(mix(shadow[j],body[j],lit),clear[j],clarity);
        c|=Math.round(mix(hue,highlight[j],glaze))<<(8*j);
      }
      table[i]=c;
    }
    return colors[which]=table;
  }
  // Таблицы всех четырёх вкусов готовятся вне главного потока, пока
  // появляются буквы. Путь без Worker вычисляет только запрошенный вкус.
  if(typeof document==='undefined'){
    const tables=berries.map((_,i)=>lighting(i));
    self.postMessage(tables,tables.map(t=>t.buffer));
    self.close();
    return;
  }
  const source=document.currentScript?.src;
  let warming=false;
  function warmLighting(){
    if(warming || !source || !window.Worker || berries.every((_,i)=>colors[i]))return;
    try {
      const worker=new Worker(source);
      warming=true;
      worker.onmessage=({data})=>{
        data.forEach((table,i)=>{colors[i]=table});
        warming=false;
      };
      worker.onerror=event=>{
        event.preventDefault();
        worker.terminate();
        warming=false;
      };
    } catch { /* Доступ к Worker может быть ограничен политикой браузера. */ }
  }

  function random(seed){
    let state=seed|0;
    return ()=>{state=state*16807%2147483647;return state/2147483647};
  }
  function surface(w,h){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    return c.getContext('2d');
  }
  // Неровности джема, кусочки мякоти и косточки движутся вместе с массой.
  function pulp(w,h,rand,which){
    const relief=new Float32Array(w*h),tint=new Float32Array(w*h);
    for(let n=0;n<1500;n++){
      const x=rand()*w,y=rand()*h;
      const pip=n<220&&which<2;
      const r=pip?1+rand()*1.25:.75+rand()**3*9;
      const tall=pip?1.67:1+rand()*.45,theta=rand()*PI;
      const c=cos(theta),s=sin(theta);
      const amp=pip?.68:(rand()-.25)*min(r,6)*.56;
      const pigment=pip?1.42:(rand()-.59)*1.1;
      for(let j=max(0,Math.floor(y-r*tall));j<min(h,y+r*tall);j++){
        for(let i=max(0,Math.floor(x-r*tall));i<min(w,x+r*tall);i++){
          const a=((i-x)*c+(j-y)*s)/r,b=((j-y)*c-(i-x)*s)/(r*tall);
          const d=1-a*a-b*b;
          if(d<=0)continue;
          const p=i+j*w;
          relief[p]+=amp*d*d;
          tint[p]+=pigment*d;
        }
      }
    }
    return [relief,tint];
  }
  function preserve(id,rand){
    const which=flavors[id],color=lighting(which);
    const scale=2,w=144,h=256,ox=36,oy=26;
    const g=surface(w,h),pixels=g.createImageData(w,h);
    const dst=new Uint32Array(pixels.data.buffer),z=new Float32Array(w*h);
    const [noise,tint]=pulp(w,h+116,rand,which);
    const seed=rand()*6.28,dir=rand()<.5?-1:1;
    const drift=dir*(1.9+rand()*3.6);
    const width=6.7+rand()*2.1,speed=.85+rand()*.36;
    const span=[45,32,55,43,35,39,42][id];
    // По мере роста капли расширяем область расчёта и загрузки пикселей.
    let left=w,right=0,top=h,last=0,settled=false;
    function stamp(ctx,x,y){
      ctx.save();
      ctx.shadowOffsetY=3;ctx.shadowOffsetX=1;ctx.shadowBlur=5;ctx.shadowColor='#220000bd';
      ctx.drawImage(g.canvas,x-ox,y-oy,w/scale,h/scale);
      ctx.restore();
    }
    function mound(x,y,r,b,skew=0){
      if(r<.1||b<.1)return;
      x=(x+ox)*scale;y=(y+oy)*scale;r*=scale;b*=scale;
      const bottom=min(h-2,Math.ceil(y+b));
      const extent=r+abs(skew)*scale;
      left=min(left,max(2,Math.floor(x-extent)));
      right=max(right,min(w-2,Math.ceil(x+extent)));
      top=min(top,max(2,Math.floor(y-b)));
      last=max(last,bottom);
      for(let j=max(2,Math.floor(y-b));j<bottom;j++){
        const d=(j-y)/b,rr=r*r*(1-d*d);
        const mid=x+skew*d*scale;
        for(let i=max(2,Math.floor(mid-r));i<min(w-2,mid+r);i++){
          const sq=rr-(i-mid)**2;
          if(sq<=0)continue;
          const k=i+j*w,a=z[k],v=sqrt(sq);
          const join=max(0,min(6,v*.63)-abs(v-a));
          z[k]=max(v,a)+join*join/24;
        }
      }
    }
    return function draw(ctx,x,y,t,soft){
      if(t<.12)return;
      if(settled){stamp(ctx,x,y);return true}
      t=(t-.12)*speed;
      const swell=ease(t/.48),fall=unit((t-.18)/2.75);
      const tip=span*(soft?.6:1)*(.22*fall+.78*(1-(1-fall)**2.4))*swell;
      const r=width*swell;
      const bend=q=>drift*ease(q/26)+1.2*sin(q*.18+seed);
      z.fill(0);dst.fill(0);
      // Широкая складка на изломе, тонкий след и тяжёлый выпуклый край.
      mound(-4*dir,1.8,r*1.03,r*.74,dir*1.6);
      mound(3*dir,3,r*.93,r*.97,-dir*2.25);
      mound(8*dir,1,r*.48,r*.78,-dir);
      const end=tip+r*.44;
      for(let k=0;k<end;k+=.64){
        const f=k/end,wave=sin(f*PI),bulge=.24*cos(k*.22+seed)*wave;
        const a=r*(.69+.34*(1-f)**4+.26*f**4-.28*fall*wave+bulge*.46);
        mound(bend(k),k,a,a*1.32);
      }
      mound(bend(end),end,r*(.94+.10*fall),r*(1.14+.27*fall),-1.6*dir);
      const side=ease((t-.31)/1.82);
      if(id!==2&&id!==4){
        const ax=-dir*9,ay=r*(.67+side*(1.08+sin(seed)*.6));
        mound(ax,ay*.45,r*.45,ay*.72+1,-dir);
        mound(ax-dir,ay,r*.53,r*.72);
      }
      const scroll=90-1.3*tip,off=scroll|0,f=scroll-off;
      for(let j=top;j<last;j++){
        for(let i=j*w+left;i<j*w+right;i++){
          if(!z[i])continue;
          const k=i+off*w;
          z[i]+=min(1,z[i]*.16)*mix(noise[k],noise[k+w],f);
        }
      }
      for(let j=top;j<last;j++)for(let i=j*w+left;i<j*w+right;i++){
        const h=z[i];
        if(!h)continue;
        const u=(z[i-1]-z[i+1])*.38,v=(z[i-w]-z[i+w])*.39;
        const inv=127/sqrt(1+u*u+v*v);
        const c=color[((128+u*inv)|0)+(((128+v*inv)|0)<<8)];
        const k=i+off*w;
        const tone=mix(tint[k],tint[k+w],f);
        const light=unit((tone-.28)*1.35);
        const red=min(255,max((c&255)*.49,(c&255)+tone*82));
        const green=min(red*.97,255,((c>>8)&255)+light*light*(which<2?124:24));
        const blue=min(red*.91,255,(c>>16)+light*13);
        dst[i]=red|(green<<8)|(blue<<16)|(min(255,h*124)<<24);
      }
      if(last>top)g.putImageData(pixels,0,0,left,top,right-left,last-top);
      settled=fall===1;
      stamp(ctx,x,y);
      return settled;
    }
  }

  // Толстые участки отливки. При нажатии на просвет выбираем ближайший.
  const pockets=[
    [[56,15],[24,80],[28,104],[69,49],[76,80],[81,108]],
    [[128,23],[127,47],[164,14],[128,101],[151,112],[179,107]],
    [[235,22],[286,18],[296,50],[296,78],[296,103],[250,82]],
    [[351,23],[350,44],[387,14],[351,97],[374,112],[402,107]],
    [[444,26],[444,54],[444,103],[510,32],[508,59],[510,94]],
    [[562,21],[558,48],[554,109],[588,115],[616,112],[616,43],[612,20]],
    [[673,17],[675,109],[710,116],[705,55],[734,64],[775,35],[777,74],[779,107]]
  ];
  function path(points){
    const p=new Path2D();
    for(const [x,y] of points)p.lineTo(x,y);
    return p;
  }
  function polygon(g,shade,...points){
    g.fillStyle=shade;g.fill(path(points));
  }
  function socket(index,x,y,rand){
    const g=surface(224,224);
    const glyph=new Path2D(document.getElementById('l'+index).getAttribute('d'));
    g.scale(2,2);
    g.translate(56-x,56-y);
    g.clip(glyph);g.translate(x,y);
    const angle=(index%3?1:-1)*(.42+rand()*.35);
    g.rotate(angle);
    // Две независимые кромки, от центра по ним расходятся трещинки.
    function jagged(vertices,depth,amp){
      if(!depth)return vertices;
      const out=[];
      for(let j=1;j<vertices.length;j++){
        const [a,b]=vertices[j-1],[u,v]=vertices[j],m=.32+.33*rand();
        out.push([a,b],[mix(a,u,m)+(rand()-.5)*amp*.67,mix(b,v,m)+(rand()-.5)*amp]);
      }
      out.push(vertices.at(-1));
      return jagged(out,depth-1,amp*.51);
    }
    const a=jagged([[-29,3],[-17,-3],[-11,-2],[-8,-10],[2,-8],[7,-12],[15,-4],[29,-3]],3,4.6);
    const b=jagged([[-29,3],[-15,6],[-8,5],[2,11],[8,7],[20,5],[29,-3]],3,4);
    for(const branch of [
      [[-4,-9],[-8,-19],[-6,-22],[-13,-31]],
      [[-7,1],[-19,8],[-19,14],[-27,21]],
      [[7,6],[12,17],[11,22],[18,28],[17,34]],
      [[12,1],[18,-9],[24,-11],[28,-20]]
    ]){
      if(rand()<.23)continue;
      const pts=jagged(branch,2,2.7),p=path(pts);
      g.save();g.translate(.16,.38);g.lineWidth=.85;g.strokeStyle='#edaa7759';g.stroke(p);g.restore();
      g.fillStyle='#300d05';g.fill(path(pts.concat(pts.map(([u,v],k)=>[u+1.15*(1-k/pts.length)**1.4,v-.25]).reverse())));
      g.lineWidth=.24;g.strokeStyle='#2d0b04';g.stroke(p);
    }
    const cavity=path(a.concat([...b].reverse()));cavity.closePath();
    g.lineJoin='round';
    g.lineWidth=2;g.strokeStyle='#391306';g.stroke(cavity);
    g.clip(cavity);
    // В тени скола видна начинка под корочкой.
    const bottom=g.createRadialGradient(0,0,1,1,1,17);
    bottom.addColorStop(0,'rgb('+berries[flavors[index]][2]+')');
    bottom.addColorStop(.82,'rgb('+berries[flavors[index]][1]+')');
    bottom.addColorStop(1,'#130501');
    g.fillStyle=bottom;g.fillRect(-38,-28,76,56);
    g.fillStyle="#fb486665";g.beginPath();g.ellipse(6,-2,7,.82,-.18,0,PI*2);g.fill();
    for(const edge of [a,b]){
      const up=edge===a;
      const deep=up?['#321005','#4e1f0f','#592511','#723019']:['#7c3a21','#994b27','#c47846','#8e4625'];
      const inset=edge.map(([u,v],i)=>[u*.84,v+(up?1:-1)*(2.9+1.1*sin(i*.43)+rand()*1.8)]);
      for(let j=1;j<edge.length;j++){
        const p=edge[j-1],q=edge[j],r=inset[j],s=inset[j-1];
        const shade=()=>deep[Math.floor(rand()*deep.length)];
        polygon(g,shade(),p,q,r,s);
        if(rand()<.8)polygon(g,shade(),p,r,s);
        g.strokeStyle=up?'#1d0805a0':'#fcb47d99';g.lineWidth=.45+rand()*.91;g.stroke(path([p,q]));
      }
    }
    for(let i=0;i<600;i++){
      const u=rand()*50-25,v=(rand()<.5?1:-1)*(rand()*7+4);
      const size=.1+rand()**3*.83;
      g.fillStyle=rand()>.42?'#23060369':'#ffb58363';g.fillRect(u,v,size,size*.8);
    }
    return g.canvas;
  }
  function crack(l,index,mx,my,soft){
    const {g}=l;
    const dist=([a,b])=>(a-mx)**2+(b-my)**2;
    const [x,y]=pockets[index].reduce((a,b)=>dist(a)<dist(b)?a:b);
    const rand=random((index+1)*373+Math.round(x+y+mx+my));
    const crust=socket(index,x,y,rand);
    const liquid=preserve(index,rand);
    const pieces=Array.from({length:soft?0:16},(_,i)=>{
      const side=rand()<.5?-1:1;
      const size=i<3?4+rand()*2:.38+rand()**2*2.7;
      const vx=side*(15+rand()*57);
      const vy=19+rand()*65;
      const spin=side*(rand()*7+2);
      const wait=.046+rand()*.085;
      const corners=Array.from({length:6},(_,k)=>{
        const angle=(k+rand()*.7)*PI/3,r=.62+.5*rand();
        return [r*cos(angle),r*sin(angle)];
      });
      const [a,b,c,d,e,f]=corners;
      const body=path(corners),sideFace=path([a,b,c,[.14,-.07],f]);
      const light=path([c,d,e,[-.5,-.4]]),shade=path([d,c,[.14,-.07]]);
      return t=>{
        const dt=t-wait;
        if(dt<0||dt>.72)return;
        g.save();
        g.translate(side*5+vx*dt,-vy*dt+dt*dt*240);
        g.rotate(dt*spin);g.scale(size,size*(.58+.47*cos(dt*spin*2)));
        g.globalAlpha=1-ease((dt-.31)/.36);
        g.fillStyle='#602612';g.fill(body);
        g.fillStyle='#a1532c';g.fill(sideFace);
        g.fillStyle='#da8851';g.fill(light);
        g.fillStyle='#361608';g.fill(shade);
        g.restore();
      };
    });
    function draw(t){
      g.save();
      g.translate(x,y);
      const alpha=1-ease((t-3.85)/.96);
      g.globalAlpha=alpha*ease(t/.09);
      if(t<.18){
        g.save();g.beginPath();g.arc(0,0,58*ease(t/.18),0,2*PI);g.clip();
        g.drawImage(crust,-56,-56,112,112);g.restore();
      }else g.drawImage(crust,-56,-56,112,112);
      for(const drawPiece of pieces)drawPiece(t);
      const settled=liquid(g,0,2,t,soft);
      g.restore();
      return settled;
    }
    return {x,y,draw};
  }
  window.ledencyFilling=function(l,{soft}){
    const {g,image,cut,el}=l;
    const active=new Map();
    const keys=[];
    let frame=0,stillUntil=0;
    // Перерисовываем только область надломов. В запас попадают скол
    // (56 ед.), траектории крошек, вся капля и её тень. При повторном
    // нажатии сохраняем и старые границы, чтобы убрать предыдущий след.
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    function restore(){
      if(left>=right)return;
      g.save();g.beginPath();g.rect(left,top,right-left,bottom-top);g.clip();
      g.clearRect(-52,-52,904,274);
      g.drawImage(image,0,0,800,170);
      g.restore();
    }
    function paint(now){
      // Когда стекли все капли, сохраняем последний кадр до начала
      // первого затухания. Новый надлом сразу снимает эту паузу.
      if(now<stillUntil){frame=requestAnimationFrame(paint);return}
      frame=0;
      restore();
      stillUntil=Infinity;
      for(const [key,job] of active){
        const age=max(0,(now-job.at)/1000);
        if(age>=4.82)active.delete(key);
        else stillUntil=job.draw(age)?min(stillUntil,job.at+3850):0;
      }
      if(active.size)frame=requestAnimationFrame(paint);
      else clearBounds();
    }
    function clearBounds(){left=top=Infinity;right=bottom=-Infinity}
    function reset(){
      if(frame)cancelAnimationFrame(frame);
      frame=0;stillUntil=0;active.clear();
      restore();clearBounds();
    }
    for(let i=0;i<7;i++){
      const button=document.createElement('button');
      button.type='button';
      button.className='snap-letter';
      button.tabIndex=i? -1:0;
      button.style.left=cut[i]/8+'%';
      button.style.width=(cut[i+1]-cut[i])/8+'%';
      const name='Надломить букву «'+'ЛЕДЕНЦЫ'[i]+'». '+berries[flavors[i]][0];
      button.setAttribute('aria-label',name);
      button.addEventListener('keydown',e=>{
        if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
        e.preventDefault();
        button.tabIndex=-1;
        const next=keys[(i+(e.key==='ArrowRight'?1:6))%7];
        next.tabIndex=0;next.focus({preventScroll:true});
      });
      button.addEventListener('focus',()=>keys.forEach(k=>k.tabIndex=k===button?0:-1));
      button.addEventListener('click',e=>{
        const current=active.get(i);
        if(current&&performance.now()-current.at<650)return;
        const rect=button.getBoundingClientRect();
        const cx=e.detail?unit((e.clientX-rect.left)/rect.width):.52;
        const cy=e.detail?unit((e.clientY-rect.top)/rect.height):.54;
        const {x,y,draw}=crack(l,i,mix(cut[i],cut[i+1],cx),cy*135,soft);
        left=min(left,x-76);right=max(right,x+76);
        top=min(top,y-68);bottom=max(bottom,y+136);
        active.set(i,{draw,at:performance.now()});
        stillUntil=0;
        if(!frame)frame=requestAnimationFrame(paint);
      });
      keys.push(button);el.append(button);
    }
    return {reset,clear(){reset();keys.forEach(k=>k.remove())}};
  };
  window.ledencyFilling.prepare=warmLighting;
})();
