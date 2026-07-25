/* ============================================================================
   ✦ EDIT EVERYTHING IN THIS BLOCK — it's the only part you need to touch ✦
   ==========================================================================*/
const CONFIG = {
  // — Her name (shows huge & faint behind the cake) —
  herName:   "Bibiiii",

  // — Number of candles on the cake (1–7) —
  numCandles: 5,

  // ───────────────────────────────────────────────────────────────────────
  //  ACT 3 · SCRAPBOOK
  // ───────────────────────────────────────────────────────────────────────

  // The romantic quote shown at the top of the photo page.
  // (Replace with the exact line from your image if you like.)
  scrapbookQuote: "",

  // Your photos. For each one:
  //   img    : a photo URL  (leave null to show a soft placeholder)
  //   date   : the tiny ribbon shown on the photo (keep it short)
  //   secret : the message written on the BACK — tap a photo to flip it
  memories: [
    { img:null, date:"", secret:"Youre the greatest love of mine." },
    { img:null, date:"", secret:"Ill always love you." },
    { img:null, date:"", secret:"I got hopelessly lost in your beauty hehe." },
    { img:null, date:"", secret:"My favorite song is just About you only." },
    { img:null, date:"", secret:"Its always been you hehe." },
    { img:null, date:"", secret:"Wherever you are is the only place I want to be." },
  ],

  // Decorative stickers. Just paste image URLs (Pinterest, etc.).
  // They scatter themselves randomly across the page. Leave [] for none.
  stickers: [
    // "https://example.com/heart-sticker.png",
    // "https://example.com/flower-sticker.png",
  ],

  // ───────────────────────────────────────────────────────────────────────
  //  ACT 4 · LETTER
  // ───────────────────────────────────────────────────────────────────────
  petName:   "My darling,",         // greeting line at the top of the letter
  // Each string below is one paragraph of the letter:
  letter: [
    "Happy Birthday sweetheart. Today is the day my love turns 21. And im so so happy to witness that. Well unfortunately i couldn't make it out to others 20th birthday but i will promise to be at upcoming every birthday hahaha. And today's the special day. I hope today brings you everything you've been wishing for. You deserve the absolute best, and I'm so grateful I get to call you mine. You are the sweetest soul I've ever known. And youre also the gorgeous and pretty person who is just so amazing hehe. Youre so full of light and i really love that about you. I hope you be able to achieve every dream of yours and live the life you always wished for and being loved by people around you.  To me you're every love i have and ever will have. And again Happy Birthday Bibikaaa...( My darling)",
  ],
  signature: "Always yours,",       // sign-off line
  yourName:  "— Your boyfie",                // your name under the sign-off
};
/* ============================ end of edit block ===========================*/


const $ = s => document.querySelector(s);
const reduced = window.matchMedia('(prefers-reduced-motion:reduce)').matches;

function tween(obj,to,dur,onUpdate,onDone){
  const from={},start=performance.now(),ease=t=>1-Math.pow(1-t,3);
  for(const k in to) from[k]=obj[k]||0;
  (function step(now){let t=Math.min(1,(now-start)/(dur*1000)),e=ease(t);
    for(const k in to) obj[k]=from[k]+(to[k]-from[k])*e;onUpdate&&onUpdate();
    if(t<1)requestAnimationFrame(step);else onDone&&onDone();})(start);
}

// Set configuration values
$('#name-bg').textContent = CONFIG.herName;
$('#scrapbook-quote').textContent = CONFIG.scrapbookQuote;
$('#letter-to').textContent = CONFIG.petName;
$('#letter-sign').textContent = CONFIG.signature;
$('#letter-date').textContent = CONFIG.yourName + ' · ' + new Date().toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'});
$('#letter-body').innerHTML = CONFIG.letter.map(p=>'<p>'+p+'</p>').join('');

// Ambient particles background (soft drifting motes)
(function(){
  const c=$('#ambient'),x=c.getContext('2d');let w,h,parts=[];
  function size(){w=c.width=innerWidth;h=c.height=innerHeight}size();addEventListener('resize',size);
  const pal=['rgba(246,215,219,.55)','rgba(230,199,156,.5)','rgba(210,107,131,.4)','rgba(255,255,255,.5)'];
  for(let i=0;i<46;i++)parts.push({x:Math.random()*w,y:Math.random()*h,r:Math.random()*2.4+.6,sp:Math.random()*.4+.1,dr:Math.random()*.5-.25,c:pal[i%4],ph:Math.random()*6.28});
  (function loop(){x.clearRect(0,0,w,h);parts.forEach(p=>{p.y-=p.sp;p.x+=Math.sin(p.ph+=.01)*.3+p.dr*.3;if(p.y<-10){p.y=h+10;p.x=Math.random()*w}x.beginPath();x.arc(p.x,p.y,p.r,0,7);x.fillStyle=p.c;x.shadowBlur=8;x.shadowColor=p.c;x.fill();});x.shadowBlur=0;requestAnimationFrame(loop);})();
})();

function go(id){document.querySelectorAll('.scene').forEach(s=>s.classList.remove('active'));const el=$('#'+id);el.classList.add('active');el.scrollTop=0;return el;}

window.addEventListener('load',()=>{
  if(reduced){document.querySelectorAll('.pre').forEach(e=>e.classList.remove('pre'));return;}
  setTimeout(()=>$('#p-kicker').classList.remove('pre'),300);
  setTimeout(()=>$('#p-title').classList.remove('pre'),700);
  setTimeout(()=>$('#begin-btn').classList.remove('pre'),1300);
});
// failsafe: if 'load' never fires, reveal everything anyway
setTimeout(()=>document.querySelectorAll('.pre').forEach(e=>e.classList.remove('pre')),2500);

$('#begin-btn').addEventListener('click',()=>{
  $('#curtain-l').classList.add('open');$('#curtain-r').classList.add('open');
  go('act2');startCake();
  setTimeout(()=>{$('#name-bg').classList.add('show');$('#greet').classList.add('show');$('#greet-sub').classList.add('show');},1100);
});

/* ===========================================================================
   ACT 2 · CAKE (animated pixel-art GIF, transparent background)
   ==========================================================================*/
let cake={blown:false,flames:[],t:0,running:false};
function startCake(){
  cake.running=true;
  const g=$('#cake-gif');
  // gentle entrance once the scene is in view
  setTimeout(()=>{ if(g) g.classList.add('show'); },1100);
}
function startCakeCanvas_UNUSED(){
  return; // legacy hand-drawn cake — replaced by the GIF above; kept for reference only
  const c=$('#cake-canvas'),x=c.getContext('2d');
  function size(){c.width=innerWidth*devicePixelRatio;c.height=innerHeight*devicePixelRatio;c.style.width=innerWidth+'px';c.style.height=innerHeight+'px';x.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);}
  size();addEventListener('resize',size);
  const n=Math.max(1,Math.min(7,CONFIG.numCandles));
  cake.flames=Array.from({length:n},()=>({seed:Math.random()*9,lit:true}));
  cake.running=true;c.style.pointerEvents='auto';c.addEventListener('click',blowCandles);

  function ellipse(cx,cy,rx,ry,fill){x.beginPath();x.ellipse(cx,cy,rx,ry,0,0,7);x.fillStyle=fill;x.fill();}
  function shade(hex,amt){const v=parseInt(hex.slice(1),16);let r=(v>>16)+amt,g=((v>>8)&255)+amt,b=(v&255)+amt;r=Math.max(0,Math.min(255,r));g=Math.max(0,Math.min(255,g));b=Math.max(0,Math.min(255,b));return'rgb('+r+','+g+','+b+')';}

  // deterministic pseudo-random for stable sprinkle placement
  function rnd(s){return (Math.sin(s*127.1+311.7)*43758.5453)%1*0.5+0.5;}

  (function loop(){
    if(!cake.running)return;cake.t+=.016;const t=cake.t;
    x.clearRect(0,0,innerWidth,innerHeight);
    const W=innerWidth,H=innerHeight,cx=W/2,baseY=H*0.70+Math.sin(t*.6)*2.5,sc=Math.min(W,H)/620;

    // — decorative helpers —
    // a piped frosting rosette (swirled dome of cream)
    function rosette(px,py,rad,base){
      const rg=x.createRadialGradient(px-rad*.3,py-rad*.4,rad*.15,px,py,rad);
      rg.addColorStop(0,shade(base,28));rg.addColorStop(1,shade(base,-18));
      ellipse(px,py,rad,rad*.86,rg);
      // swirl ridges
      x.save();x.globalAlpha=.4;x.strokeStyle=shade(base,-34);x.lineWidth=rad*.14;
      x.beginPath();x.arc(px,py,rad*.6,.4,4.4);x.stroke();
      x.beginPath();x.arc(px,py,rad*.34,1.2,5.0);x.stroke();x.restore();
      x.save();x.globalAlpha=.75;ellipse(px-rad*.3,py-rad*.36,rad*.3,rad*.22,'rgba(255,255,255,.9)');x.restore();
    }

    // ===================== WOODEN CAKE STAND =====================
    const standTopY=baseY+40*sc;
    // ground shadow
    x.save();x.globalAlpha=.30;ellipse(cx,standTopY+118*sc,150*sc,24*sc,'rgba(20,8,16,1)');x.restore();
    // pedestal stem
    const stemG=x.createLinearGradient(cx-26*sc,0,cx+26*sc,0);
    stemG.addColorStop(0,'#6e4a2e');stemG.addColorStop(.4,'#9c6e44');stemG.addColorStop(.6,'#b07f50');stemG.addColorStop(1,'#5e3d25');
    x.fillStyle=stemG;
    x.beginPath();
    x.moveTo(cx-20*sc,standTopY+18*sc);
    x.bezierCurveTo(cx-30*sc,standTopY+60*sc,cx-46*sc,standTopY+92*sc,cx-58*sc,standTopY+104*sc);
    x.lineTo(cx+58*sc,standTopY+104*sc);
    x.bezierCurveTo(cx+46*sc,standTopY+92*sc,cx+30*sc,standTopY+60*sc,cx+20*sc,standTopY+18*sc);
    x.closePath();x.fill();
    // base foot
    const footG=x.createLinearGradient(cx-62*sc,0,cx+62*sc,0);
    footG.addColorStop(0,'#5e3d25');footG.addColorStop(.5,'#aa7a4c');footG.addColorStop(1,'#5e3d25');
    ellipse(cx,standTopY+108*sc,62*sc,12*sc,footG);
    // stand top plate (wood, edge-on)
    const topPlateG=x.createLinearGradient(cx-120*sc,0,cx+120*sc,0);
    topPlateG.addColorStop(0,'#7a5230');topPlateG.addColorStop(.5,'#b8895a');topPlateG.addColorStop(1,'#6e4a2c');
    ellipse(cx,standTopY+8*sc,120*sc,20*sc,topPlateG);
    ellipse(cx,standTopY+2*sc,120*sc,20*sc,'#caa074');
    x.save();x.globalAlpha=.5;ellipse(cx,standTopY,120*sc,20*sc,'#e0bb8e');x.restore();

    // ===================== DECORATED PLATE =====================
    const plateY=standTopY-6*sc;
    ellipse(cx,plateY+5*sc,118*sc,26*sc,'rgba(150,120,110,.30)');
    const pg=x.createLinearGradient(cx-116*sc,0,cx+116*sc,0);
    pg.addColorStop(0,'rgba(228,222,238,.98)');pg.addColorStop(.5,'rgba(252,250,255,1)');pg.addColorStop(1,'rgba(220,214,232,.98)');
    ellipse(cx,plateY,116*sc,24*sc,pg);
    // blue lace pattern ring
    x.save();x.globalAlpha=.55;x.strokeStyle='#7fa6d6';x.lineWidth=1.2*sc;
    for(let i=0;i<40;i++){const a=i/40*Math.PI*2;if(Math.sin(a)<-0.25)continue;
      const px=cx+Math.cos(a)*104*sc,py=plateY+Math.sin(a)*21*sc;
      x.beginPath();x.arc(px,py,2.6*sc,0,7);x.stroke();}
    x.restore();
    ellipse(cx,plateY-2*sc,88*sc,18*sc,'rgba(255,255,255,.96)');

    // ===================== THE CAKE (single banded body) =====================
    const rx=86*sc, ryTop=22*sc;          // cake radius + top ellipse
    const cakeTopY=plateY-150*sc;          // top surface of cake
    const cakeBotY=plateY-6*sc;            // where cake meets plate
    const bodyH=cakeBotY-cakeTopY;

    // pastel rainbow bands, bottom -> top (matches reference)
    const bands=[
      {col:'#19b3b0', sh:18},  // teal bottom
      {col:'#7ed0e6', sh:16},  // light blue
      {col:'#fff3c4', sh:14},  // pale yellow
      {col:'#f6b8cf', sh:14},  // pink
      {col:'#ffffff', sh:10}   // white top band
    ];
    const nb=bands.length, bandH=bodyH/nb;

    // clip to the cake body silhouette so bands fill it cleanly
    x.save();
    x.beginPath();
    x.moveTo(cx-rx,cakeBotY);
    x.lineTo(cx-rx,cakeTopY);
    x.ellipse(cx,cakeTopY,rx,ryTop,0,Math.PI,0,true);
    x.lineTo(cx+rx,cakeBotY);
    x.ellipse(cx,cakeBotY,rx,ryTop,0,0,Math.PI);
    x.closePath();
    x.clip();
    for(let b=0;b<nb;b++){
      const yTop=cakeBotY-(b+1)*bandH, yBot=cakeBotY-b*bandH;
      const bg=x.createLinearGradient(cx-rx,0,cx+rx,0);
      bg.addColorStop(0,shade(bands[b].col,-bands[b].sh-14));
      bg.addColorStop(.28,shade(bands[b].col,bands[b].sh));
      bg.addColorStop(.5,shade(bands[b].col,bands[b].sh+6));
      bg.addColorStop(.72,shade(bands[b].col,4));
      bg.addColorStop(1,shade(bands[b].col,-bands[b].sh-18));
      x.fillStyle=bg;
      x.fillRect(cx-rx-2,yTop-bandH*.5,rx*2+4,bandH+bandH*0.6);
      // soft seam between bands
      x.save();x.globalAlpha=.18;x.fillStyle='rgba(255,255,255,.9)';
      x.fillRect(cx-rx-2,yTop-1.5*sc,rx*2+4,2.6*sc);x.restore();
    }
    // overall vertical soft shading on body
    const vg=x.createLinearGradient(0,cakeTopY,0,cakeBotY);
    vg.addColorStop(0,'rgba(255,255,255,.10)');vg.addColorStop(.6,'rgba(255,255,255,0)');vg.addColorStop(1,'rgba(60,30,40,.16)');
    x.fillStyle=vg;x.fillRect(cx-rx,cakeTopY,rx*2,bodyH);

    // sprinkles / dots scattered across the bands
    const dotCols=['#ff5f8a','#ffd23f','#5fc8ff','#6fe07a','#ffffff','#ff9d3c','#c77dff'];
    for(let i=0;i<120;i++){
      const px=cx-rx+rnd(i*3.1)*rx*2;
      const py=cakeTopY+ryTop+rnd(i*5.7)*(bodyH-ryTop);
      // fade dots toward the curved edges so they sit on the surface
      const edge=Math.abs((px-cx)/rx);
      if(edge>0.92) continue;
      x.save();x.globalAlpha=.92;
      x.fillStyle=dotCols[i%dotCols.length];
      x.beginPath();x.arc(px,py,2.0*sc,0,7);x.fill();x.restore();
    }
    x.restore(); // end clip

    // top frosting surface (white) with glossy highlight
    const tg=x.createRadialGradient(cx-rx*.3,cakeTopY-ryTop*.5,ryTop*.2,cx,cakeTopY,rx);
    tg.addColorStop(0,'#ffffff');tg.addColorStop(1,'#f0e7ea');
    ellipse(cx,cakeTopY,rx,ryTop,tg);
    x.save();x.globalAlpha=.55;ellipse(cx-rx*.32,cakeTopY-ryTop*.22,rx*.4,ryTop*.36,'rgba(255,255,255,.9)');x.restore();
    // sprinkles on the top surface
    for(let i=0;i<26;i++){
      const a=rnd(i*9.2)*Math.PI*2, rr=rnd(i*4.4)*rx*.78;
      const sxp=cx+Math.cos(a)*rr, syp=cakeTopY+Math.sin(a)*rr*(ryTop/rx);
      x.save();x.globalAlpha=.9;x.fillStyle=dotCols[i%dotCols.length];
      x.beginPath();x.arc(sxp,syp,2.0*sc,0,7);x.fill();x.restore();
    }

    // ===================== WHITE DRIP FROSTING over the top edge =====================
    x.fillStyle='#fffdfb';
    // the frosting collar sitting just below the top rim
    x.beginPath();
    x.ellipse(cx,cakeTopY+8*sc,rx*1.0,ryTop*.96,0,.06,Math.PI-.06);
    x.lineTo(cx-rx,cakeTopY+8*sc);x.closePath();x.fill();
    const drips=14;
    for(let i=0;i<=drips;i++){
      const fr=i/drips;
      const dx=cx-rx*.985 + rx*1.97*fr;
      // shorter drips near the curved sides, longer in the middle
      const edgeFall=1-Math.pow(Math.abs(fr-0.5)*2,2)*0.55;
      const depth=(14+rnd(i*2.7)*40)*sc*edgeFall;
      const w=6.5*sc;
      const surfY=cakeTopY+Math.cos((fr-0.5)*Math.PI)*ryTop*0.0 + ryTop*Math.sin(Math.PI*fr)*0.0;
      const yTop=cakeTopY+8*sc + Math.abs(fr-0.5)*ryTop*1.6; // hug the rim curve
      x.beginPath();
      x.moveTo(dx-w,yTop-2*sc);
      x.quadraticCurveTo(dx-w,yTop+depth, dx,yTop+depth+w*0.9);
      x.quadraticCurveTo(dx+w,yTop+depth, dx+w,yTop-2*sc);
      x.fill();
    }
    // soft shadow under the frosting collar
    x.save();x.globalAlpha=.12;x.fillStyle='rgba(70,40,50,1)';
    x.beginPath();x.ellipse(cx,cakeTopY+30*sc,rx*.96,ryTop*.7,0,.1,Math.PI-.1);
    x.lineTo(cx-rx*.96,cakeTopY+30*sc);x.closePath();x.fill();x.restore();

    // ===================== FROSTING ROSETTES on top (pink + blue swirls) =====================
    const swirlCols=['#f48fb6','#6fc6e8','#f48fb6','#6fc6e8','#f9a9c6','#7fd0ea'];
    const nr=6;
    for(let i=0;i<nr;i++){
      const a=(i/nr)*Math.PI*2 - Math.PI/2;
      const px=cx+Math.cos(a)*rx*.62, py=cakeTopY+Math.sin(a)*ryTop*.6 - 2*sc;
      rosette(px,py,13*sc,swirlCols[i%swirlCols.length]);
    }

    // candles sit on the top, inside the rosette ring
    const topY=cakeTopY,nn=cake.flames.length;
    // warm glow cast by the lit candles onto the cake & scene
    const anyLit=cake.flames.some(f=>f.lit);
    if(anyLit){const flick=.82+Math.sin(t*7)*.05+Math.sin(t*17)*.03;
      x.save();x.globalCompositeOperation='lighter';x.globalAlpha=.5*flick;
      const bloom=x.createRadialGradient(cx,topY-30*sc,4,cx,topY-30*sc,230*sc);
      bloom.addColorStop(0,'rgba(255,210,140,.9)');bloom.addColorStop(.5,'rgba(255,170,90,.28)');bloom.addColorStop(1,'rgba(255,150,70,0)');
      x.fillStyle=bloom;x.beginPath();x.arc(cx,topY-30*sc,230*sc,0,7);x.fill();x.restore();
    }
    // bright candle base colors + contrasting spiral stripe (like the reference)
    const candBase=['#ff7eb3','#ffd23f','#5ec8ff','#b07bff','#6fe07a','#ff9d3c','#ff5f8a'];
    const candStripe=['#ffffff','#ff7eb3','#ffffff','#ffd23f','#ffffff','#5ec8ff','#ffffff'];
    for(let i=0;i<nn;i++){
      const a=(i/nn)*Math.PI*2,candX=cx+Math.cos(a)*30*sc,off=Math.sin(a)*8*sc,candTop=topY-46*sc+off;
      const col=candBase[i%candBase.length], strp=candStripe[i%candStripe.length];
      // candle body w/ rounded shading
      const cg=x.createLinearGradient(candX-5*sc,0,candX+5*sc,0);
      cg.addColorStop(0,shade(col,-30));cg.addColorStop(.5,shade(col,14));cg.addColorStop(1,shade(col,-38));
      x.fillStyle=cg;x.fillRect(candX-5*sc,candTop,10*sc,46*sc);
      // diagonal candy-stripe wrap
      x.save();
      x.beginPath();x.rect(candX-5*sc,candTop,10*sc,46*sc);x.clip();
      x.strokeStyle=strp;x.lineWidth=3.2*sc;x.lineCap='round';
      for(let s=-1;s<6;s++){x.beginPath();x.moveTo(candX-6*sc,candTop+s*9*sc);x.lineTo(candX+6*sc,candTop+s*9*sc-7*sc);x.stroke();}
      x.restore();
      // rounded top + wax drip down one side
      ellipse(candX,candTop,5*sc,2.4*sc,shade(col,14));
      x.fillStyle=shade(col,-6);
      x.beginPath();x.moveTo(candX+3.4*sc,candTop+2*sc);
      x.quadraticCurveTo(candX+6*sc,candTop+10*sc,candX+3.6*sc,candTop+16*sc);
      x.quadraticCurveTo(candX+1.6*sc,candTop+9*sc,candX+3.4*sc,candTop+2*sc);x.fill();
      // wick
      x.strokeStyle='#2a2030';x.lineWidth=1.6*sc;x.beginPath();x.moveTo(candX,candTop);x.lineTo(candX,candTop-8*sc);x.stroke();

      const f=cake.flames[i];
      if(f.lit){const fl=.85+Math.sin(t*9+f.seed)*.18+Math.sin(t*22+f.seed)*.07,fxp=candX+Math.sin(t*6+f.seed)*1.5*sc,fy=candTop-8*sc;
        // outer glow
        const grd=x.createRadialGradient(fxp,fy-6*sc,1,fxp,fy-6*sc,18*sc*fl);
        grd.addColorStop(0,'rgba(255,250,220,1)');grd.addColorStop(.4,'rgba(255,180,80,.9)');grd.addColorStop(1,'rgba(255,120,40,0)');
        x.fillStyle=grd;x.beginPath();x.ellipse(fxp,fy-8*sc,9*sc*fl,18*sc*fl,0,0,7);x.fill();
        // bright core
        x.fillStyle='rgba(255,240,200,.95)';x.beginPath();x.ellipse(fxp,fy-6*sc,3.5*sc*fl,8*sc*fl,0,0,7);x.fill();
      }else if(f.smoke!==undefined&&f.smoke<1){f.smoke+=.012;const sy=candTop-8*sc-f.smoke*60*sc;
        x.fillStyle='rgba(210,200,215,'+(1-f.smoke)*.4+')';x.beginPath();x.arc(candX+Math.sin(f.smoke*8)*8*sc,sy,(4+f.smoke*12)*sc,0,7);x.fill();}
    }
    x.shadowBlur=0;requestAnimationFrame(loop);
  })();
}

function blowCandles(){
  if(cake.blown)return;cake.blown=true;
  $('#wish-btn').style.display='none';
  // little pop on the cake as the wish is made
  const g=$('#cake-gif');
  if(g){g.style.transition='transform .5s cubic-bezier(.2,1.4,.3,1)';g.style.transform='translateY(0) scale(1.06)';
    setTimeout(()=>{g.style.transform='translateY(0) scale(1)';},420);}
  // reveal the shooting stars only now, on the wish
  $('#act2').classList.add('stars-on');
  setTimeout(()=>{const b=$('#story-btn');b.style.display='inline-block';requestAnimationFrame(()=>b.classList.add('show'));},2600);
}

/* ===========================================================================
   ACT 2 · CELEBRATION — shooting stars only (petals removed)
   The stars are CSS-driven and revealed by adding #act2.stars-on in blowCandles.
   ==========================================================================*/
let fx=[];
function spawnPetal(){ /* petals removed — intentionally empty */ }
function celebrate(){ /* petals removed — stars handle the celebration now */ }

$('#wish-btn').addEventListener('click',blowCandles);

/* ===========================================================================
   BOUQUET · sits between ACT 2 (cake) and ACT 3 (scrapbook)
   "To My lady" now opens the bouquet; the bouquet's own button then carries
   on to the scrapbook exactly the way it used to.
   ==========================================================================*/
// Warm the GIF up in the background so it's ready the instant the scene opens.
(function(){ const pre = new Image(); pre.src = 'bouquet.gif'; })();

let bouquetShown = false;
function showBouquet(){
  if(bouquetShown) return; bouquetShown = true;
  cake.running = false;
  go('act-bouquet');
  const img = $('#bouquet-gif');
  // Restart the GIF from its first frame each time the scene opens.
  if(img){ const s = img.getAttribute('src'); img.setAttribute('src', s); }
  setTimeout(()=>{ if(img) img.classList.add('show'); }, 260);
  setTimeout(()=>{ const e=$('#bq-kicker');   if(e) e.classList.add('show'); }, 700);
  setTimeout(()=>{ const e=$('#bq-note');     if(e) e.classList.add('show'); }, 1500);
  setTimeout(()=>{ const e=$('#bouquet-btn'); if(e) e.classList.add('show'); }, 2300);
  // Failsafe: if any timer is throttled (background tab, slow device),
  // make sure everything is visible and the button is usable.
  setTimeout(()=>{
    ['#bouquet-gif','#bq-kicker','#bq-note','#bouquet-btn'].forEach(sel=>{
      const e=$(sel); if(e) e.classList.add('show');
    });
  }, 4200);
}
$('#story-btn').addEventListener('click',showBouquet);

$('#bouquet-btn').addEventListener('click',()=>{
  go('act3');
  setTimeout(revealOnScroll,300);
});

/* ===========================================================================
   ACT 3 · SCRAPBOOK PHOTOS
   ==========================================================================*/
function photoFill(m){
  if(m.img)return '<div class="ph" style="background-image:url(\''+m.img+'\');background-size:cover;background-position:center;width:100%;height:100%"></div>';
  return '<div class="ph ph-empty"><svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="rgba(120,90,80,.5)" stroke-width="1.2"><rect x="3" y="6" width="18" height="13" rx="2"/><circle cx="12" cy="12.5" r="3.4"/><path d="M8 6l1.5-2h5L16 6"/></svg><span>add a photo</span></div>';
}

// Wire file 2's static photo cards to the flip-to-secret lightbox.
// Each card carries data-mem (index into CONFIG.memories) for its secret note,
// and its own <img> src is shown on the front of the flip card.
document.querySelectorAll('#board .photo-card').forEach(card=>{
  const idx=parseInt(card.getAttribute('data-mem'),10)||0;
  const imgEl=card.querySelector('.scrapbook-photo');
  const src=imgEl?imgEl.getAttribute('src'):null;
  card.style.cursor='pointer';
  card.setAttribute('role','button');
  card.setAttribute('aria-label','Open memory');
  function open(){
    const m=CONFIG.memories[idx]||{};
    openLightbox({img:src,secret:m.secret||'',date:m.date||''});
  }
  // Track touch movement so a scroll gesture that starts on a card does NOT
  // count as a tap (prevents the lightbox opening while scrolling on mobile).
  let sx=0,sy=0,moved=false,usedTouch=false;
  card.addEventListener('touchstart',e=>{const t=e.touches[0];sx=t.clientX;sy=t.clientY;moved=false;usedTouch=true;},{passive:true});
  card.addEventListener('touchmove',e=>{const t=e.touches[0];
    if(Math.abs(t.clientX-sx)>10||Math.abs(t.clientY-sy)>10)moved=true;},{passive:true});
  card.addEventListener('touchend',()=>{ if(!moved) open(); });
  // Mouse only: if the last interaction was a touch, the browser's synthetic
  // click is ignored here; pure mouse clicks still work.
  card.addEventListener('click',()=>{ if(usedTouch){usedTouch=false;return;} open(); });
});

// Scatter stickers across the scrapbook
(function(){
  const wrap=$('#stickers'); if(!wrap||!CONFIG.stickers.length)return;
  CONFIG.stickers.forEach(url=>{
    const s=document.createElement('img');
    s.className='sticker';s.src=url;s.alt='';s.loading='lazy';
    const top=6+Math.random()*88, left=Math.random()*88;
    const size=70+Math.random()*90, rot=Math.random()*40-20;
    s.style.cssText='top:'+top+'%;left:'+left+'%;width:'+size+'px;transform:rotate('+rot+'deg)';
    wrap.appendChild(s);
  });
})();

const lb=document.createElement('div');lb.id='lightbox';
lb.innerHTML='<button class="lb-close" aria-label="Close">×</button><div class="flip-card" id="flip-card"><div class="flip-inner" id="flip-inner"><div class="flip-face flip-front"><div class="pf" id="lb-photo"></div></div><div class="flip-face flip-back"><div class="secret-label">just between us</div><div class="secret-text" id="lb-secret"></div><div class="heart">♥</div></div></div></div><div class="lb-hint">tap the photo to turn it over</div>';
document.body.appendChild(lb);

const flipInner=$('#flip-inner');
function openLightbox(m){$('#lb-photo').innerHTML=photoFill(m);$('#lb-secret').textContent=m.secret;flipInner.classList.remove('flipped');lb.classList.add('show');}
$('#flip-card').addEventListener('click',()=>flipInner.classList.toggle('flipped'));
lb.querySelector('.lb-close').addEventListener('click',e=>{e.stopPropagation();lb.classList.remove('show')});
lb.addEventListener('click',e=>{if(e.target===lb)lb.classList.remove('show')});

const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.18});
function revealOnScroll(){document.querySelectorAll('.reveal:not(.in)').forEach(el=>io.observe(el))}

/* ===========================================================================
   ACT 4 · ENVELOPE + LETTER
   ==========================================================================*/
let act4Entered=false;
$('#act3').addEventListener('scroll',()=>{const el=$('#act3');
  if(el.scrollTop+el.clientHeight>=el.scrollHeight-80 && !act4Entered){act4Entered=true;
    setTimeout(()=>{go('act4');startLetterFx();
      setTimeout(()=>{revealOnScroll();$('#envelope').classList.add('in');setTimeout(()=>$('#env-prompt').classList.add('show'),900);},400);},300);
  }
});

$('#envelope').addEventListener('click',()=>{
  const env=$('#envelope');if(env.classList.contains('open'))return;
  env.classList.add('open');$('#env-prompt').classList.remove('show');
  setTimeout(()=>{env.style.transition='opacity .8s ease, transform .8s ease, height .8s ease, margin .8s ease';env.style.opacity=0;env.style.transform='translateY(-30px)';env.style.height='0';env.style.marginBottom='-40px';
    $('#letter').classList.add('open');
    // Once the letter has fully unfolded, reveal the Continue button that
    // hands off to the Cupid Music Player.
    setTimeout(()=>$('#continue-btn').classList.add('show'),2200);
  },700);
});

/* ── Continue → Cupid Music Player ─────────────────────────
   Inside the Electron app, window.cupid.openPlayer() (preload bridge)
   swaps this window for the untouched Cupid Player window.
   In a plain browser (vite dev server / built site), fall back to
   navigating to the player page at the site root. */
$('#continue-btn').addEventListener('click',()=>{
  if(window.cupid && typeof window.cupid.openPlayer==='function'){
    window.cupid.openPlayer();
  }else if(location.protocol!=='file:'){
    // On the web build, close the curtains (same animation used to open the
    // show) and then hand off to the Cupid Player at /player/.
    var btn=$('#continue-btn');btn.style.pointerEvents='none';
    $('#curtain-l').classList.remove('open');$('#curtain-r').classList.remove('open');
    $('#curtain-l').classList.add('closed');$('#curtain-r').classList.add('closed');
    setTimeout(function(){location.href='../player/';},1400);
  }else{
    alert('Run the app with "npm run dev" (Electron) to open the music player.');
  }
});

function startLetterFx(){
  const c=$('#letter-fx'),x=c.getContext('2d');
  function size(){c.width=innerWidth;c.height=innerHeight}size();addEventListener('resize',size);
  const items=Array.from({length:26},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:Math.random()*3+1,sp:Math.random()*.5+.15,o:Math.random()*.5+.2,heart:Math.random()>.6,hue:[340,30,265][Math.floor(Math.random()*3)]}));
  (function loop(){if(!$('#act4').classList.contains('active')){requestAnimationFrame(loop);return}
    x.clearRect(0,0,c.width,c.height);
    items.forEach(p=>{p.y-=p.sp;if(p.y<-12){p.y=innerHeight+12;p.x=Math.random()*innerWidth}
      if(p.heart){x.fillStyle='hsla('+p.hue+',70%,70%,'+p.o+')';x.font=(p.r*5)+'px serif';x.fillText('♥',p.x,p.y);}
      else{x.beginPath();x.arc(p.x,p.y,p.r,0,7);x.fillStyle='rgba(255,240,210,'+p.o+')';x.shadowBlur=8;x.shadowColor='rgba(255,235,190,.8)';x.fill();x.shadowBlur=0;}});
    requestAnimationFrame(loop);})();
}
