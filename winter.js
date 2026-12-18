'use strict';

const $ = s => document.querySelector(s);
const scene = $('.scene');
const music = $('.music[aria-controls]');
const post = $('.post');
const sound = $('.sound');
const score = $('.score');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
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
  if (music.classList.contains('attached')) stopPlayer();
  setSound(!wantsMusic);
  if (post.hidden || post.inert) playScore();
});
$('.unseal').addEventListener('click',()=>{
  if (post.inert || post.hidden) return;
  post.inert = true;
  collapsePlayer();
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
const ticket = () => Envelope.ticketFrom(location.hash);
const panel = $('.unlock');
const form = $('.unlock form');
const field = $('#key');
const message = $('.notice');
const hint = $('#hint');
const claim = $('.claim');
const relock = $('.relock');
const toggle = $('.view-key');
let packet;
let generation = 0;
function showCode(visible) {
  field.type = visible ? 'text' : 'password';
  toggle.setAttribute('aria-label',visible ? 'Скрыть код' : 'Показать код');
  toggle.setAttribute('aria-pressed',String(visible));
}
function clearGift() {
  generation++;
  if (claim.protocol === 'blob:') URL.revokeObjectURL(claim.href);
  claim.removeAttribute('href');
  claim.removeAttribute('download');
  claim.hidden = relock.hidden = form.hidden = retry.hidden = true;
  panel.hidden = false;
  field.value = hint.textContent = message.textContent = '';
  field.removeAttribute('aria-invalid');
  $('.unlock-button').disabled = false;
  showCode(false);
  packet = null;
}
async function loadGift() {
  clearGift();
  const task = generation;
  if (!ticket()) {
    message.textContent = 'Чтобы получить сертификат, отсканируй свой QR-код на открытке.';
    return;
  }
  if (!window.isSecureContext || !window.crypto?.subtle) {
    message.textContent = 'Открой ссылку с открытки в браузере телефона.';
    return;
  }
  message.textContent = 'Проверяю праздничную почту…';
  try {
    const response = await fetch('gift.txt',{cache:'no-store',credentials:'omit',redirect:'error'});
    if (!response.ok) throw Error();
    const data = await response.text();
    if (task !== generation) return;
    packet = Envelope.unpack(data);
    message.textContent = '';
    form.hidden = false;
  } catch {
    if (task !== generation) return;
    message.textContent = 'Не удалось загрузить подарок. Проверь подключение к интернету.';
    retry.hidden = false;
  }
}
retry.addEventListener('click',loadGift);
window.addEventListener('hashchange',()=>{if(!reveal.hidden) loadGift()});
toggle.addEventListener('click',()=>showCode(field.type==='password'));
relock.addEventListener('click',loadGift);
field.addEventListener('input',()=>{
  field.removeAttribute('aria-invalid');
  hint.textContent = '';
});
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if (!packet || $('.unlock-button').disabled) return;
  const task = generation;
  $('.unlock-button').disabled = true;
  try {
    const pdf = await Envelope.open(field.value,ticket(),packet);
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
    claim.href = URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));
    claim.removeAttribute('target');
    claim.download = 'Сертификат для Юли.pdf';
    $('.claim span').textContent = 'Скачать сертификат';
    panel.hidden = true;
    claim.hidden = relock.hidden = false;
    claim.focus({preventScroll:true});
  } catch {
    if (task !== generation) return;
    hint.textContent = 'Код не подошёл. Проверь буквы и цифры.';
    field.setAttribute('aria-invalid','true');
    $('.unlock-button').disabled = false;
  }
});
window.addEventListener('pagehide',clearGift);
window.addEventListener('pageshow',e=>{ if (e.persisted && !reveal.hidden) loadGift(); });

function openGift() {
  if (!reveal.hidden || !post.hidden) return;
  visitor.classList.remove('arriving');
  const box = $('.box-hit').getBoundingClientRect();
  burst(box.left + box.width / 2, box.top + box.height * .18);
  collapsePlayer();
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
  if (music.classList.contains('attached')) stopPlayer();
  score.pause();
  score.currentTime = 0;
  $('#salutation').focus({preventScroll:true});
  window.scrollTo(0,0);
}
$('.open').addEventListener('click', openGift);
$('.box-hit').addEventListener('click', openGift);
$('.restart').addEventListener('click', restart);
// Load Apple's player only after a click. A collapsed player can keep playing.
const player = $('#player');
function collapsePlayer() {
  player.hidden = true;
  music.setAttribute('aria-expanded','false');
}
music.addEventListener('click',()=>{
  if (!player.hidden) return collapsePlayer();
  if (!$('.track iframe')) {
    setSound(false);
    const frame = document.createElement('iframe');
    frame.title = 'Wham! — Last Christmas';
    frame.setAttribute('allow','autoplay; encrypted-media');
    frame.referrerPolicy = 'no-referrer';
    frame.src = 'https://embed.music.apple.com/ru/album/last-christmas/1169564136?i=1169565326';
    $('.track').append(frame);
    music.classList.add('attached');
  }
  music.setAttribute('aria-expanded','true');
  player.hidden = false;
});
function stopPlayer() {
  $('.track').replaceChildren();
  music.classList.remove('attached');
  collapsePlayer();
}
$('.stop-music').addEventListener('click',()=>{
  stopPlayer();
  music.focus({preventScroll:true});
});
document.addEventListener('click',e=>{
  if (!player.hidden && !player.contains(e.target) && !music.contains(e.target)) collapsePlayer();
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!player.hidden) collapsePlayer();
  else if (!reveal.hidden) restart();
});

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
