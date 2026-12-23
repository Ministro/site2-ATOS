(() => {
  'use strict';
  // Todas as formas são vetoriais; sem vídeo, imagens, fontes ou bibliotecas externas.
  const preloader = document.getElementById('preloader');
  const canvas = document.getElementById('natalPreloaderCanvas');
  const skip = document.getElementById('natalPreloaderSkip');
  if (!preloader || !canvas || !skip) return;

  // Controla a abertura separadamente dos scripts e serviços do site.
  const INTRO_DURATION = 10;
  const FRAME_FALLBACK_MS = 6000;
  const MAX_PRELOADER_MS = 12000;
  let pageReady = document.readyState === 'complete';
  let frameReady = false;
  let introReady = false;
  let closed = false;
  let raf = 0;
  let resizeObserver;
  let frameFallback;
  let hardTimeout;
  let reducedTimeout;

  function closePreloader() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    resizeObserver?.disconnect();
    clearTimeout(frameFallback);
    clearTimeout(hardTimeout);
    clearTimeout(reducedTimeout);
    window.removeEventListener('load', onPageReady);
    window.removeEventListener('atos:frames-ready', onFrameReady);
    preloader.classList.add('hidden');
    preloader.setAttribute('aria-hidden', 'true');
    preloader.removeAttribute('aria-busy');
    skip.disabled = true;
    document.body.classList.remove('natal-preloader-active');
    if (document.activeElement === skip) {
      skip.blur();
      document.querySelector('#header .logo')?.focus({ preventScroll: true });
    }
  }

  function maybeClose() {
    if (introReady && pageReady && frameReady) closePreloader();
  }
  function onPageReady() { pageReady = true; maybeClose(); }
  function onFrameReady() { frameReady = true; maybeClose(); }

  window.addEventListener('load', onPageReady, { once: true });
  window.addEventListener('atos:frames-ready', onFrameReady, { once: true });
  skip.addEventListener('click', closePreloader);
  frameFallback = setTimeout(onFrameReady, FRAME_FALLBACK_MS);
  // Mesmo se uma fonte, imagem ou script externo falhar, a entrada nunca fica presa.
  hardTimeout = setTimeout(closePreloader, MAX_PRELOADER_MS);

  let ctx;
  try { ctx = canvas.getContext('2d', { alpha: false }); }
  catch (_) { closePreloader(); return; }
  if (!ctx) { closePreloader(); return; }

  preloader.classList.add('active');
  preloader.setAttribute('aria-hidden', 'false');
  preloader.setAttribute('aria-busy', 'true');
  document.body.classList.add('natal-preloader-active');
  const NS = 'http://www.w3.org/2000/svg';
  const BG = '#0f0f1d';
  const gold = '#d2a16f';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Coordenadas reconstruídas a partir do contorno da referência.
  const definitions = [
    {
      name:'contorno',start:.43,end:4.48,
      d:'M 235 374 C 219 353 260 344 285 332 C 306 322 306 314 290 308 C 273 302 246 297 256 286 C 268 273 310 256 323 245 C 337 233 310 230 291 224 C 278 220 287 215 296 205 C 319 177 336 148 348 121 C 354 106 363 106 369 122 C 387 161 407 194 424 211 C 438 223 414 227 403 231 C 387 235 390 250 404 259 C 423 272 454 271 460 288 C 468 306 438 305 424 310 C 405 318 422 333 447 343 C 470 351 496 356 476 375',
      widths:[[0,.15],[.065,1.0],[.16,3.2],[.29,4.3],[.48,6.4],[.63,5.0],[.76,4.0],[.88,2.8],[.96,1.1],[1,.12]]
    },
    {
      name:'tronco',start:4.65,end:5.14,
      d:'M 333 420 C 322 454 394 459 387 420',
      widths:[[0,.25],[.19,3.3],[.5,5.2],[.81,3.2],[1,.25]]
    },
    {
      name:'base',start:5.20,end:6.65,
      d:'M 204 405 C 250 373 315 393 372 405 C 428 421 484 421 514 390',
      widths:[[0,.15],[.10,2.2],[.31,5.0],[.53,5.2],[.73,3.8],[.92,1.7],[1,.15]]
    }
  ];
  const tracks = definitions.map(def => {
    const p = document.createElementNS(NS,'path'); p.setAttribute('d',def.d);
    const length = p.getTotalLength(), n=Math.ceil(length/1.1);
    const points = Array.from({length:n+1},(_,i)=>{
      const v=p.getPointAtLength(length*i/n);return {x:v.x,y:v.y};
    });
    return {...def,p,length,points,n};
  });
  function clamp(v,a=0,b=1){return Math.max(a,Math.min(b,v));}
  function smooth(x){x=clamp(x);return x*x*(3-2*x);}
  function widthAt(keys,f){
    for(let i=1;i<keys.length;i++) if(f<=keys[i][0]){
      const a=keys[i-1],b=keys[i];return a[1]+(b[1]-a[1])*smooth((f-a[0])/(b[0]-a[0]));
    }
    return keys[keys.length-1][1];
  }
  const position = (track,f)=>track.p.getPointAtLength(track.length*clamp(f));
  function ribbon(track,progress){
    if(progress<=0)return;
    // Filled outline, rather than a uniform stroke, for the original tapered ends.
    const count=Math.max(1,Math.ceil(track.n*progress)), left=[],right=[];
    for(let i=0;i<=count;i++){
      const f=Math.min(i/track.n,progress);
      const p=i===count?position(track,progress):track.points[i];
      const a=track.points[Math.max(0,Math.min(track.n,Math.floor(f*track.n)-2))];
      const b=track.points[Math.min(track.n,Math.ceil(f*track.n)+2)];
      const dx=b.x-a.x,dy=b.y-a.y,mag=Math.hypot(dx,dy)||1;
      const w=widthAt(track.widths,f)/2;
      left.push([p.x-dy/mag*w,p.y+dx/mag*w]);right.push([p.x+dy/mag*w,p.y-dx/mag*w]);
    }
    ctx.beginPath();ctx.moveTo(...left[0]);
    for(let i=1;i<left.length;i++)ctx.lineTo(...left[i]);
    for(let i=right.length-1;i>=0;i--)ctx.lineTo(...right[i]);ctx.closePath();
    ctx.fillStyle=gold;ctx.fill();
  }
  function star(x,y,r,inner=.46,rot=-Math.PI/2){
    ctx.beginPath();
    for(let i=0;i<10;i++){
      const a=rot+i*Math.PI/5,k=i%2?r*inner:r;
      const px=x+Math.cos(a)*k,py=y+Math.sin(a)*k;
      if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    }
    ctx.closePath();
  }
  function topStar(t){
    const scale=smooth((t-2.31)/.27);if(scale<=0)return;
    ctx.save();ctx.translate(359,80);ctx.scale(scale,scale);
    ctx.fillStyle=gold;star(0,0,24,.48);ctx.fill();
    const p=smooth((t-7.65)/.65);
    if(p>0){
      ctx.globalAlpha=p;ctx.strokeStyle='#f4f0e9';ctx.lineWidth=1.7;ctx.lineJoin='round';star(0,0,30,.50);ctx.stroke();
    }
    ctx.restore();
  }
  const palette=['#ffffff','#d8eeff','#ffe0b2','#b9eece','#d69ba5','#8cc6fd'];
  let sparks=[],stamp=0,prevT=0,lastHead=null,done=false,seed=0;
  function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function emit(x,y){
    // Uma trilha de bolinhas e estrelas permanece atrás do ponto luminoso.
    const count=3;
    for(let i=0;i<count;i++){
      const a=rng()*Math.PI*2, v=5+rng()*28, isStar=rng()<.20;
      sparks.push({x:x+(rng()-.5)*5,y:y+(rng()-.5)*5,vx:Math.cos(a)*v,vy:Math.sin(a)*v,
        age:0,life:.45+rng()*1.15,r:isStar?1.5+rng()*4: .5+rng()*1.75,
        isStar,rot:rng()*Math.PI*2,spin:(rng()-.5)*3,color:palette[Math.floor(rng()*palette.length)],phase:rng()*Math.PI*2});
    }
  }
  function headAt(t){
    for(const tr of tracks) if(t>=tr.start&&t<tr.end){
      return position(tr,(t-tr.start)/(tr.end-tr.start));
    }
    return null;
  }
  let emission=0;
  function step(dt,t){
    const p=headAt(t);
    if(p){
      emission+=dt*72;
      while(emission>=1){emission--;const a=lastHead?rng():1;emit(lastHead?lastHead.x+(p.x-lastHead.x)*a:p.x,lastHead?lastHead.y+(p.y-lastHead.y)*a:p.y);}
      lastHead=p;
    } else {lastHead=null;emission=0;}
    for(const s of sparks){s.age+=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=16*dt;s.vx*=Math.pow(.76,dt);s.rot+=s.spin*dt;}
    sparks=sparks.filter(s=>s.age<s.life);
  }
  function drawSpark(s){
    const p=s.age/s.life;
    const a=Math.min(1,s.age/.06)*(1-p)**1.55*(.65+.35*Math.sin(s.age*15+s.phase)**2);
    if(a<.015)return;
    ctx.save();ctx.globalAlpha=a;ctx.fillStyle=s.color;
    ctx.shadowColor=s.color;ctx.shadowBlur=s.isStar?5:2;
    if(s.isStar){star(s.x,s.y,s.r*(1-.25*p),.44,s.rot);ctx.fill();}
    else{ctx.beginPath();ctx.arc(s.x,s.y,s.r*(1-.3*p),0,Math.PI*2);ctx.fill();}
    ctx.restore();
  }
  function glow(x,y,t){
    ctx.save();
    const g=ctx.createRadialGradient(x,y,0,x,y,39);
    g.addColorStop(0,'rgba(191,235,255,.91)');g.addColorStop(.075,'rgba(116,200,255,.75)');
    g.addColorStop(.26,'rgba(51,142,247,.40)');g.addColorStop(.6,'rgba(32,102,213,.13)');g.addColorStop(1,'rgba(28,83,192,0)');
    ctx.fillStyle=g;ctx.fillRect(x-39,y-39,78,78);
    const pulse=1+.12*Math.sin(t*31);
    ctx.fillStyle='#f4fbff';ctx.shadowColor='#8fd8ff';ctx.shadowBlur=9;
    star(x,y,4.5*pulse,.23,-Math.PI/2);ctx.fill();
    ctx.restore();
  }
  function greeting(t){
    const p=smooth((t-7.55)/1.1);if(!p)return;
    ctx.save();ctx.globalAlpha=p;ctx.fillStyle='#fff2de';ctx.textBaseline='middle';ctx.textAlign='center';
    ctx.font='400 35px Georgia, "Times New Roman", serif';ctx.shadowColor='rgba(222,176,111,.40)';ctx.shadowBlur=9;
    const chars=[...'FELIZ NATAL'];const spacing=3.5;const widths=chars.map(ch=>ctx.measureText(ch).width);
    let x=359-(widths.reduce((a,b)=>a+b,0)+spacing*(chars.length-1))/2;
    for(let i=0;i<chars.length;i++){ctx.fillText(chars[i],x+widths[i]/2,500+5*(1-p));x+=widths[i]+spacing;}
    ctx.restore();
  }
  function render(t){
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(window.devicePixelRatio||1,2.5);
    const dw=Math.max(1,Math.round(w*dpr)),dh=Math.max(1,Math.round(h*dpr));
    if(canvas.width!==dw||canvas.height!==dh){canvas.width=dw;canvas.height=dh;}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=BG;ctx.fillRect(0,0,w,h);
    // 440 × 550 viewport keeps both the original silhouette and its final greeting visible.
    const scale=Math.min(w/440,h/550,1.65);
    ctx.translate(w/2-359*scale,(h-550*scale)/2);ctx.scale(scale,scale);
    for(const track of tracks) ribbon(track,clamp((t-track.start)/(track.end-track.start)));
    topStar(t);
    for(const s of sparks)drawSpark(s);
    const head=headAt(t);if(head)glow(head.x,head.y,t);
    greeting(t);
  }
  function animate(now){
    if(closed) return;
    const t=Math.min(INTRO_DURATION,(now-stamp)/1000);
    const dt=Math.min(.12,Math.max(0,t-prevT));
    const steps=Math.max(1,Math.ceil(dt/.012));
    for(let i=1;i<=steps;i++)step(dt/steps,t-dt+dt*i/steps);
    prevT=t;render(t);
    if(t<INTRO_DURATION){
      raf=requestAnimationFrame(animate);
    }else{
      done=true;
      introReady=true;
      maybeClose();
    }
  }
  function startIntro(){
    seed=20261225;stamp=performance.now();
    if(reduced){
      // Acessibilidade: mensagem estática, sem movimento de partículas.
      prevT=INTRO_DURATION;done=true;render(INTRO_DURATION);
      reducedTimeout=setTimeout(()=>{introReady=true;maybeClose();},1200);
    }else{
      render(0);raf=requestAnimationFrame(animate);
    }
  }
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(()=>{if(done&&!closed)render(INTRO_DURATION);});
    resizeObserver.observe(canvas);
  }

  startIntro();
})();
