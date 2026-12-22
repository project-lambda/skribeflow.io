(() => {
  const T = JSON.parse(document.getElementById('sf-i18n').textContent);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Hero dictation demo ---------- */
  const samples = T.samples;
  const orb = document.querySelector('.orb');
  const out = document.getElementById('out'), status = document.getElementById('status'), demo = document.querySelector('.demo');
  const chips = [...document.querySelectorAll('.words span')];
  function emit(word, slot){
    const chip = chips[slot]; chip.textContent = word.replace(/[,.।]/g, '');
    if (reduce || !chip.animate) return;
    const w = demo.clientWidth;
    chip.animate([{translate:`${w * (slot === 0 ? .3 : -.3)}px ${w * (slot === 2 ? -.15 : .14)}px`, scale:.3, opacity:0}, {opacity:1, offset:.6}, {}], {duration:520, easing:'cubic-bezier(.16,1,.3,1)'});
  }
  const segs = [...document.querySelectorAll('.seg button')], segInd = document.querySelector('.seg .ind');
  const CHECK = '<svg class="ok" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M20 6 9 17l-5-5"/></svg>';
  let timer = 0, run = 0, sampleIdx = 0, paused = false;
  const esc = s => s.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  function showClean(i){ out.innerHTML = samples[i].clean; status.innerHTML = CHECK + T.status.edited; status.classList.add('clean'); demo.classList.remove('listening'); }
  function play(i){
    clearTimeout(timer); const my = ++run; sampleIdx = i; paused = false; orb.setAttribute('aria-label', T.orbPause);
    segs.forEach((b,k) => b.setAttribute('aria-pressed', k === i)); segInd.style.setProperty('--k', i);
    if (reduce){ showClean(i); return; }
    status.textContent = T.status.listening; status.classList.remove('clean'); demo.classList.add('listening');
    chips.forEach(c => c.textContent = '');
    const parts = samples[i].draft.map(p => typeof p === 'string' ? {t:p} : {t:p.f, f:true});
    const full = [...parts.map(p => p.t).join('')], total = full.length;
    let said = 0;
    let n = 0;
    (function step(){
      if (my !== run) return;
      let left = n, html = '';
      for (const p of parts){
        const chars = [...p.t], take = chars.slice(0, Math.max(0, left)).join('');
        left -= chars.length;
        if (take) html += p.f ? `<span class="soon">${esc(take)}</span>` : esc(take);
      }
      out.innerHTML = `<span class="${i ? 'bn' : ''}">${html}</span><span class="caret"></span>`;
      if (n && (full[n-1] === ' ' || n === total)){ const w = full.slice(0, n).join('').trim().split(' ').pop(); if (w) emit(w, said++ % 3); }
      if (n++ < total){ timer = setTimeout(step, 42); return; }
      timer = setTimeout(() => {
        if (my !== run) return;
        out.querySelectorAll('.soon').forEach(s => s.className = 'filler');
        status.textContent = T.status.cleaning; demo.classList.remove('listening');
        timer = setTimeout(() => {
          if (my !== run) return;
          showClean(i);
          timer = setTimeout(() => play((i + 1) % samples.length), 3200);
        }, 1100);
      }, 650);
    })();
  }
  segs.forEach((b,k) => b.addEventListener('click', () => play(k)));

  /* ---------- Sound orb: WebGL silk sphere, drag to spin, tap to pause ---------- */
  const surface = orb.querySelector('canvas'), obars = orb.querySelector('.obars');
  [9,19,38,24,56,86,44,66,100,63,33,75,48,22,37,18,9].forEach((h,i) => {
    const b = document.createElement('span'); b.style.height = h + '%'; b.style.animationDelay = -i * .17 + 's'; obars.append(b);
  });
  let angle = 0, velocity = 0, elapsed = 0, draw, frame = 0, last = 0, inView = false, drag = null, moved = false;
  function renderer(cv){
    const gl = cv.getContext('webgl', {antialias:false, powerPreference:'low-power'});
    if (!gl) return null;
    const prog = gl.createProgram();
    const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(prog, x); gl.deleteShader(x); };
    sh(gl.VERTEX_SHADER, 'attribute vec2 position;varying vec2 uv;void main(){uv=position;gl_Position=vec4(position,0.,1.);}');
    sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 uv;uniform float turn,time,energy;
      void main(){
        float r=length(uv); if(r>1.)discard;
        float z=sqrt(1.-r*r); vec3 n=vec3(uv,z); vec3 p=n;
        p.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xz;
        float a=sin(p.x*3.+time)+cos(p.z*4.-time*.7);
        float f=p.y*3.+a*.75+.48*sin(5.*p.y+2.*p.x+time);
        f+=energy*.09*sin(13.*p.x+time*7.);
        float wave=sin(f*1.75+p.z);
        vec3 col=mix(vec3(.22,.025,.32),vec3(.91,.055,.37),.5+.48*wave);
        col=mix(col,vec3(1.,.61,.39),smoothstep(.12,1.,sin(f+1.9*p.x)));
        float silk=pow(.5+.5*cos(f*55.),5.);
        col+=vec3(.19,.12,.13)*silk*(.45+.55*wave);
        col+=vec3(.42,.22,.36)*pow(.5+.5*cos(f*3.+p.z),8.);
        col*=1.-.29*smoothstep(.2,.9,z);
        col+=vec3(.48,.32,.36)*pow(max(0.,dot(n,normalize(vec3(-.48,.82,.32)))),8.);
        col+=vec3(.88,.7,.58)*pow(max(0.,dot(n,normalize(vec3(.42,-.9,.4)))),14.);
        col+=pow(1.-z,2.)*vec3(1.,.96,.74);
        float gloss=length((uv-vec2(-.32,.63))*vec2(.85,1.6));
        col+=vec3(.5,.42,.36)*(1.-smoothstep(.0,.4,gloss));
        gl_FragColor=vec4(col,1.);
      }`);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(prog, 'position');
    gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    const [uTurn, uTime, uEnergy] = ['turn','time','energy'].map(k => gl.getUniformLocation(prog, k));
    return t => {
      gl.uniform1f(uTurn, angle); gl.uniform1f(uTime, t);
      gl.uniform1f(uEnergy, demo.classList.contains('listening') && !reduce ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }
  function render(now){
    frame = 0;
    if (!inView || document.hidden) return;
    const dt = Math.min((now - last) / 1000 || 0, .05); last = now;
    const busy = demo.classList.contains('listening');
    if (!reduce && !drag){
      angle += dt * (velocity + (busy ? .68 : .16));
      velocity *= Math.exp(-dt * 4);
      elapsed += dt * (busy ? 1.4 : .43);
    }
    if (draw) draw(elapsed); else orb.style.setProperty('--angle', angle + 'rad');
    if (!reduce) requestRender();
  }
  const requestRender = () => { if (!frame) frame = requestAnimationFrame(render); };
  new IntersectionObserver(es => {
    inView = es[0].isIntersecting;
    if (inView && draw === undefined){
      if (orb.clientWidth < 260 || navigator.hardwareConcurrency <= 4) surface.width = surface.height = 384;
      draw = renderer(surface); orb.classList.toggle('ready', !!draw);
    }
    requestRender();
  }).observe(orb);
  surface.addEventListener('webglcontextlost', e => { e.preventDefault(); draw = null; orb.classList.remove('ready'); });
  surface.addEventListener('webglcontextrestored', () => { draw = renderer(surface); orb.classList.toggle('ready', !!draw); requestRender(); });
  document.addEventListener('visibilitychange', requestRender);

  orb.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    moved = false; velocity = 0; drag = {start:e.clientX, x:e.clientX, id:e.pointerId};
    orb.setPointerCapture(e.pointerId);
  });
  orb.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    moved ||= Math.abs(e.clientX - drag.start) > 5;
    angle += dx * .018; velocity = Math.max(-8, Math.min(8, dx * .55)); drag.x = e.clientX;
    requestRender();
  });
  orb.addEventListener('lostpointercapture', () => { drag = null; });
  orb.addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault(); angle += e.key === 'ArrowLeft' ? -.24 : .24; requestRender();
  });
  orb.addEventListener('click', e => {
    if (moved && e.detail !== 0) return;          // a drag is not a tap
    if (paused){ play(sampleIdx); return; }
    paused = true; clearTimeout(timer); run++;
    demo.classList.remove('listening'); status.classList.remove('clean'); status.textContent = T.status.paused;
    orb.setAttribute('aria-label', T.orbPlay);
  });
  play(T.start);

  /* ---------- User journey ---------- */
  const steps = T.steps;
  const faces = {'f-low':'<path d="M8 16c1.2-1.3 2.5-2 4-2s2.8.7 4 2"/>','f-mid':'<path d="M8.5 15h7"/>','f-high':'<path d="M8 14c1.2 1.6 2.5 2.4 4 2.4s2.8-.8 4-2.4"/>'};
  const face = c => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M9 9.5h.01M15 9.5h.01" stroke-width="2.6"/>${faces[c]}</svg>`;
  const bn = s => s.replace(/([\u0980-\u09FF][\u0980-\u09FF\s]*)/g,'<span class="bn">$1</span>');

  const stagesEl = document.getElementById('stages'), panelsEl = document.getElementById('panels'), curve = document.getElementById('curve');
  const H = 170, yOf = s => 142 - (s - 1) * 28.5;
  const pts = steps.map((s,i) => [100 + i * 200, yOf(s.score)]);
  let d = `M0 ${pts[0][1]} L${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++){
    const p0 = pts[i-1] || pts[i], p1 = pts[i], p2 = pts[i+1], p3 = pts[i+2] || p2;
    d += ` C${p1[0] + (p2[0]-p0[0])/6} ${p1[1] + (p2[1]-p0[1])/6}, ${p2[0] - (p3[0]-p1[0])/6} ${p2[1] - (p3[1]-p1[1])/6}, ${p2[0]} ${p2[1]}`;
  }
  d += ` L1200 ${pts.at(-1)[1]}`;
  document.getElementById('line').setAttribute('d', d);
  document.getElementById('area').setAttribute('d', d + ` L1200 ${H} L0 ${H} Z`);

  const key = document.createElement('div'); key.className = 'stage-key'; key.setAttribute('aria-hidden','true'); key.textContent = T.step;
  stagesEl.append(key);
  const stageInd = document.createElement('div'); stageInd.className = 'stage-ind'; stageInd.setAttribute('aria-hidden','true');
  const tabs = [], dots = [], panels = [];
  steps.forEach((s,i) => {
    const tab = document.createElement('button');
    tab.type = 'button'; tab.className = 'stage'; tab.role = 'tab'; tab.id = `jt-${i}`;
    tab.setAttribute('aria-controls', `jp-${i}`);
    tab.innerHTML = `<span class="n">0${i+1}</span><span class="t">${s.t}</span>`;
    stagesEl.append(tab); tabs.push(tab);

    const dot = document.createElement('button');
    dot.type = 'button'; dot.className = 'pt'; dot.tabIndex = -1;
    dot.setAttribute('aria-label', `${s.t}: ${s.feel[1]}`);
    dot.style.left = `calc(var(--gut) + (100% - var(--gut)) * ${(i + .5) / steps.length})`;
    dot.style.top = `${pts[i][1] / H * 100}%`;
    dot.innerHTML = face(s.feel[0]); dot.style.setProperty('--di', i);
    curve.append(dot); dots.push(dot);

    const p = document.createElement('div');
    p.className = 'panel'; p.id = `jp-${i}`; p.role = 'tabpanel'; p.dataset.step = i + 1;
    p.setAttribute('aria-labelledby', tab.id);
    p.innerHTML = `<div><span class="feel ${s.feel[0]}">${face(s.feel[0])}${s.feel[1]}</span><h3>${s.h}</h3><p class="think">${bn(s.think)}</p></div>
      <dl class="rows"><div class="row"><dt>${T.rowPerson}</dt><dd>${s.doing}</dd></div><div class="row touch"><dt>${T.rowApp}</dt><dd>${s.touch}</dd></div></dl>`;
    panelsEl.append(p); panels.push(p);
    tab.addEventListener('click', () => { stopAuto(); select(i); });
    dot.addEventListener('click', () => { stopAuto(); select(i, true); });
  });

  stagesEl.append(stageInd);
  const prev = document.getElementById('jprev'), next = document.getElementById('jnext'), playBtn = document.getElementById('jplay');
  let cur = 0, auto = 0;
  function select(i, focus){
    cur = i;
    tabs.forEach((t,k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; });
    dots.forEach((t,k) => t.setAttribute('aria-selected', k === i));
    panels.forEach((p,k) => p.classList.toggle('on', k === i)); stageInd.style.setProperty('--k', i);
    prev.disabled = i === 0; next.disabled = i === steps.length - 1;
    if (focus) tabs[i].focus();
  }
  stagesEl.addEventListener('keydown', e => {
    const k = {ArrowRight:1, ArrowLeft:-1}[e.key];
    if (e.key === 'Home'){ e.preventDefault(); stopAuto(); select(0, true); }
    else if (e.key === 'End'){ e.preventDefault(); stopAuto(); select(steps.length - 1, true); }
    else if (k){ e.preventDefault(); stopAuto(); select((cur + k + steps.length) % steps.length, true); }
  });
  prev.addEventListener('click', () => { stopAuto(); select(Math.max(0, cur - 1)); });
  next.addEventListener('click', () => { stopAuto(); select(Math.min(steps.length - 1, cur + 1)); });
  function stopAuto(){ clearInterval(auto); auto = 0; playBtn.setAttribute('aria-pressed','false'); playBtn.querySelector('span').textContent = T.play; }
  playBtn.addEventListener('click', () => {
    if (auto){ stopAuto(); return; }
    if (cur === steps.length - 1) select(0);
    playBtn.setAttribute('aria-pressed','true'); playBtn.querySelector('span').textContent = T.pause;
    auto = setInterval(() => { if (cur >= steps.length - 1) stopAuto(); else select(cur + 1); }, 3000);
  });
  select(0);

  /* ---------- Meeting notes tabs ---------- */
  const nTabs = [...document.querySelectorAll('.n-tabs [role=tab]')], nInd = document.querySelector('.n-ind');
  let nCur = 0;
  const nMove = () => { const t = nTabs[nCur]; nInd.style.setProperty('--x', (t.offsetLeft + 10) + 'px'); nInd.style.setProperty('--w', t.offsetWidth - 20); };
  addEventListener('resize', nMove); document.fonts && document.fonts.ready.then(nMove);
  const nPick = (i, focus) => {
    nCur = i; nMove();
    nTabs.forEach((t,k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).classList.toggle('on', k === i); });
    if (focus) nTabs[i].focus();
  };
  nMove();
  nTabs.forEach((t,i) => {
    t.addEventListener('click', () => nPick(i));
    t.addEventListener('keydown', e => { const k = {ArrowRight:1, ArrowLeft:-1}[e.key]; if (k){ e.preventDefault(); nPick((i + k + nTabs.length) % nTabs.length, true); } });
  });

  /* ---------- Compare explorer (ported from the live site, light colours) ---------- */
  (() => {
    const ex = document.querySelector('.explorer');
    const topics = ex.querySelector('.topics'), period = ex.querySelector('.period'), products = [...ex.querySelectorAll('.product')];
    const C = T.compare, rows = C.rows;
    const icons = [
      'M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4',
      'M2 2l20 20M3 9q2-2 4-2m3-1q6-1 11 3M6 13q3-3 6-2m-3 6q3-3 6 0M12 21h.1',
      'M2 5h13M8 2v3m4 0c-1 6-5 10-10 12m3-9q2 5 6 7m1 6 5-12 5 12m-8-4h6',
      'M12 2v20m5-16H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H7',
      'M13 16H3V4h17v4M2 19h10m3-8h7v10h-7Z'
    ];
    const svg = body => '<svg viewBox="-180 -98 360 196" fill="none">' + body + '</svg>';
    const wave = '<use class="signal" href="#sound-lines"/>';
    const screenWave = '<use class="signal" href="#sound-lines" style="color:#ffabc6"/>';
    const laptop = '<use href="#computer"/>';
    const phone = '<use href="#mobile" transform="translate(81 22) rotate(8)"/>';
    const satellite = (x, y, shape) => `<g transform="translate(${x} ${y})"><circle r="23" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
      <path d="${shape}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    const check = 'M-9 0l6 6L9-7';
    const noWifi = 'M-11-11 11 11M-12-4q2-2 5-3M-3-8Q6-9 12-4M-8 1q4-3 7-3M-3 6q3-2 6 0M0 10h.2';
    function illustration(topic, other){
      if (topic === 0){
        if (!other) return svg(laptop + '<g transform="translate(0 -9)">' + screenWave + '</g>' + satellite(81, -48, 'M-9-7 0-11 9-7V0Q9 7 0 12Q-9 7-9 0ZM-4 0l3 3 5-6'));
        return svg('<g transform="translate(0 -19)"><use href="#cloud-shape"/></g>' +
          '<path class="packets" d="M-24 62V22M24 62V22M0 62V22" stroke="currentColor" stroke-width="2" stroke-dasharray="4 5"/>' +
          '<path d="M0-7v-39m-14 14 14-14 14 14" stroke="#584183" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<g transform="translate(0 65) scale(.74)">' + wave + '</g>');
      }
      if (topic === 1) return svg(laptop + satellite(80, -50, noWifi) +
        (other ? '<path d="M-13-24 13 2M-13 2 13-24" stroke="#ffabc6" stroke-width="5" stroke-linecap="round"/>' :
        '<g transform="translate(0 -12)">' + screenWave + '</g>' + satellite(-77, 30, check)));
      if (topic === 2) return other ? '<div class="lingua"><strong>100+</strong>' + C.languages + '</div>' :
        '<div class="sample-text" lang="bn">আজকের <b>design review</b> শেষ।</div>';
      if (topic === 4) return svg(laptop +
        (other ? phone + '<g transform="translate(-89 10) rotate(-7) scale(1.45 1.12)"><use href="#mobile"/></g>' : '') +
        '<g transform="translate(0 -9)">' + screenWave + '</g>');
      return '';
    }
    const totals = C.totals;          // monthly, yearly (Wispr annual = $12 x 12), in cents
    const dollars = c => '$' + (c / 100).toFixed(c % 100 ? 2 : 0);
    let billing = 0;
    function showPrices(){
      const amounts = totals[billing], unit = C.units[billing];
      products.forEach((card, i) => {
        card.querySelector('.visual').innerHTML = `<div class="price-chart"><strong>${dollars(amounts[i])}</strong> / ${unit}<div><span style="width:${100 * amounts[i] / Math.max(...amounts)}%"></span></div></div>`;
      });
      period.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === billing));
      period.querySelector('output').textContent = C.less[billing].replace('{d}', dollars(amounts[1] - amounts[0]));
    }
    function select(topic){
      topics.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === topic));
      products.forEach((card, i) => {
        card.querySelector('p').textContent = rows[topic][i + 1];
        const art = card.querySelector('.visual');
        art.innerHTML = illustration(topic, i);
        art.setAttribute('aria-hidden', topic !== 3);
        if (!reduce && art.animate) art.animate([{opacity:.4, translate:'0 8px', scale:.94}, {opacity:1, translate:'0 0', scale:1}], {duration:280, easing:'cubic-bezier(.22,.8,.26,1)'});
      });
      period.hidden = topic !== 3;
      if (topic === 3) showPrices();
    }
    rows.forEach(([label], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[i]}"/></svg>`;
      b.append(label);
      b.addEventListener('click', () => select(i));
      topics.append(b);
    });
    C.periods.forEach((label, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      b.addEventListener('click', () => { billing = i; showPrices(); });
      period.append(b);
    });
    period.append(document.createElement('output'));
    select(0);
  })();

  /* ---------- Toast + action items ---------- */
  const snack = document.getElementById('snack'); let snackT = 0;
  const toast = msg => { snack.innerHTML = CHECK + msg; snack.classList.add('show'); clearTimeout(snackT); snackT = setTimeout(() => snack.classList.remove('show'), 2000); };
  document.querySelectorAll('[data-toast]').forEach(b => b.addEventListener('click', () => toast(b.dataset.toast)));
  document.querySelectorAll('.box').forEach(b => {
    b.innerHTML = CHECK;
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', on); b.closest('.act').classList.toggle('done', on);
      if (on) toast(T.markedDone + b.closest('.act').querySelector('.who').childNodes[1].textContent);
    });
  });

  /* ---------- Entrances: rise / slide / pop / fade, staggered per batch ---------- */
  const els = document.querySelectorAll('.reveal');
  if (reduce || !('IntersectionObserver' in window)) els.forEach(e => e.classList.add('in'));
  else {
    const io = new IntersectionObserver(es => {
      es.filter(e => e.isIntersecting)
        .sort((a,b) => a.target.compareDocumentPosition(b.target) & 4 ? -1 : 1)
        .forEach((e,k) => { e.target.style.setProperty('--i', Math.min(k, 8)); e.target.classList.add('in'); io.unobserve(e.target); });
    }, {threshold:.15, rootMargin:'0px 0px -6% 0px'});
    els.forEach(e => io.observe(e));
    // Safety net: never leave on-screen content hidden if the observer is late (background tab, old engine).
    setTimeout(() => els.forEach(e => { if (!e.classList.contains('in') && e.getBoundingClientRect().top < innerHeight){ e.classList.add('in'); io.unobserve(e); } }), 1200);
  }
})();
