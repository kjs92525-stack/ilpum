(() => {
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
  if (schedulePage) scene('schedule-string-lights', document.body, document.querySelector('#app'));
  if (document.querySelector('#stage #art')) {
    scene('intro-snow', document.querySelector('#stage'));
    scene('eve', document.querySelector('#stage'));
    scene('grove', document.querySelector('#home'));
  }

  const animatedScenes = scenes.filter(canvas=>!['eve','reserve-tree'].includes(canvas.id));

  function draw(canvas, time, w = canvas.clientWidth, h = canvas.clientHeight) {
    if (!w || !h) return;
    const scale = Math.min(2, devicePixelRatio);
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
      const sky = c.createLinearGradient(0,0,0,h);
      sky.addColorStop(0,'#102a29');
      sky.addColorStop(.67,'#37615a');
      sky.addColorStop(1,'#bbd0c1');
      c.fillStyle = sky;
      c.fillRect(0,0,w,h);
      const moon = c.createRadialGradient(215,79,19,215,79,65);
      moon.addColorStop(0,'#fce3ad82');
      moon.addColorStop(1,'#fce3ad00');
      disk(215,79,65,moon);
      disk(215,79,24,'#ffe8bb');
      for (let i=0;i<125;i++) {
        disk(random()*w,random()*275,.35+random()*1.2,i%7===0?'#ffde98':'#dcebe2a8');
      }
      const ridge = (y,fill) => {
        c.fillStyle = fill;
        c.beginPath();
        c.moveTo(0,y);
        c.bezierCurveTo(115,y-78,179,y+35,w,y-42);
        c.lineTo(w,h);
        c.lineTo(0,h);
        c.fill();
      };
      ridge(239,'#789d91');
      for (let x=1;x<w;x+=17) {
        const floor = 248+Math.sin(x/38)*13;
        const height = 20+random()*43;
        polygon([[x,floor-height],[x-11,floor],[x+11,floor]],'#315a50');
      }
      ridge(298,'#adc9bd');
      const cottage = (x,y,width,height,wall) => {
        c.fillStyle = wall;
        c.fillRect(x,y-height,width,height);
        polygon([[x-7,y-height+2],[x+width/2,y-height-width*.47],[x+width+7,y-height+2]],'#26463d');
        polygon([[x-8,y-height],[x+width/2,y-height-width*.51],[x+width+8,y-height],[x+width+3,y-height+4],[x+width/2,y-height-width*.42],[x-4,y-height+4]],'#f1f2e7');
        c.fillStyle = '#284139';
        c.fillRect(x+width*.43,y-15,width*.15,15);
        for (const pos of [.18,.67]) {
          const winX=x+width*pos, winY=y-height+8;
          c.shadowColor='#ffbb59';
          c.shadowBlur=12;
          c.fillStyle='#ffd988';
          c.fillRect(winX,winY,width*.14,height*.3);
          c.shadowBlur=0;
          c.fillStyle='#98643c';
          c.fillRect(winX+width*.06,winY,1,height*.3);
        }
      };
      cottage(27,297,41,25,'#9c7661');
      cottage(202,311,81,50,'#a57652');
      cottage(274,297,38,32,'#729083');
      ridge(350,'#deded0');
      ridge(392,'#f3ecdb');
      tree(109,171,193);
      gift(75,350,25,'#b53e35');
      gift(117,350,28,'#386e57');
      gift(134,364,18,'#b98347');
      for (let i=0;i<54;i++) {
        disk(random()*w,42+random()*h,1+random()*1.3,'#fff6dfb0');
      }
      return;
    }
    if (canvas.id==='reserve-string-lights' || canvas.id==='schedule-string-lights') {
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
        disk(x,bulbY,13,halo);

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
        disk(x-1,bulbY-1,1,'#fff9e3');
      }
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
    const active=read(modeKey)!=='orig';
    root.classList.toggle('winter',active);
    // Restore the selected original theme when the Christmas theme is turned off.
    if (active) root.classList.remove('th-navy');
    else window.themeApply?.();
    if(toggle) {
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
