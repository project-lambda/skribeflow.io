function paintSilk(){
  // Render the silk folds once, then move the whole layer with CSS.
  const canvas = document.querySelector('.sky canvas')
  const ctx = canvas.getContext('2d')
  canvas.width = 2400
  canvas.height = 1300
  ctx.scale(2,2)
  function ribbon(start, end, colors, opacity) {
    const gradient = ctx.createLinearGradient(0,0,1200,0)
    colors.forEach((color,i) => gradient.addColorStop(i/(colors.length-1),color))
    ctx.strokeStyle = gradient
    for(let i=0;i<220;i++){
      const t=i/220
      const points=start.map((x,k)=>x+(end[k]-x)*t)
      ctx.globalAlpha=opacity*(1-t)**.7*(.65+.35*Math.cos(i*1.6))
      ctx.lineWidth=i%4===0?.65:1.8
      ctx.beginPath()
      ctx.moveTo(0,points[0])
      for(let j=1;j<points.length;j+=6)ctx.bezierCurveTo(...points.slice(j,j+6))
      ctx.stroke()
    }
  }
  ribbon([564,410,820,680,45,1200,177],[690,410,800,850,610,1200,45],
   ['#ffaf8600','#ff9d7900','#ffad64','#ff87b4','#fff'],.56)
  ribbon([512,360,890,677,206,940,376,1060,460,1130,150,1200,120],
   [688,420,719,584,346,905,510,1030,562,1100,600,1200,270],
   ['#ffb085','#ffcd9c','#ff848e','#dc3980','#b2286d'],.78)
  ribbon([585,330,765,645,260,889,408,1060,508,1090,485,1200,246],
   [750,220,470,600,580,860,538,1010,520,1130,256,1200,530],
   ['#fff','#ffbfa5','#fff6dc','#ffdee0','#fff'],.86)
  ribbon([610,390,795,488,376,852,509,1075,596,1120,337,1200,326],
   [668,370,555,572,702,870,482,1020,370,1110,655,1200,555],
   ['#ff9e8d','#ffd1ad','#ff9168','#fc628c','#dc3982'],.82)
  ribbon([620,320,520,601,805,920,539,1050,430,1120,470,1200,500],
   [760,310,440,700,740,967,648,1070,610,1120,575,1200,576],
   ['#fff','#fff4df','#fff','#fff4ce','#fff'],.93)
}
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const hero = document.querySelector('.hero')
const orb = hero.querySelector('.orb, .sample-trigger')
const bars = hero.querySelector('#bars')
const message = hero.querySelector('.message')
const statusLabel = hero.querySelector('.status')
const languages = hero.querySelectorAll('.languages button')
const play = hero.querySelector('.play')
const cloud = hero.querySelector('.words')
if(bars) for(const [i,height] of [9,19,38,24,56,86,44,66,100,63,33,75,48,22,37,18,9].entries()){
  const bar = document.createElement('span')
  bar.style.height = height+'%'
  bar.style.animationDelay = -i*.17+'s'
  bars.append(bar)
}

let selected = hero.querySelector('[aria-pressed=true]')
let words = []
let index = 0
let timer = null
let playbackProgress = null
let angle = 0
let velocity = 0
function emit(text, slot){
  if(!cloud) return
  const word = cloud.children[slot]
  word.textContent = text.replace(/[,.।]/g,'')
  if(motion.matches || !word.animate) return
  const distance = cloud.clientWidth
  word.animate([
    {transform:'translate('+distance*(slot===0?.32:-.32)+'px,'+distance*(slot===2?-.16:.15)+'px) scale(.3)',opacity:0},
    {opacity:1,offset:.6},
    {}
  ],{duration:520,easing:'cubic-bezier(.16,1,.3,1)'})
}
function resetCloud(){
  if(!cloud) return
  cloud.replaceChildren()
  const sample = selected.dataset.highlights.split('|')
  for(const slot of [0,1,2]){
    cloud.append(document.createElement('span'))
    emit(sample[slot],slot)
  }
}
resetCloud()

function setPlaying(active){
  clearInterval(timer)
  timer = active ? setInterval(advance, 410) : null
  hero.classList.toggle('playing',active)
  play.classList.toggle('running',active)
  const label = active ? play.dataset.pause : play.dataset.play
  play.querySelector('span').textContent = label
  orb.setAttribute('aria-label',label)
}
function advance(){
  if(index < words.length){
    emit(words[index],index%3)
    message.textContent = words.slice(0,++index).join(' ')
    playbackProgress?.(.25 + .6*index/words.length)
    return
  }
  setPlaying(false)
  hero.classList.remove('drafting')
  statusLabel.textContent = statusLabel.dataset.clean
  message.textContent = selected.dataset.message
  message.setAttribute('aria-live','polite')
  words = []
  playbackProgress?.(1)
  resetCloud()
  if(!motion.matches && message.animate){
    message.animate([{opacity:.3,transform:'translateY(5px)'},{opacity:1,transform:'none'}],350)
  }
}
function start(button){
  selected = button
  languages.forEach(item=>item.setAttribute('aria-pressed',item===selected))
  words = selected.dataset.draft.split(' ')
  index = 0
  cloud?.replaceChildren(...[0,1,2].map(()=>document.createElement('span')))
  hero.classList.add('drafting')
  statusLabel.textContent = statusLabel.dataset.draft
  message.setAttribute('aria-live','off')
  setPlaying(true)
  advance()
}
function toggle(){
  if(words.length) setPlaying(!timer)
  else start(selected)
}
languages.forEach(button=>button.addEventListener('click',()=>start(button)))
play.addEventListener('click',toggle)

function soundOrb(){
  if(!hero.querySelector(".cinema")) paintSilk()
  // Shade a sphere in object space so dragging turns its folded surface.
  function renderer(surface){
    const gl = surface.getContext('webgl',{antialias:false,powerPreference:'low-power'})
    if(!gl) return null
    const program = gl.createProgram()
    function shader(type,source){
      const part = gl.createShader(type)
      gl.shaderSource(part,source)
      gl.compileShader(part)
      gl.attachShader(program,part)
      gl.deleteShader(part)
    }
    shader(gl.VERTEX_SHADER,`
      attribute vec2 position;
      varying vec2 uv;
      void main(){uv=position;gl_Position=vec4(position,0.,1.);}
    `)
    shader(gl.FRAGMENT_SHADER,`
      precision highp float;
      varying vec2 uv;
      uniform float turn, time, energy;
      void main(){
        float r=length(uv);
        if(r>1.)discard;
        float z=sqrt(1.-r*r);
        vec3 n=vec3(uv,z);
        vec3 p=n;
        p.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xz;
        float a=sin(p.x*3.+time)+cos(p.z*4.-time*.7);
        float f=p.y*3.+a*.75+.48*sin(5.*p.y+2.*p.x+time);
        f+=energy*.09*sin(13.*p.x+time*7.);
        float wave=sin(f*1.75+p.z);
        vec3 dark=vec3(.22,.025,.32);
        vec3 rose=vec3(.91,.055,.37);
        vec3 peach=vec3(1.,.61,.39);
        vec3 col=mix(dark,rose,.5+.48*wave);
        col=mix(col,peach,smoothstep(.12,1.,sin(f+1.9*p.x)));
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
      }
    `)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return null
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
    const pos = gl.getAttribLocation(program,'position')
    gl.enableVertexAttribArray(pos)
    gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0)
    const [turn,time,energy] = ['turn','time','energy'].map(name=>gl.getUniformLocation(program,name))
    return (t)=>{
      gl.uniform1f(turn,angle)
      gl.uniform1f(time,t)
      gl.uniform1f(energy,timer && !motion.matches ? 1 : 0)
      gl.drawArrays(gl.TRIANGLES,0,3)
    }
  }

  const surface = orb.querySelector('canvas')
  let draw, frame, lastTime, inView = false
  let elapsed = 0
  let drag = null
  let moved = false
  function render(now){
    frame = null
    if(!inView || document.hidden) return
    const dt = Math.min((now-lastTime)/1000 || 0,.05)
    lastTime = now
    if(!motion.matches && !drag){
      angle += dt*(velocity+(timer ? .68 : .16))
      velocity *= Math.exp(-dt*4)
      elapsed += dt*(timer ? 1.4 : .43)
    }
    if(draw) draw(elapsed)
    else orb.style.setProperty('--angle',angle+'rad')
    if(draw && !motion.matches) requestRender()
  }
  function requestRender(){
    if(!frame) frame = requestAnimationFrame(render)
  }
  new IntersectionObserver(entries=>{
    inView = entries[0].isIntersecting
    if(inView && draw === undefined){
      if(orb.clientWidth<260 || navigator.hardwareConcurrency<=4) surface.width=surface.height=384
      draw = renderer(surface)
      orb.classList.toggle('ready',!!draw)
    }
    requestRender()
  }).observe(orb)
  surface.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    draw = null
    orb.classList.remove('ready')
  })
  surface.addEventListener('webglcontextrestored',()=>{
    draw = renderer(surface)
    orb.classList.toggle('ready',!!draw)
    requestRender()
  })
  document.addEventListener('visibilitychange',requestRender)
  motion.addEventListener('change',requestRender)

  orb.addEventListener('pointerdown',event=>{
    if(!event.isPrimary || event.button!==0) return
    moved = false
    velocity = 0
    drag = {start:event.clientX,x:event.clientX,id:event.pointerId}
    orb.setPointerCapture(event.pointerId)
  })
  orb.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId) return
    const dx = event.clientX-drag.x
    moved ||= Math.abs(event.clientX-drag.start)>5
    angle += dx*.018
    velocity = Math.max(-8,Math.min(8,dx*.55))
    drag.x = event.clientX
    requestRender()
  })
  orb.addEventListener('lostpointercapture',()=>{drag=null})
  orb.addEventListener('click',event=>{
    if(!moved || event.detail===0) toggle()
  })
  orb.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key)) return
    event.preventDefault()
    angle += event.key==='ArrowLeft'?-.24:.24
    requestRender()
  })
}
function playground(){
  const wave = hero.querySelector('.playground canvas')
  const context = wave.getContext('2d')
  let width, height, focus = .5, strength = 0, target = 0
  let visible = false, frame, phase = 0, last = 0
  function resize(){
    const ratio = Math.min(devicePixelRatio,2)
    width = wave.clientWidth
    height = wave.clientHeight
    wave.width = width*ratio
    wave.height = height*ratio
    context.setTransform(ratio,0,0,ratio,0,0)
    requestDraw()
  }
  function requestDraw(){
    if(!frame && visible && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function draw(now){
    frame = null
    if(!visible) return
    phase += motion.matches ? 0 : Math.min(now-last,50)*(timer ? .006 : .0014)
    last = now
    strength += motion.matches ? target-strength : (target-strength)*.14
    context.clearRect(0,0,width,height)
    const count = Math.ceil(width/7)
    const gradient = context.createLinearGradient(0,0,width,0)
    const colors = ['#faaf72','#e54677','#80245f','#e54677','#faaf72']
    colors.forEach((color,i)=>gradient.addColorStop(i/4,color))
    context.strokeStyle = gradient
    context.lineWidth = 4
    context.lineCap = 'round'
    for(let i=0;i<count;i++){
      const x = i/count
      const dx = x-focus
      const swell = strength*Math.exp(-110*dx*dx)
      const size = .14+.38*Math.sin(12*x+phase)**2+.24*Math.cos(22*x-phase)**2
      const beat = .44+.52*Math.cos(i*.79+phase*2)**2
      const amp = Math.min(.48,(size*beat+.65*swell)*(timer ? .62 : .45))*height
      const y = height*(.5+.07*Math.sin(x*14-phase))
      context.beginPath()
      context.moveTo(width*x,y-amp)
      context.lineTo(width*x,y+amp)
      context.stroke()
    }
    if(!motion.matches) requestDraw()
  }
  const area = wave.parentElement
  area.addEventListener('pointermove',event=>{
    focus = event.clientX/width
    target = 1
    requestDraw()
  })
  area.addEventListener('pointerleave',()=>{target=0;requestDraw()})
  orb.addEventListener('click',toggle)
  new ResizeObserver(resize).observe(wave)
  new IntersectionObserver(([entry])=>{
    visible = entry.isIntersecting
    requestDraw()
  }).observe(wave)
  document.addEventListener('visibilitychange',requestDraw)
  motion.addEventListener('change',requestDraw)
}

function cinematic(){
  const sequence = hero.parentElement
  const scene = hero.querySelector('.scene')
  hero.querySelector('.paper').append(hero.querySelector('.transcript'))
  orb.addEventListener('click',toggle)
  let previous = -1
  function update(){
    if(motion.matches){
      scene.style.removeProperty('--progress')
      return
    }
    const top = sequence.getBoundingClientRect().top
    const pinned = getComputedStyle(hero).position === 'sticky'
    const progress = pinned
      ? (parseFloat(getComputedStyle(hero).top)-top)/(sequence.offsetHeight-hero.offsetHeight)
      : (innerHeight*.72-scene.getBoundingClientRect().top)/Math.min(innerHeight*.58,scene.offsetHeight)
    const fraction = Math.max(0,Math.min(1,progress))
    if(previous === fraction) return
    previous = fraction
    scene.style.setProperty('--progress',fraction)
    if(timer || words.length) return
    const text = selected.dataset.draft.split(' ')
    const draft = fraction<.88
    hero.classList.toggle('drafting',draft)
    statusLabel.textContent = draft ? statusLabel.dataset.draft : statusLabel.dataset.clean
    const next = draft ? text.slice(0,Math.ceil(text.length*(.32+fraction*.85))).join(' ') : selected.dataset.message
    if(message.textContent!==next) message.textContent = next
  }
  window.addEventListener('scroll',update,{passive:true})
  window.addEventListener('resize',update)
  motion.addEventListener('change',update)
  update()
}

if(document.body.classList.contains('v1')) playground()
else if(document.body.classList.contains('v2')) cinematic()
else {
  soundOrb()
  if(hero.querySelector('.cinema')) cinematicOrb()
}

// The same timeline is driven by scroll distance or by the sample player.
function cinematicOrb(){
  const sequence = hero.parentElement
  const scene = hero.querySelector('.scene')
  const sheet = hero.querySelector('.sheet')
  const cue = hero.querySelector('.cue')
  const compare = hero.querySelector('.compare-text')
  const cueText = cue.querySelector('span')
  const backdrop = hero.querySelector('.sky canvas')
  const narrow = matchMedia('(max-width:850px), (max-height:660px)')
  const landscape = matchMedia('(min-width:540px) and (max-width:900px) and (max-height:540px)')
  sheet.append(message,statusLabel)
  let startY, travel, lastScroll, frame

  function paintStars(){
    const ctx = backdrop.getContext('2d')
    const width = backdrop.clientWidth
    const height = backdrop.clientHeight
    const ratio = Math.min(devicePixelRatio,2)
    backdrop.width = width*ratio
    backdrop.height = height*ratio
    ctx.scale(ratio,ratio)
    let seed = 823
    const random = () => (seed = seed*16807%2147483647)/2147483647
    for(let i=0;i<width*.36;i++){
      const x = random()*width, y = random()*height
      const radius = random()**4*1.3+.25
      ctx.fillStyle = 'rgba(255,223,210,'+(.12+random()*.65)*(x/width+.2)+')'
      ctx.beginPath()
      ctx.arc(x,y,radius,0,Math.PI*2)
      ctx.fill()
      if(i%30===0){
        ctx.fillRect(x-4,y-.4,8,.8)
        ctx.fillRect(x-.4,y-4,.8,8)
      }
    }
    const light = ctx.createLinearGradient(0,0,width,0)
    light.addColorStop(0,'#ff9d9930')
    light.addColorStop(.32,'#f673a32b')
    light.addColorStop(.67,'#fe779dcc')
    light.addColorStop(1,'#ffbd8bca')
    ctx.strokeStyle = light
    ctx.lineWidth = .7
    for(let i=0;i<86;i++){
      const t=i/85
      ctx.globalAlpha = .46*(1-t)**1.3
      ctx.beginPath()
      ctx.moveTo(0,height*(.86+t*.08))
      ctx.bezierCurveTo(width*.38,height*(1.18-t*.4),width*.61,height*(.68+t*.47),width,height*(.27+t*.38))
      ctx.stroke()
    }
  }

  function present(progress,automatic){
    compare.hidden = progress < .92
    compare.textContent = compare.dataset.draft
    const atEnd = lastScroll >= .98
    cueText.textContent = atEnd ? cue.dataset.back : cue.dataset.scroll
    cue.classList.toggle('back',atEnd)
    const dock = motion.matches ? 1 : Math.min(1,progress/.6)
    const eased = dock*dock*(3-2*dock)
    hero.classList.toggle('autoplay',automatic)
    sequence.style.setProperty('--progress',progress)
    sequence.style.setProperty('--dock',eased)
    sequence.style.setProperty('--open',Math.max(0,Math.min(1,(eased-.23)*1.7)))
    if(!automatic){
      const draft = progress<.92
      const tokens = selected.dataset.draft.split(' ')
      const count = Math.max(1,Math.ceil((progress-.29)*tokens.length/.54))
      const next = draft ? tokens.slice(0,count).join(' ') : selected.dataset.message
      message.setAttribute('aria-live','off')
      if(message.textContent!==next) message.textContent = next
      hero.classList.toggle('drafting',draft)
      statusLabel.textContent = draft ? statusLabel.dataset.draft : statusLabel.dataset.clean
    }
  }

  compare.addEventListener('click',()=>{
    const draft = hero.classList.toggle('drafting')
    message.setAttribute('aria-live','polite')
    message.textContent = draft ? selected.dataset.draft : selected.dataset.message
    statusLabel.textContent = draft ? statusLabel.dataset.draft : statusLabel.dataset.clean
    compare.textContent = draft ? compare.dataset.edit : compare.dataset.draft
  })

  function scrub(){
    frame = null
    if(motion.matches) return
    const progress = landscape.matches ? 0 : Math.max(0,Math.min(1,(scrollY-startY)/travel))
    if(progress===lastScroll || (narrow.matches && words.length && progress<1)) return
    lastScroll = progress
    if(words.length){
      setPlaying(false)
      words = []
      resetCloud()
    }
    present(progress,false)
  }
  function measure(){
    const compact = narrow.matches
    const parent = compact ? scene : hero
    if(cue.parentElement!==parent) parent.append(cue)
    startY = compact ? hero.querySelector('.pitch').offsetHeight+hero.offsetTop : 0
    travel = compact ? innerHeight*.59 : Math.max(1,sequence.offsetHeight-hero.offsetHeight)
    if(compact && innerWidth<=850){
      const runway = parseFloat(getComputedStyle(hero,'::after').height)
      if(runway) travel = runway*.9
    }
    if(compact && innerWidth>850){
      startY = 0
      travel = Math.max(1,hero.offsetHeight*.52)
    }
    paintStars()
    if(motion.matches && !words.length){
      lastScroll = undefined
      present(1,false)
    }else scrub()
  }
  playbackProgress = fraction=>{
    present(fraction,true)
    if(index!==1 || !narrow.matches) return
    // On small phones bring the transcript into view without hijacking later scrolls.
    const bounds = scene.querySelector('.cinema').getBoundingClientRect()
    const bottom = document.querySelector('.app-tabs').getBoundingClientRect().top || innerHeight
    const top = document.querySelector('header').getBoundingClientRect().bottom
    const controls = scene.querySelector('.languages').getBoundingClientRect()
    const delta = Math.min(controls.bottom-bottom+12,bounds.top-top-4)
    if(delta>0 || landscape.matches) window.scrollBy({top:delta,behavior:motion.matches?'instant':'smooth'})
  }
  cue.addEventListener('click',()=>{
    const finished = lastScroll>=.98
    window.scrollTo({top:finished ? 0 : startY+travel,behavior:'smooth'})
  })
  window.addEventListener('scroll',()=>{
    if(!frame) frame = requestAnimationFrame(scrub)
  },{passive:true})
  window.addEventListener('resize',measure)
  motion.addEventListener('change',measure)
  measure()
  document.fonts.ready.then(measure)
}

// Reuse the published comparison rows for the interactive view and the table.
function comparisonExplorer(explorer){
  const section = explorer.closest('section')
  const rows = [...section.querySelectorAll('tbody tr')]
  const names = section.querySelectorAll('thead th')
  const products = explorer.querySelectorAll('.product')
  const topics = explorer.querySelector('.topics')
  const period = explorer.querySelector('.period')
  const bn = document.documentElement.lang === 'bn'
  const labels = bn ? ['প্রসেসিং','অফলাইন','ভাষা','Pro-র দাম','ডিভাইস'] :
    ['Processing','Offline','Languages','Pro pricing','Devices']
  const icons = [
    'M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4',
    'M2 2l20 20M3 9q2-2 4-2m3-1q6-1 11 3M6 13q3-3 6-2m-3 6q3-3 6 0M12 21h.1',
    'M2 5h13M8 2v3m4 0c-1 6-5 10-10 12m3-9q2 5 6 7m1 6 5-12 5 12m-8-4h6',
    'M12 2v20m5-16H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H7',
    'M13 16H3V4h17v4M2 19h10m3-8h7v10h-7Z'
  ]
  const svg = body=>'<svg viewBox="-180 -98 360 196" fill="none">'+body+'</svg>'
  const wave = '<use class="signal" href="#sound-lines"/>'
  const laptop = '<use href="#computer"/>'
  const phone = '<use href="#mobile" transform="translate(81 22) rotate(8)"/>'
  const satellite = (x,y,shape)=>`<g transform="translate(${x} ${y})">
    <circle r="23" fill="#35233e" stroke="currentColor"/>
    <path d="${shape}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>`
  const check = 'M-9 0l6 6L9-7'
  const noWifi = 'M-11-11 11 11M-12-4q2-2 5-3M-3-8Q6-9 12-4M-8 1q4-3 7-3M-3 6q3-2 6 0M0 10h.2'
  function illustration(topic,other){
    if(topic===0){
      if(!other) return svg(laptop+'<g transform="translate(0 -9)">'+wave+'</g>'+
        satellite(81,-48,'M-9-7 0-11 9-7V0Q9 7 0 12Q-9 7-9 0ZM-4 0l3 3 5-6'))
      return svg('<g transform="translate(0 -19)"><use href="#cloud-shape"/></g>'+
        '<path class="packets" d="M-24 62V22M24 62V22M0 62V22" stroke="currentColor" stroke-width="2" stroke-dasharray="4 5"/>'+
        '<path d="M0-7v-39m-14 14 14-14 14 14" stroke="#584183" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'+
        '<g transform="translate(0 65) scale(.74)">'+wave+'</g>')
    }
    if(topic===1) return svg(laptop+satellite(80,-50,noWifi)+
      (other?'<path d="M-13-24 13 2M-13 2 13-24" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>':
      '<g transform="translate(0 -12)">'+wave+'</g>'+satellite(-77,30,check)))
    if(topic===2) return other ?
      '<div class="lingua"><strong>100+</strong>'+(bn?'ভাষা':'languages')+'</div>' :
      '<div class="sample-text" lang="bn">আজকের <b>design review</b> শেষ।</div>'
    if(topic===4) return svg(laptop+
      (other?phone+'<g transform="translate(-89 10) rotate(-7) scale(1.45 1.12)"><use href="#mobile"/></g>':'')+
      '<g transform="translate(0 -9)">'+wave+'</g>')
    return ''
  }
  // Monthly price and annual total, in cents, from the Pro row.
  const quotes = [...rows[3].querySelectorAll('td')].map(cell=>
    [...cell.textContent.matchAll(/\$(\d+(?:\.\d+)?)/g)].map(m=>Math.round(Number(m[1])*100)))
  const totals = [[quotes[0][0],quotes[1][0]],[quotes[0][1],quotes[1][1]*12]]
  const dollars = cents=>'$'+(cents/100).toFixed(cents%100?2:0)
  let billing = 0
  function showPrices(){
    const amounts = totals[billing]
    products.forEach((card,i)=>{
      const amount = amounts[i]
      const unit = bn ? ['মাস','বছর'] : ['month','year']
      card.querySelector('.visual').innerHTML = `<div class="price-chart">
        <strong>${dollars(amount)}</strong> / ${unit[billing]}
        <div><span style="width:${100*amount/Math.max(...amounts)}%"></span></div></div>`
    })
    period.querySelectorAll('button').forEach((button,i)=>button.setAttribute('aria-pressed',i===billing))
    const difference = dollars(amounts[1]-amounts[0])
    period.querySelector('output').textContent = bn ?
      `লিপিকারে ${billing?'বছরে':'মাসে'} ${difference} কম` :
      `SkribeFlow costs ${difference} less per ${billing?'year':'month'}`
  }
  function select(topic){
    topics.querySelectorAll('button').forEach((button,i)=>button.setAttribute('aria-pressed',i===topic))
    products.forEach((card,i)=>{
      card.querySelector('h3').textContent = names[i+1].textContent
      card.querySelector('p').textContent = rows[topic].cells[i+1].textContent
      const art = card.querySelector('.visual')
      art.innerHTML = illustration(topic,i)
      art.setAttribute('aria-hidden',topic!==3)
      if(!motion.matches && art.animate) art.animate([
        {opacity:.4,transform:'translateY(8px) scale(.94)'},{opacity:1,transform:'none'}
      ],{duration:340,easing:'ease-out'})
    })
    period.hidden = topic!==3
    if(topic===3) showPrices()
  }
  labels.forEach((label,i)=>{
    const button = document.createElement('button')
    button.innerHTML = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[i]}"/></svg>`
    button.append(label)
    button.title = rows[i].cells[0].textContent
    button.addEventListener('click',()=>select(i))
    topics.append(button)
  })
  const periods = bn ? ['মাসিক','বার্ষিক'] : ['Monthly','Annual']
  periods.forEach((label,i)=>{
    const button = document.createElement('button')
    button.textContent = label
    button.addEventListener('click',()=>{billing=i;showPrices()})
    period.append(button)
  })
  period.append(document.createElement('output'))
  select(0)
  explorer.querySelector('.matchup').setAttribute('aria-live','polite')
  explorer.hidden = false
  section.querySelector('.all-rows').open = false
}
document.querySelectorAll('.explorer').forEach(comparisonExplorer)

function appNavigation(tabs){
  const menu = document.querySelector('#mobile-menu')
  const trigger = tabs.querySelector('button')
  const links = [...tabs.querySelectorAll('a')]
  const targets = links.map(link=>document.querySelector(link.hash))
  const mobile = matchMedia('(max-width:900px)')
  trigger.addEventListener('click',()=>menu.showModal())
  menu.addEventListener('click',event=>{
    if(event.target.closest('a') || (event.target===menu && event.clientY<menu.getBoundingClientRect().top)) menu.close()
  })
  mobile.addEventListener('change',()=>{if(!mobile.matches) menu.close()})
  let scheduled = false
  function update(){
    scheduled = false
    if(!mobile.matches) return
    const edge = Math.min(innerHeight*.32,190)
    let active = 0
    targets.forEach((section,i)=>{
      if(section.getBoundingClientRect().top<=edge) active=i
    })
    const more = document.querySelector('#faq').getBoundingClientRect().top<=edge ||
      (active===1 && document.querySelector('#privacy').getBoundingClientRect().top<=edge)
    links.forEach((link,i)=>{
      if(active===i && !more) link.setAttribute('aria-current','location')
      else link.removeAttribute('aria-current')
    })
    trigger.classList.toggle('current',more)
  }
  function schedule(){
    if(!scheduled && mobile.matches){
      scheduled = true
      requestAnimationFrame(update)
    }
  }
  window.addEventListener('scroll',schedule,{passive:true})
  window.addEventListener('resize',schedule)
  document.fonts.ready.then(schedule)
  // Keep each value beside its column label when the table stacks.
  const table = document.querySelector('.all-rows table')
  for(const row of table.tBodies[0].rows){
    for(const cell of row.querySelectorAll('td')){
      cell.dataset.product = table.tHead.rows[0].cells[cell.cellIndex].textContent
    }
  }
}
const appTabs = document.querySelector('.app-tabs')
if(appTabs) appNavigation(appTabs)
