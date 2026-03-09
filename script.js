// ============================================================
// HABBO DISCO ROOM — isometric canvas scene
// ============================================================

const canvas = document.getElementById('room');
const ctx    = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// ── RESPONSIVE SCALE ────────────────────────────────────────
let SCALE = 1;
let TW, TH, WH, WR;
let OX, OY;

const ROOM_W = 10;
const ROOM_D = 8;

// Room natural dimensions at SCALE=1 (TW=64, TH=32):
// Width:  (ROOM_W + ROOM_D) * 32 = 576 px
// Height: (ROOM_W + ROOM_D) * 16 + walls ≈ 480 px
const ROOM_NAT_W = 576;
const ROOM_NAT_H = 480;

function computeSizes() {
  const sw       = window.innerWidth;
  const sh       = window.innerHeight;
  const isMobile = sw < 700;

  if (isMobile) {
    // Mobil: skala efter höjd och låt bredden/bakgrunden gå utanför
    // Siktar på att action-innehållet tar ~60% av skärmhöjden
    const scaleH = (sh * 0.60) / ROOM_NAT_H;
    SCALE = Math.max(0.78, Math.min(1.4, scaleH));
    OY    = sh * 0.22;   // lägre origin → action centreras på skärmen
  } else {
    // Desktop: passa in hela rummet
    const scaleW = (sw * 0.97) / ROOM_NAT_W;
    const scaleH = (sh * 0.93) / ROOM_NAT_H;
    SCALE = Math.max(0.78, Math.min(1.5, scaleW, scaleH));
    OY    = sh * 0.16;
  }

  TW = Math.round(64 * SCALE);
  TH = Math.round(32 * SCALE);
  WH = Math.round(88 * SCALE);
  WR = Math.round(66 * SCALE);
  OX = sw / 2;
}

function toScreen(tx, ty, tz = 0) {
  return {
    x: OX + (tx - ty) * (TW / 2),
    y: OY + (tx + ty) * (TH / 2) - tz * (WH / 3)
  };
}

// ── WHEEL STATE ─────────────────────────────────────────────
const SEGMENTS = ['???','???','???','NOSTALGI','???','???','???','???'];
const NOSTALGI_IDX = 3;
const SEG_N = SEGMENTS.length;
const SLICE = (Math.PI * 2) / SEG_N;

let wheelAngle = 0;
let wheelSpin  = false;
let wheelDone  = false;
let WHEEL_CX   = 0;
let WHEEL_CY   = 0;

// ── ANIMATION COUNTERS ──────────────────────────────────────
let discoBallAngle = 0;
let danceFrame     = 0;
let frameTick      = 0;

// ── KARAKTÄRS-OVERLAY (HTML img, mix-blend-mode: screen) ─────
const annabelEl = document.getElementById('annabel-gif');
const gustavEl  = document.getElementById('gustav-gif');

// Båda GIF:arna är 285 × 469 px (Veo standard)
const CHAR_ASPECT = 285 / 469;
const CHAR_BASE_H = 155; // höjd i px vid SCALE=1

function placeChar(el, isoX, isoY, mirror = false) {
  const h   = Math.round(CHAR_BASE_H * SCALE);
  const w   = Math.round(h * CHAR_ASPECT);
  const pad = 4;
  // Clamma x så karaktären alltid syns inom viewport
  const rawLeft = isoX - w / 2;
  const left    = Math.max(pad, Math.min(window.innerWidth - w - pad, rawLeft));
  // Clamma y så toppen inte går ovanför skärmen
  const top     = Math.max(pad, isoY - h);
  el.style.width     = w + 'px';
  el.style.height    = h + 'px';
  el.style.left      = left + 'px';
  el.style.top       = top  + 'px';
  el.style.transform = mirror ? 'scaleX(-1)' : '';
}

function updateCharacters() {
  const annPos = toScreen(2.2,          ROOM_D - 1.2, 0);
  const gusPos = toScreen(ROOM_W - 2.8, ROOM_D - 1.2, 0);
  placeChar(annabelEl, annPos.x, annPos.y);
  // Offset skalas med SCALE så det funkar på alla skärmstorlekar
  placeChar(gustavEl, gusPos.x + 200 * SCALE, gusPos.y - 100 * SCALE, true);
}

// ── ISO HELPERS ─────────────────────────────────────────────
function isoTop(tx, ty, tz, fill, stroke) {
  const p = [toScreen(tx,ty,tz), toScreen(tx+1,ty,tz),
             toScreen(tx+1,ty+1,tz), toScreen(tx,ty+1,tz)];
  ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  p.forEach(v => ctx.lineTo(v.x, v.y));
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 0.5; ctx.stroke(); }
}

function isoLeft(tx, ty, tz, h, fill) {
  const tl = toScreen(tx, ty+1, tz);
  const tr = toScreen(tx, ty,   tz);
  const br = toScreen(tx, ty,   tz - h);
  const bl = toScreen(tx, ty+1, tz - h);
  ctx.beginPath();
  [tl,tr,br,bl].forEach((v, i) => i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

function isoRight(tx, ty, tz, h, fill) {
  const tl = toScreen(tx,   ty, tz);
  const tr = toScreen(tx+1, ty, tz);
  const br = toScreen(tx+1, ty, tz - h);
  const bl = toScreen(tx,   ty, tz - h);
  ctx.beginPath();
  [tl,tr,br,bl].forEach((v, i) => i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

// ── NAMETAG ─────────────────────────────────────────────────
function drawNametag(x, y, name, col) {
  const fs = Math.max(6, Math.round(7 * SCALE));
  ctx.font = `${fs}px "Press Start 2P", monospace`;
  ctx.textAlign = 'center';
  const w = ctx.measureText(name).width + 10;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(x - w/2, y, w, fs + 6);
  ctx.strokeStyle = col; ctx.lineWidth = 1;
  ctx.strokeRect(x - w/2, y, w, fs + 6);
  ctx.fillStyle = col;
  ctx.fillText(name, x, y + fs + 2);
}

// ── SPEECH BUBBLE ────────────────────────────────────────────
function positionBubble() {
  const bubble = document.getElementById('bubble');
  const annPos = toScreen(2.2, ROOM_D - 1.2, 0);
  const h      = Math.round(CHAR_BASE_H * SCALE);
  const w      = Math.round(h * CHAR_ASPECT);
  const bubbleLeft = Math.max(4, Math.min(window.innerWidth - 160, annPos.x - w / 2 - 6));
  const bubbleTop  = Math.max(4, annPos.y - h - 52);
  bubble.style.left = bubbleLeft + 'px';
  bubble.style.top  = bubbleTop  + 'px';
  bubble.style.fontSize = Math.max(7, Math.round(9 * SCALE)) + 'px';
}

// ============================================================
//  SCENE
// ============================================================
function drawScene() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height * 0.55);
  sky.addColorStop(0, '#020c14'); sky.addColorStop(1, '#071828');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // ── WALLS ────────────────────────────────────────────────
  for (let x = 0; x < ROOM_W; x++) {
    isoRight(x, 0, 0, 4, (x%2===0) ? '#0d2030' : '#0a1a28');
    const a = toScreen(x,0,0), b = toScreen(x+1,0,0);
    ctx.strokeStyle='#1a3a50'; ctx.lineWidth=0.5;
    ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
  }
  for (let y = 0; y < ROOM_D; y++) {
    isoLeft(0, y, 0, 4, (y%2===0) ? '#0b1c2a' : '#091620');
    const a = toScreen(0,y,0), b = toScreen(0,y+1,0);
    ctx.strokeStyle='#163040'; ctx.lineWidth=0.5;
    ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
  }

  // ── FLOOR ────────────────────────────────────────────────
  const floorCols = ['#0e2535','#112a3f','#0a1f30','#0d2438'];
  const spotCols  = [
    'rgba(0,200,255,0.14)','rgba(200,0,200,0.12)',
    'rgba(255,100,0,0.10)','rgba(0,255,100,0.10)'
  ];
  for (let ty = ROOM_D-1; ty >= 0; ty--) {
    for (let tx = 0; tx < ROOM_W; tx++) {
      const dance = (tx>=2 && tx<ROOM_W-2 && ty>=1);
      isoTop(tx, ty, 0, dance ? floorCols[(tx+ty)%4] : '#071420', '#0a1e2c');
      if (dance && (tx+ty)%5===0) {
        const c = toScreen(tx+0.5, ty+0.5, 0);
        const g = ctx.createRadialGradient(c.x,c.y,0,c.x,c.y,TW*0.5);
        g.addColorStop(0, spotCols[(tx*3+ty) % spotCols.length]);
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(c.x,c.y,TW*0.5,TH*0.5,0,0,Math.PI*2);
        ctx.fill();
      }
    }
  }

  // ── OBJECTS ──────────────────────────────────────────────
  drawDJBooth();
  drawSpeaker(1, 0);
  drawSpeaker(ROOM_W-2, 0);
  drawDiscoBall();

  // ── WHEEL ────────────────────────────────────────────────
  const wp      = toScreen(ROOM_W/2, ROOM_D*0.55, 0);
  const margin  = WR + 24;
  WHEEL_CX = Math.max(margin, Math.min(window.innerWidth  - margin, wp.x));
  WHEEL_CY = Math.max(margin, Math.min(window.innerHeight - margin, wp.y - Math.round(60 * SCALE)));
  drawWheel();

  // ── CHARACTERS ───────────────────────────────────────────
  const annPos = toScreen(2.2,          ROOM_D - 1.2, 0);
  const gusPos = toScreen(ROOM_W - 2.8, ROOM_D - 1.2, 0);

  updateCharacters();

  positionBubble();

  discoBallAngle += 0.012;
}

// ── DJ BOOTH ────────────────────────────────────────────────
function drawDJBooth() {
  const bx=4, by=0;
  isoTop(bx, by, 0, '#0a1f30', '#1a3a50');
  isoTop(bx+1, by, 0, '#0a1f30', '#1a3a50');
  isoRight(bx, by, 0, 1, '#163040');
  isoRight(bx+1, by, 0, 1, '#163040');
  const tl = toScreen(bx, by+1, 1);
  const tr = toScreen(bx+2, by+1, 1);
  ctx.fillStyle='#071420'; ctx.strokeStyle='#1a4a6e'; ctx.lineWidth=1;
  ctx.fillRect(tl.x, tl.y-18*SCALE, (tr.x-tl.x), 18*SCALE);
  ctx.strokeRect(tl.x, tl.y-18*SCALE, (tr.x-tl.x), 18*SCALE);
  for (let i=0;i<6;i++){
    const hue=(discoBallAngle*60+i*60)%360;
    ctx.fillStyle=`hsl(${hue},100%,60%)`;
    const lw=(tr.x-tl.x-12)/6;
    ctx.fillRect(tl.x+6+i*lw, tl.y-7*SCALE, lw-1, 4*SCALE);
  }
}

// ── SPEAKER ─────────────────────────────────────────────────
function drawSpeaker(tx, ty) {
  isoTop(tx, ty, 0, '#071420', '#1a3a50');
  isoRight(tx, ty, 0, 2, '#0a1f30');
  isoLeft(tx, ty, 0, 2, '#071420');
  const p=toScreen(tx+0.5, ty, 1.5);
  const sw=20*SCALE, sh=28*SCALE;
  ctx.fillStyle='#040e18'; ctx.fillRect(p.x-sw/2, p.y-sh, sw, sh);
  ctx.strokeStyle='#1a3a50'; ctx.lineWidth=1;
  ctx.strokeRect(p.x-sw/2, p.y-sh, sw, sh);
  ctx.beginPath(); ctx.arc(p.x, p.y-sh*0.5, 7*SCALE, 0, Math.PI*2);
  ctx.fillStyle='#1a2a3a'; ctx.fill();
  ctx.strokeStyle='#2a4a6a'; ctx.lineWidth=1; ctx.stroke();
  const hue=(discoBallAngle*80+tx*120)%360;
  const on=Math.floor(discoBallAngle*8+tx)%3!==0;
  ctx.beginPath(); ctx.arc(p.x, p.y-4*SCALE, 2.5*SCALE, 0, Math.PI*2);
  ctx.fillStyle=on?`hsl(${hue},100%,60%)`:'#1a2a3a'; ctx.fill();
}

// ── DISCO BALL ───────────────────────────────────────────────
function drawDiscoBall() {
  const cx=OX, cy=OY+(ROOM_W*TH/2)*0.22;
  ctx.strokeStyle='#334455'; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(cx,0); ctx.lineTo(cx,cy-18*SCALE); ctx.stroke();
  const r=18*SCALE;
  const g=ctx.createRadialGradient(cx-r*.2,cy-r*.2,r*.1,cx,cy,r);
  g.addColorStop(0,'#fff'); g.addColorStop(0.3,'#aaccdd'); g.addColorStop(1,'#1a2030');
  ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2);
  ctx.fillStyle=g; ctx.fill();
  for(let i=0;i<20;i++){
    const a=discoBallAngle+(i/20)*Math.PI*2;
    const bx=cx+Math.cos(a)*r*.7, by=cy+Math.sin(a)*r*.4;
    const hue=(i*18+discoBallAngle*100)%360;
    ctx.fillStyle=`hsl(${hue},100%,75%)`;
    ctx.fillRect(bx-1.5,by-1.5,3,3);
  }
  for(let i=0;i<6;i++){
    const a=discoBallAngle*.5+(i/6)*Math.PI*2;
    const hue=(i*60+discoBallAngle*40)%360;
    const len=(140+Math.sin(discoBallAngle*2+i)*50)*SCALE;
    const gr=ctx.createLinearGradient(cx,cy,cx+Math.cos(a)*len,cy+Math.sin(a)*len);
    gr.addColorStop(0,`hsla(${hue},100%,60%,0.22)`);
    gr.addColorStop(1,`hsla(${hue},100%,60%,0)`);
    ctx.beginPath(); ctx.moveTo(cx,cy);
    ctx.lineTo(cx+Math.cos(a)*len,cy+Math.sin(a)*len);
    ctx.strokeStyle=gr; ctx.lineWidth=5*SCALE; ctx.stroke();
  }
}

// ── WHEEL ────────────────────────────────────────────────────
const WHEEL_COLS=['#0d2a40','#1a3a55','#0a1f30','#d4a200',
                  '#0d2a40','#1a3a55','#0a1f30','#1a3a55'];

function drawWheel() {
  const cx=WHEEL_CX, cy=WHEEL_CY, R=WR;

  // Platform shadow
  ctx.beginPath();
  ctx.ellipse(cx, cy+R+10*SCALE, R*1.1, 12*SCALE, 0, 0, Math.PI*2);
  ctx.fillStyle='rgba(0,0,0,0.38)'; ctx.fill();

  // Base
  ctx.beginPath();
  ctx.ellipse(cx, cy+R+3*SCALE, R, 10*SCALE, 0, 0, Math.PI*2);
  ctx.fillStyle='#0d2030'; ctx.fill();
  ctx.strokeStyle='#f5c800'; ctx.lineWidth=1.5; ctx.stroke();

  // Pole
  ctx.strokeStyle='#f5c800'; ctx.lineWidth=3*SCALE;
  ctx.beginPath(); ctx.moveTo(cx,cy+R); ctx.lineTo(cx,cy-R+4); ctx.stroke();

  // Segments
  for(let i=0;i<SEG_N;i++){
    const s=wheelAngle+i*SLICE-Math.PI/2, e=s+SLICE;
    ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,R,s,e); ctx.closePath();
    ctx.fillStyle=WHEEL_COLS[i]; ctx.fill();
    ctx.strokeStyle=SEGMENTS[i]==='NOSTALGI'?'#f5c800':'#1a3a55';
    ctx.lineWidth=SEGMENTS[i]==='NOSTALGI'?1.5:0.5; ctx.stroke();

    ctx.save();
    ctx.translate(cx,cy); ctx.rotate(s+SLICE/2);
    ctx.textAlign='right';
    const fs=Math.max(5, Math.round(7*SCALE));
    ctx.font=`bold ${fs}px "Press Start 2P",monospace`;
    ctx.fillStyle=SEGMENTS[i]==='NOSTALGI'?'#f5c800':'#2a5a7a';
    ctx.shadowColor=SEGMENTS[i]==='NOSTALGI'?'rgba(245,200,0,.8)':'transparent';
    ctx.shadowBlur=SEGMENTS[i]==='NOSTALGI'?6:0;
    ctx.fillText(SEGMENTS[i]==='NOSTALGI'?'✦':'?', R-8*SCALE, fs*.4);
    ctx.restore();
    ctx.shadowBlur=0;
  }

  // Outer ring + glow
  ctx.beginPath(); ctx.arc(cx,cy,R,0,Math.PI*2);
  ctx.strokeStyle='#f5c800'; ctx.lineWidth=2.5;
  ctx.shadowColor='rgba(245,200,0,.5)'; ctx.shadowBlur=8;
  ctx.stroke(); ctx.shadowBlur=0;

  // Blink lights
  for(let i=0;i<16;i++){
    const a=(i/16)*Math.PI*2+discoBallAngle;
    const lx=cx+Math.cos(a)*(R+5*SCALE), ly=cy+Math.sin(a)*(R+5*SCALE);
    const on=Math.floor(discoBallAngle*8+i)%3!==0;
    const hue=(i*22+discoBallAngle*50)%360;
    ctx.beginPath(); ctx.arc(lx,ly,2.5*SCALE,0,Math.PI*2);
    ctx.fillStyle=on?`hsl(${hue},100%,65%)`:'#1a2a3a'; ctx.fill();
  }

  // Hub
  ctx.beginPath(); ctx.arc(cx,cy,12*SCALE,0,Math.PI*2);
  ctx.fillStyle='#0d2030'; ctx.fill();
  ctx.strokeStyle='#f5c800'; ctx.lineWidth=1.5; ctx.stroke();

  // Arrow
  const aw=7*SCALE, ah=14*SCALE;
  ctx.fillStyle='#fff';
  ctx.beginPath();
  ctx.moveTo(cx,cy-R-1); ctx.lineTo(cx-aw,cy-R-ah); ctx.lineTo(cx+aw,cy-R-ah);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle='#f5c800'; ctx.lineWidth=1; ctx.stroke();

  // Label
  if(!wheelDone){
    const lfs=Math.max(6, Math.round(8*SCALE));
    ctx.font=`${lfs}px "Press Start 2P",monospace`;
    ctx.textAlign='center'; ctx.fillStyle='#f5c800';
    ctx.shadowColor='rgba(245,200,0,.5)'; ctx.shadowBlur=6;
    ctx.fillText('[ CLICK TO SPIN ]', cx, cy+R+26*SCALE);
    ctx.shadowBlur=0;
  }
}

// ============================================================
//  SPIN LOGIC
// ============================================================
function spinWheel(){
  if(wheelSpin||wheelDone) return;
  wheelSpin=true;

  const spins=6+Math.random()*2;
  const mid=NOSTALGI_IDX*SLICE+SLICE/2;
  const jitter=(Math.random()-.5)*SLICE*.25;
  const target=-Math.PI/2-mid+jitter;
  const full=wheelAngle+spins*Math.PI*2;
  const rawMod=((full%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
  const targMod=((target%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
  const final=full+(targMod-rawMod);
  const dur=4500+Math.random()*1000;
  const t0=performance.now();
  const a0=wheelAngle;
  const ease=t=>1-Math.pow(1-t,4);

  (function step(now){
    const t=Math.min((now-t0)/dur,1);
    wheelAngle=a0+(final-a0)*ease(t);
    if(t<1){ requestAnimationFrame(step); }
    else {
      wheelAngle=final; wheelSpin=false; wheelDone=true;
      setTimeout(()=>{ konfetti(); showModal(); },500);
    }
  })(performance.now());
}

// ── HIT TEST ────────────────────────────────────────────────
function isOnWheel(mx,my){
  const dx=mx-WHEEL_CX, dy=my-WHEEL_CY;
  return Math.sqrt(dx*dx+dy*dy)<WR+20*SCALE;
}

canvas.addEventListener('click', e=>{
  const r=canvas.getBoundingClientRect();
  if(isOnWheel(e.clientX-r.left, e.clientY-r.top)) spinWheel();
});
canvas.addEventListener('touchend', e=>{
  e.preventDefault();
  const r=canvas.getBoundingClientRect();
  const t=e.changedTouches[0];
  if(isOnWheel(t.clientX-r.left, t.clientY-r.top)) spinWheel();
}, {passive:false});

canvas.addEventListener('mousemove', e=>{
  const r=canvas.getBoundingClientRect();
  canvas.style.cursor=(!wheelDone&&isOnWheel(e.clientX-r.left,e.clientY-r.top))
    ?'pointer':'default';
});

// ============================================================
//  MODAL
// ============================================================
function showModal(){
  const ov=document.getElementById('overlay');
  const mo=document.getElementById('modal');
  ov.classList.remove('hidden');
  mo.classList.remove('hidden');
  requestAnimationFrame(()=>requestAnimationFrame(()=>mo.classList.add('show')));
}
function closeModal(){
  const mo=document.getElementById('modal');
  mo.classList.remove('show');
  setTimeout(()=>{
    document.getElementById('overlay').classList.add('hidden');
    mo.classList.add('hidden');
  },350);
}
function konfetti(){
  const ch=['⭐','✨','🌟','💫','🎉','💛','🎊'];
  for(let i=0;i<70;i++){
    setTimeout(()=>{
      const el=document.createElement('div');
      el.className='konfetti';
      el.textContent=ch[i%ch.length];
      el.style.cssText=`left:${Math.random()*100}vw;top:-40px;
        font-size:${14+Math.random()*14}px;
        animation-duration:${1.5+Math.random()*2}s`;
      document.body.appendChild(el);
      setTimeout(()=>el.remove(),4000);
    },i*40);
  }
}

// ============================================================
//  MAIN LOOP + RESIZE
// ============================================================
function resize(){
  canvas.width =window.innerWidth;
  canvas.height=window.innerHeight;
  computeSizes();
  ctx.imageSmoothingEnabled=false;
}

window.addEventListener('resize', resize);

function loop(){
  drawScene();
  requestAnimationFrame(loop);
}

resize();
loop();
