'use strict';

const $ = s => document.querySelector(s);
const scene = $('.scene');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

// The QR fragment stays local. A changed link always starts a new session.
window.addEventListener('hashchange',()=>location.reload());
async function deliver() {
  const ticket = Envelope.ticketFrom(location.hash);
  if (!ticket) return;
  const status = $('#gate-message');
  const retry = $('#reload');
  retry.addEventListener('click',()=>location.reload());
  if(!window.isSecureContext || !window.crypto?.subtle) {
    status.textContent = 'Открой ссылку с QR-кода в браузере телефона.';
    return;
  }
  status.textContent = 'Доставляю письмо…';
  const abort = new AbortController();
  const timer = setTimeout(()=>abort.abort(),25000);
  try {
    const response = await fetch('letter-v3.bin?v=5',{credentials:'omit',redirect:'error',signal:abort.signal});
    if (!response.ok) throw Error('delivery');
    const {template,piano} = await Delivery.open(ticket,await response.arrayBuffer());
    if (ticket !== Envelope.ticketFrom(location.hash)) return;
    // Install authenticated markup only after the entire package has been verified.
    const body = document.createElement('template');
    body.innerHTML = template;
    $('#entry').replaceWith(body.content);
    document.title = 'Тайный Санта · ' + $('#salutation').textContent.trim();
    startCard(ticket,piano);
  } catch (error) {
    if(error.name === 'OperationError') {
      status.textContent = 'Ссылка не подошла. Отсканируй QR-код с открытки ещё раз.';
    } else {
      status.textContent = 'Не удалось получить письмо. Проверь подключение к интернету.';
      retry.hidden = false;
    }
  } finally { clearTimeout(timer) }
}

function startCard(ticket,piano) {
  const post = $('.post');
  const sound = $('.sound');
  const score = $('.score');
  score.src = URL.createObjectURL(new Blob([piano],{type:'audio/mpeg'}));
  score.load();
  const reveal = $('.reveal');
  const welcome = $('.welcome');
  const visitor = $('.visitor');
  let hideTimer;

  // Keep play() inside the original tap, before any animation or asynchronous work.
  let wantsMusic = true;
  function setSound(on) {
    wantsMusic = on;
    sound.setAttribute('aria-pressed',String(on));
    sound.title = on ? 'Выключить музыку' : 'Включить музыку';
    sound.setAttribute('aria-label',sound.title);
    if (!on) score.pause();
  }
  function playScore() {
    if (!wantsMusic || !score.paused) return;
    score.play().catch(error=>{
      if (error.name !== 'AbortError') setSound(false);
    });
  }
  sound.addEventListener('click',()=>{
    setSound(!wantsMusic);
    if (post.hidden || post.inert) playScore();
  });
  $('.unseal').addEventListener('click',()=>{
    if (post.inert || post.hidden) return;
    post.inert = true;
    playScore();
    const seal = $('.wax').getBoundingClientRect();
    burst(seal.left+seal.width/2,seal.top+seal.height/2);
    post.classList.add('unsealing');
    setTimeout(()=>{
      post.hidden = true;
      welcome.hidden = visitor.hidden = false;
      window.scrollTo(0,0);
      visitor.classList.add('arriving');
      $('.welcome h1').focus({preventScroll:true});
    },reduce.matches ? 0 : 1210);
  });

  // A request only fetches encrypted bytes. Neither part of the key is sent to GitHub.
  const retry = $('.retry');
  const panel = $('.unlock');
  const form = $('.unlock form');
  const field = $('#key');
  const message = $('.notice');
  const hint = $('#hint');
  const claim = $('.claim');
  const certificate = $('.certificate');
  const pdfView = $('.pdf-view');
  const pdfOpen = $('.pdf-open');
  const pdfStatus = $('.pdf-status');
  const pageCanvas = $('.pdf-view canvas');
  const letter = $('.reveal .letter');
  const relock = $('.relock');
  const toggle = $('.view-key');
  const submit = $('.unlock-button');
  let packet;
  let generation = 0;
  let activeDocument;

  // Render the actual PDF locally. No upload to a document viewer or third-party CDN.
  async function displayPdf(bytes,task) {
    let loading;
    try {
      const pdfjs = await import('./assets/pdf.min.js');
      if (task !== generation) return;
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('assets/pdf.worker.min.js',document.baseURI).href;
      loading = pdfjs.getDocument({data:bytes, isEvalSupported:false, useWasm:false,
        useWorkerFetch:false, enableXfa:false, disableAutoFetch:true});
      activeDocument = loading;
      const doc = await loading.promise;
      const page = await doc.getPage(1);
      if (task !== generation) return;
      const size = page.getViewport({scale:1});
      const viewport = page.getViewport({scale:2048/Math.max(size.width,size.height)});
      // Draw off screen so that closing the card cannot expose a partially rendered page.
      const buffer = document.createElement('canvas');
      buffer.width = Math.ceil(viewport.width);
      buffer.height = Math.ceil(viewport.height);
      await page.render({canvasContext:buffer.getContext('2d'),viewport}).promise;
      if (task !== generation) return;
      pageCanvas.width = buffer.width;
      pageCanvas.height = buffer.height;
      pageCanvas.getContext('2d').drawImage(buffer,0,0);
      buffer.width = buffer.height = 0;
      pdfStatus.textContent = doc.numPages>1 ? 'Здесь первая страница. Открой PDF, чтобы увидеть все страницы.' : '';
      pdfView.hidden = false;
    } catch {
      if (task===generation) pdfStatus.textContent = 'Чтобы посмотреть сертификат, нажми «Открыть PDF» или скачай его.';
    } finally {
      if (loading && loading===activeDocument) {
        activeDocument = null;
        loading.destroy().catch(()=>{});
      }
    }
  }
  function showCertificate(pdf,task) {
    const file = new Blob([pdf],{type:'application/pdf'});
    const url = URL.createObjectURL(file);
    for (const link of [claim,pdfOpen,pdfView]) link.href = url;
    panel.hidden = true;
    letter.classList.add('unwrapped');
    reveal.setAttribute('aria-labelledby','gift-title');
    certificate.hidden = false;
    pdfStatus.textContent = 'Открываю сертификат…';
    $('#gift-title').focus({preventScroll:true});
    window.scrollTo(0,0);
    displayPdf(pdf,task);
  }
  function showCode(visible) {
    field.type = visible ? 'text' : 'password';
    toggle.setAttribute('aria-label',visible ? 'Скрыть код' : 'Показать код');
    toggle.setAttribute('aria-pressed',String(visible));
  }
  function clearGift() {
    generation++;
    if (activeDocument) activeDocument.destroy().catch(()=>{});
    activeDocument = null;
    if (claim.protocol === 'blob:') URL.revokeObjectURL(claim.href);
    for (const link of [claim,pdfOpen,pdfView]) link.removeAttribute('href');
    pageCanvas.width = pageCanvas.height = 0;
    pdfStatus.textContent = '';
    letter.classList.remove('unwrapped');
    reveal.setAttribute('aria-labelledby','wish');
    certificate.hidden = pdfView.hidden = form.hidden = retry.hidden = true;
    panel.hidden = false;
    field.value = hint.textContent = message.textContent = '';
    field.removeAttribute('aria-invalid');
    submit.disabled = false;
    submit.textContent = 'Получить подарок';
    showCode(false);
    packet = null;
  }
  async function loadGift() {
    clearGift();
    const task = generation;
    form.hidden = false;
    submit.disabled = true;
    submit.textContent = 'Загружаю подарок…';
    try {
      const response = await fetch('gift.txt?v=5',{cache:'no-store',credentials:'omit',redirect:'error'});
      if (!response.ok) throw Error();
      const data = await response.text();
      if (task !== generation) return;
      packet = Envelope.unpack(data);
      submit.disabled = false;
      submit.textContent = 'Получить подарок';
    } catch {
      if (task !== generation) return;
      form.hidden = true;
      message.textContent = 'Не удалось загрузить подарок. Проверь подключение к интернету.';
      retry.textContent = 'Попробовать ещё раз';
      retry.hidden = false;
    }
  }
  retry.addEventListener('click',loadGift);
  toggle.addEventListener('click',()=>showCode(field.type==='password'));
  relock.addEventListener('click',()=>{
    loadGift();
    $('#wish').focus({preventScroll:true});
  });
  field.addEventListener('input',()=>{
    field.removeAttribute('aria-invalid');
    hint.textContent = '';
  });
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if (!packet || submit.disabled) return;
    const task = generation;
    submit.disabled = true;
    submit.textContent = 'Проверяю код…';
    hint.textContent = '';
    let pdf;
    try {
      pdf = await Envelope.open(field.value,ticket,packet);
    } catch {
      if (task !== generation) return;
      hint.textContent = 'Код не подошёл. Проверь написание и попробуй ещё раз.';
      field.setAttribute('aria-invalid','true');
      submit.disabled = false;
      submit.textContent = 'Получить подарок';
      return;
    }
    if (task !== generation) return;
    field.value = '';
    packet = null;
    form.hidden = true;
    if (!pdf) {
      message.textContent = 'Код подошёл! Сертификат ещё в пути. Загляни чуть позже!';
      retry.hidden = false;
      retry.textContent = 'Проверить ещё раз';
      return;
    }
    showCertificate(pdf,task);
  });
  window.addEventListener('pagehide',clearGift);
  window.addEventListener('pageshow',e=>{ if (e.persisted && !reveal.hidden) loadGift(); });

  function openGift() {
    if (!reveal.hidden || !post.hidden) return;
    visitor.classList.remove('arriving');
    const box = $('.box-hit').getBoundingClientRect();
    burst(box.left + box.width / 2, box.top + box.height * .18);
    welcome.inert = visitor.inert = true;
    scene.classList.add('opened');
    reveal.hidden = false;
    loadGift();
    $('#wish').focus({preventScroll:true});
    window.scrollTo(0,0);
    hideTimer = setTimeout(() => {
      visitor.hidden = welcome.hidden = true;
    }, reduce.matches ? 0 : 780);
  }

  function restart() {
    clearGift();
    clearTimeout(hideTimer);
    reveal.hidden = true;
    visitor.hidden = welcome.hidden = true;
    welcome.inert = visitor.inert = false;
    scene.classList.remove('opened');
    post.classList.remove('unsealing');
    post.hidden = post.inert = false;
    score.pause();
    score.currentTime = 0;
    $('#salutation').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  $('.open').addEventListener('click', openGift);
  $('.box-hit').addEventListener('click', openGift);
  $('.restart').addEventListener('click', restart);
  document.addEventListener('keydown',e=>{ if(e.key==='Escape' && !reveal.hidden) restart() });
  window.addEventListener('pagehide',e=>{
    score.pause();
    if (!e.persisted) URL.revokeObjectURL(score.src);
  });
  window.addEventListener('pageshow',e=>{ if (e.persisted && post.hidden) setSound(false) });
}

// Two speeds of snowfall and a short spray of golden stars from the bow.
const canvas = $('.weather');
const ctx = canvas.getContext('2d');
const random = (lo,hi) => lo + Math.random() * (hi-lo);
let width, height, snow = [], sparks = [], frame, lastTime;
function fit() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = scene.clientWidth;
  height = scene.clientHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const count = Math.min(165,Math.ceil(width * height / 8500));
  snow = Array.from({length:count}, (_,i) => ({
    x:random(0,width), y:random(-8,height), offset:random(0,6.28),
    size: i%7 ? random(.8,2.3) : random(2.4,4),
    opacity:random(.28,.92), speed:random(11,28), drift:random(2,12)
  }));
}
function burst(x,y) {
  if (reduce.matches) return;
  const bounds = canvas.getBoundingClientRect();
  sparks = Array.from({length:82}, () => {
    const angle = random(0,Math.PI*2);
    const speed = random(95, Math.min(700, width*.6+170));
    return {
      x:x-bounds.left, y:y-bounds.top, vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed-240,
      size:random(2.5,9), life:random(.68,1.65), color:Math.random()>.5 ? '#ffcf62' : '#fffbee'
    };
  });
}
function draw(time) {
  const dt = Math.min(.05,(time - (lastTime || time))/1000);
  lastTime = time;
  ctx.clearRect(0,0,width,height);
  ctx.fillStyle = '#fff';
  for (const f of snow) {
    f.y += dt*(f.speed+f.size*6);
    f.x += dt*(Math.sin(time*.00085+f.offset)*f.drift+4);
    if (f.y > height+5) { f.y = -5; f.x = random(0,width) }
    if (f.x>width+5) f.x = -5;
    ctx.globalAlpha = f.opacity * (.83+.16*Math.sin(time*.002+f.offset));
    ctx.beginPath();
    ctx.arc(f.x,f.y,f.size,0,2*Math.PI);
    ctx.fill();
  }
  for (const s of sparks) {
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 360 * dt;
    s.vx *= 1-dt*.72;
    ctx.globalAlpha = Math.max(0,Math.min(1,s.life*1.6));
    ctx.fillStyle = s.color;
    ctx.beginPath();
    for (let i=0;i<8;i++) {
      const t = i*Math.PI/4+s.life;
      const r = i%2 ? s.size*.3 : s.size;
      ctx.lineTo(s.x+Math.cos(t)*r,s.y+Math.sin(t)*r);
    }
    ctx.fill();
  }
  if (sparks.length) sparks = sparks.filter(s => s.life>0);
  frame = requestAnimationFrame(draw);
}
function motion() {
  cancelAnimationFrame(frame);
  ctx.clearRect(0,0,width,height);
  if (!reduce.matches) frame = requestAnimationFrame(draw);
}
new ResizeObserver(fit).observe(scene);
reduce.addEventListener('change',motion);
fit();
motion();
deliver();
