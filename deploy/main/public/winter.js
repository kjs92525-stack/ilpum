(() => {
  // 크리스마스 테마 스위치 — 2027-01-01 사용자: "이제 숨겨줘". 12월에 다시 쓸 때 true 로만 바꾸면 됨(고른 값은 기기에 그대로 남아 있음)
  const seasonOn = false;
  const root = document.documentElement;
  const modeKey = 'ilpum-theme-mode';
  const effectKey = 'ilpum-fx';
  const reserveEffectKey = 'ilpum-reserve-fx';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const scenes = [];
  const parentMenu = document.querySelector('#main>.bar #themeBtn');
  let toggle, effects, raf, last = 0;

  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, value); } catch { return; }
    apply();
  }
  function control(id, handler) {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = id;
    button.onclick = handler;
    return button;
  }
  function scene(id, container, before) {
    const canvas = document.createElement('canvas');
    canvas.id = id;
    canvas.className = 'winter-art';
    canvas.setAttribute('aria-hidden', 'true');
    container.insertBefore(canvas, before || null);
    scenes.push(canvas);
    new ResizeObserver(refresh).observe(canvas);
  }
  if (parentMenu) {
    toggle = control('xmasToggle', () => save(modeKey, read(modeKey)==='orig' ? 'xmas' : 'orig'));
    parentMenu.before(toggle);
    effects = control('xmasFxToggle', () => save(effectKey, read(effectKey)==='off' ? 'on' : 'off'));
    document.querySelector('#menu').after(effects);
    scene('pine', document.querySelector('#nav'), document.querySelector('#nav .lbl'));
    scene('village', document.querySelector('#nav'), document.querySelector('.nfoot'));
    scene('festive-band', document.querySelector('#main'), document.querySelector('#pages'));
  }
  const reserveBrand = document.querySelector('#reserveBrand');
  const reserveEffectsOn = () => (read(reserveEffectKey) ?? read(effectKey)) !== 'off';
  let reserveEffects;
  if (reserveBrand) {
    const treeSlot = document.createElement('span');
    treeSlot.className = 'winter-art reserve-tree-slot';
    treeSlot.setAttribute('aria-hidden', 'true');
    const header = reserveBrand.closest('header');
    header.prepend(treeSlot);
    scene('reserve-tree', treeSlot);
    scene('reserve-string-lights', header);
    reserveEffects = control('reserveFxToggle', () => {
      save(reserveEffectKey, reserveEffectsOn() ? 'off' : 'on');
    });
    reserveBrand.after(reserveEffects);
  }
  const schedulePage = root.hasAttribute('data-schedule');
  if (schedulePage) {
    scene('schedule-string-lights', document.body, document.querySelector('#app'));
    window.drawScheduleStringLights = drawStringLights;
    window.drawSchedulePhotoTree = (context,x,y,size,scale) => {
      const artwork = document.createElement('canvas');
      artwork.id = 'reserve-tree';
      draw(artwork,0,size,size,scale);
      context.drawImage(artwork,x,y,size,size);
    };
  }
  if (document.querySelector('#stage #art')) {
    scene('intro-snow', document.querySelector('#stage'));
    scene('eve', document.querySelector('#stage'));
    scene('grove', document.querySelector('#home'));
  }

  const animatedScenes = scenes.filter(canvas=>!['eve','reserve-tree'].includes(canvas.id));

  function drawStringLights(c,w,time=0) {
    const span = w / Math.max(1,Math.round(w/245));
    const cordY = x => 3 + 10*Math.abs(Math.sin(Math.PI*x/span));
    c.beginPath();
    c.moveTo(0,cordY(0));
    for (let x=2; x<=w; x+=2) c.lineTo(x,cordY(x));
    c.lineWidth = 2;
    c.strokeStyle = '#a69465';
    c.stroke();

    const count = Math.max(1,Math.round(w/31));
    const gap = w/count;
    for (let index=0; index<count; index++) {
      const x = (index+.5)*gap;
      const socketY = cordY(x)+1;
      const bulbY = socketY+10;
      const brightness = .82 + .18*Math.sin(time*1.8+index*1.6);
      c.strokeStyle = '#a69465';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x,socketY);
      c.lineTo(x,socketY+5);
      c.stroke();

      const halo = c.createRadialGradient(x,bulbY,2,x,bulbY,13);
      halo.addColorStop(0,`rgba(255,182,77,${brightness*.66})`);
      halo.addColorStop(1,'rgba(255,143,44,0)');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(x,bulbY,13,0,Math.PI*2);
      c.fill();

      c.fillStyle = '#b68957';
      c.fillRect(x-2.65,socketY+3,5.3,4);
      const glass = c.createLinearGradient(x-4,bulbY-4,x+4,bulbY+6);
      glass.addColorStop(0,'#fff8d1');
      glass.addColorStop(.58,index%3===0?'#ffda91':'#ffcb75');
      glass.addColorStop(1,'#e3933d');
      c.fillStyle = glass;
      c.beginPath();
      c.ellipse(x,bulbY,4,5.8,0,0,Math.PI*2);
      c.fill();
      c.fillStyle = '#fff9e3';
      c.beginPath();
      c.arc(x-1,bulbY-1,1,0,Math.PI*2);
      c.fill();
    }
  }

  function draw(canvas, time, w = canvas.clientWidth, h = canvas.clientHeight, scale = Math.min(2,devicePixelRatio)) {
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * scale)) canvas.width = Math.round(w * scale);
    if (canvas.height !== Math.round(h * scale)) canvas.height = Math.round(h * scale);
    let c = canvas.getContext('2d');
    c.setTransform(scale,0,0,scale,0,0);
    c.clearRect(0,0,w,h);
    let seed = 819;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const gold = '#ffdd87', snow = '#fffae5';
    function disk(x,y,r,fill) {
      c.fillStyle = fill;
      c.beginPath();
      c.arc(x,y,r,0,Math.PI*2);
      c.fill();
    }
    function polygon(points,color) {
      c.fillStyle = color;
      c.beginPath();
      for (const [x,y] of points) c.lineTo(x,y);
      c.fill();
    }
    function star(x,y,r) {
      const points = [];
      for (let i=0;i<10;i++) {
        const a = i*Math.PI/5, length = i%2 ? r*.43 : r;
        points.push([x+length*Math.sin(a), y-length*Math.cos(a)]);
      }
      c.shadowBlur = 12;
      c.shadowColor = '#ffb51f';
      polygon(points,gold);
      c.shadowBlur = 0;
    }
    function jewel(x,y,r,red) {
      const shade = c.createRadialGradient(x-r*.4,y-r*.5,0,x,y,r);
      shade.addColorStop(0,'#fffbe4');
      shade.addColorStop(.26,red?'#ff6555':'#ffe798');
      shade.addColorStop(.76,red?'#cb1031':'#e59c26');
      shade.addColorStop(1,red?'#790a27':'#945315');
      disk(x,y,r,shade);
    }
    function light(x,y,r) {
      c.shadowBlur = 8 + 5*Math.cos(time*2+x);
      c.shadowColor = '#ffb83f';
      disk(x,y,r,'#fff7b6');
      c.shadowBlur = 0;
    }
    function tree(x,y,size) {
      c.save();
      c.translate(x,y);
      c.scale(size/100,size/100);
      for (let i=6;i>=0;i--) {
        const radius=10+i*3.7, top=8+i*10;
        for (let j=0;j<32;j++) {
          const dx=radius*(j/15.5-1), tip=top+24+random()*6-Math.abs(dx)*.16;
          polygon([[0,top-7],[dx-4,tip-6],[dx,tip],[dx+4,tip-7]],['#054536','#126049','#21795a','#348563'][j%4]);
          if (j%3===0) polygon([[dx-3,tip-6],[dx,tip-2],[dx+3,tip-7]],'#c8e6cf');
        }
        for (let j=0;j<=radius/3;j++) {
          const dx=j*6-radius;
          light(dx,top+16-7*(dx/radius)**2,1.25);
        }
        for (let j=0;j<3;j++) jewel((j-1)*radius*.65+random()*4,top+19+random()*4,2.8,j!==1);
      }
      star(0,2,10);
      c.restore();
    }
    function gift(x,y,size,color) {
      c.fillStyle=color;
      c.fillRect(x,y,size,size*.78);
      c.fillStyle=gold;
      c.fillRect(x+size*.42,y,size*.16,size*.78);
      c.fillRect(x,y+size*.13,size,size*.06);
      for(const side of [-1,1]) {
        const center=x+size*.5;
        polygon([[center,y],[center+side*size*.26,y-size*.19],[center+side*size*.29,y]],gold);
      }
    }
    function garland(y,drop) {
      const step=w/Math.max(1,Math.round(w/176));
      const curve=x=>y+drop*Math.abs(Math.sin(Math.PI*x/step));
      for(let x=-4;x<w+8;x+=2) {
        const mid=curve(x);
        for(const side of [-1,1]) {
          const tip=mid+side*(4+random()*9);
          polygon([[x-10,mid],[x+9,tip],[x+3,mid]],['#126041','#257351','#389060','#134b38'][Math.floor(random()*4)]);
        }
      }
      for(let x=8;x<w;x+=16) light(x,curve(x)+random()*5,2.2);
      for(let x=18;x<w;x+=42) jewel(x,curve(x)+4,5,x%84<42);
      for(let x=0;x<=w+.1;x+=step) {
        for(const d of [-1,1]) {
          polygon([[x,y],[x+18*d,y-6],[x+15*d,y+8]],'#ed2540');
          polygon([[x,y],[x+10*d,y+14],[x+4*d,y+13]],'#b6152c');
        }
        jewel(x,y,4,false);
      }
    }
    if (canvas.id==='schedule-holiday-art') {
      const emerald = c.createRadialGradient(160,221,20,160,210,255);
      emerald.addColorStop(0,'#2f9979');
      emerald.addColorStop(.53,'#104f42');
      emerald.addColorStop(1,'#061e1a');
      c.fillStyle = emerald;
      c.fillRect(0,0,w,h);

      const metal = c.createLinearGradient(20,0,300,0);
      metal.addColorStop(0,'#976236');
      metal.addColorStop(.26,'#ffeab0');
      metal.addColorStop(.5,'#fff4c7');
      metal.addColorStop(.73,'#db9e43');
      metal.addColorStop(1,'#ffdf86');
      for (const inset of [14,22]) {
        c.beginPath();
        c.moveTo(inset,388);
        c.lineTo(inset,120);
        c.bezierCurveTo(inset,-10,w-inset,-10,w-inset,120);
        c.lineTo(w-inset,388);
        c.lineWidth = inset===14 ? 1.7 : .7;
        c.strokeStyle = metal;
        c.stroke();
      }
      for (let i=0;i<100;i++) {
        disk(24+random()*272,27+random()*335,.45+random()*1.2,i%4===0?'#ffedab':'#b9eee28c');
      }
      // Suspended ornaments frame the central tree.
      for (const [x,y,r,red] of [[57,122,13,true],[91,61,9,false],[224,64,11,true],[270,128,16,false]]) {
        c.strokeStyle = metal;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x,0);
        c.lineTo(x,y-r);
        c.stroke();
        jewel(x,y,r,red);
        c.fillStyle = '#e8b85d';
        c.fillRect(x-3,y-r-3,6,4);
      }
      for (const [x,y,r] of [[43,174,7],[79,153,5],[239,158,8],[286,192,6],[45,260,7],[274,273,6]]) {
        polygon([[x,y-r],[x+2,y-2],[x+r,y],[x+2,y+2],[x,y+r],[x-2,y+2],[x-r,y],[x-2,y-2]],'#ffe5a3');
      }

      const halo = c.createRadialGradient(160,78,7,160,78,54);
      halo.addColorStop(0,'#fff4bdba');
      halo.addColorStop(1,'#ffe39b00');
      disk(160,78,54,halo);
      const stage = c.createLinearGradient(0,357,0,417);
      stage.addColorStop(0,'#ffedb8');
      stage.addColorStop(.4,'#b17739');
      stage.addColorStop(.76,'#533523');
      stage.addColorStop(1,'#082c21');
      for (const [y,rx,ry,fill] of [[392,122,24,stage],[375,115,19,metal],[371,107,17,'#a36b36'],[368,105,17,'#ffe1a1']]) {
        c.fillStyle = fill;
        c.beginPath();
        c.ellipse(160,y,rx,ry,0,0,Math.PI*2);
        c.fill();
      }
      tree(160,72,301);

      // Thick, shaded ribbons drape over the visible branches, with lights along each lower edge.
      for (const [y,width,sag] of [[151,25,14],[198,44,19],[244,61,20],[287,76,23],[324,88,18]]) {
        c.beginPath();
        c.moveTo(160-width,y);
        c.bezierCurveTo(160-width*.53,y+sag*1.6,160+width*.55,y+sag*1.6,160+width,y-7);
        c.strokeStyle = '#784a24';
        c.lineWidth = 7;
        c.stroke();
        c.strokeStyle = metal;
        c.lineWidth = 4.7;
        c.stroke();
        for (let bead=1; bead<7; bead++) {
          const t=bead/7;
          const beadY=y+4.8*sag*t*(1-t)-7*t*t*t;
          disk(160-width+2*width*t,beadY+3,1.4,'#fff5c5');
        }
      }
      for (const [x,y,r,red] of [[149,142,8,true],[181,173,8,false],[129,200,9,false],[186,228,10,true],[111,257,10,true],[159,265,11,false],[220,276,10,true],[137,309,11,true],[190,311,9,false],[85,322,9,false],[232,330,10,true]]) {
        jewel(x,y,r,red);
      }
      gift(73,349,30,'#b41c3a');
      gift(101,368,25,'#426b58');
      gift(201,349,38,'#a81736');
      gift(231,377,24,'#b98239');
      gift(184,376,21,'#34735e');
      return;
    }
    if (canvas.id==='reserve-string-lights' || canvas.id==='schedule-string-lights') {
      drawStringLights(c,w,time);
      return;
    }
    if (canvas.id==='reserve-tree') {
      c.fillStyle='#765238';
      c.fillRect(w/2-4,h-20,8,13);
      tree(w/2,10,h-19);
      gift(w/2-24,h-18,14,'#af203b');
      gift(w/2+10,h-21,17,'#c83a43');
      return;
    }
    if (canvas.id==='pine'||canvas.id==='festive-band') {
      garland(h*.22,h*.32);
      return;
    }
    const small=w<640;
    const menu=canvas.id==='village';
    const intro=canvas.id==='eve';

    const snowOnly = canvas.id === 'intro-snow';
    if (!intro) {
      for(let i=0;i<w*h/3900+12;i++) {
        const x=random()*w, y=(random()*h+time*(10+random()*17))%h;
        const r=random()*1.8+.6;
        if (menu || snowOnly || y>h*.8 || Math.abs(x-w/2)>w*.31) disk(x,y,r,'#ffffffbd');
      }
      if (snowOnly) return;
    }
    // Reuse the detailed foliage while the snow moves.
    if (canvas.forest) {
      c.drawImage(canvas.forest,0,0,w,h);
      return;
    }
    const forest = intro ? canvas : document.createElement('canvas');
    forest.width = canvas.width;
    forest.height = canvas.height;
    const backdrop = c;
    c = forest.getContext('2d');
    c.scale(scale,scale);
    if (menu) {
      tree(w*.49,19,98);
      tree(w*.18,61,56);
      tree(w*.84,53,65);
      gift(50,91,26,'#bd122c');
      gift(123,94,24,'#cc1a34');
    } else {
      const base = intro ? h*.827 : h*.98;
      const size = Math.min(w*(small && intro ? .18 : .32),h*(intro ? .49 : .65));
      for (const direction of [-1,1]) {
        const center=w*.5+direction*w*.412;
        tree(center,base-size,size);
        tree(center-direction*size*.27,base-size*.52,size*.54);
        gift(center-size*.14,base-size*.12,size*.18,'#b30d2f');
        gift(center+size*.06,base-size*.095,size*.14,'#bc2337');
      }
    }
    if (!intro) {
      for(let x=0;x<w+10;x+=7) disk(x,h+6,13+random()*6,snow);
    }
    if (intro) return;
    canvas.forest = forest;
    backdrop.drawImage(forest,0,0,w,h);
  }
  function animate(t) {
    if(t-last>80) {
      for(const canvas of animatedScenes) {
        if(!canvas._visible) continue;
        draw(canvas,t/1000);
      }
      last=t;
    }
    raf=requestAnimationFrame(animate);
  }
  function refresh() {
    cancelAnimationFrame(raf);
    if (!root.classList.contains('winter') || !scenes.length || document.hidden) return;
    for(const canvas of scenes) {
      canvas.forest = null;
      draw(canvas,0);
    }
    const effectsOn = reserveEffects ? reserveEffectsOn() : read(effectKey)!=='off';
    if(!motion.matches && effectsOn && animatedScenes.some(c=>c._visible)) raf=requestAnimationFrame(animate);
  }
  function apply() {
    const active=seasonOn && read(modeKey)!=='orig';
    root.classList.toggle('winter',active);
    // Restore the selected original theme when the Christmas theme is turned off.
    if (active) root.classList.remove('th-navy');
    else window.themeApply?.();
    if(toggle) {
      toggle.hidden=!seasonOn;
      toggle.textContent=active?'원래 테마':'크리스마스';
      effects.hidden=!active;
      effects.textContent=read(effectKey)==='off'?'반짝임 켜기':'반짝임 끄기';
    }
    if (schedulePage) root.classList.toggle('schedule-sparkling',active && read(effectKey)!=='off');
    if (active && schedulePage && !root.style.getPropertyValue('--schedule-holiday-art')) {
      const artwork = document.createElement('canvas');
      artwork.id = 'schedule-holiday-art';
      draw(artwork,0,320,440);
      root.style.setProperty('--schedule-holiday-art',`url("${artwork.toDataURL()}")`);
    }
    if (reserveEffects) {
      const sparkling = reserveEffectsOn();
      root.classList.toggle('reserve-sparkling', active && sparkling);
      reserveEffects.hidden = !active;
      reserveEffects.textContent = sparkling ? '반짝임 끄기' : '반짝임 켜기';
    }
    refresh();
  }
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries) entry.target._visible=entry.isIntersecting;
    refresh();
  });
  scenes.forEach(canvas=>observer.observe(canvas));
  addEventListener('storage',e=>{
    if(!e.key || e.key===modeKey || e.key===effectKey || e.key===reserveEffectKey || e.key==='ilpum-theme') apply();
  });
  motion.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  addEventListener('DOMContentLoaded',apply,{once:true});
  apply();
})();
