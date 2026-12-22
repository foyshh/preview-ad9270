/* Owlpact Fitness draft v4: page behaviour. No libraries. */
(function(){
  var d=document, root=d.documentElement, body=d.body;
  if(/[?&]static/.test(location.search)) root.classList.add('static');
  var STATIC=root.classList.contains('static');
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches || STATIC;
  function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
  function $(s,c){return (c||d).querySelector(s)} function $$(s,c){return [].slice.call((c||d).querySelectorAll(s))}

  /* ---------- Dot-matrix text: draws words as a grid of round dots ---------- */
  function dotPoints(lines, w, h, gap, font){
    var c=d.createElement('canvas'); c.width=w; c.height=h; var x=c.getContext('2d');
    var size=Math.min(h/lines.length*0.92, w/Math.max.apply(null,lines.map(function(l){return l.length}))*1.55);
    x.fillStyle='#fff'; x.textAlign='center'; x.textBaseline='middle'; x.font=size+'px '+font;
    lines.forEach(function(l,i){ x.fillText(l, w/2, h/2 + (i-(lines.length-1)/2)*size*0.98); });
    var data=x.getImageData(0,0,w,h).data, pts=[];
    for(var yy=Math.floor(gap/2); yy<h; yy+=gap) for(var xx=Math.floor(gap/2); xx<w; xx+=gap){ if(data[(yy*w+xx)*4+3]>130) pts.push([xx,yy]); }
    return pts;
  }
  function drawDots(canvas, lines, color, gap){
    var r=canvas.getBoundingClientRect(), dpr=Math.min(2,devicePixelRatio||1), w=Math.round(r.width), h=Math.round(r.height);
    if(!w||!h) return; canvas.width=w*dpr; canvas.height=h*dpr; var x=canvas.getContext('2d'); x.scale(dpr,dpr);
    x.fillStyle=color; dotPoints(lines,w,h,gap,'Anton').forEach(function(p){ x.beginPath(); x.arc(p[0],p[1],gap*0.36,0,7); x.fill(); });
  }
  var fontsReady=(d.fonts&&d.fonts.load)? Promise.all([d.fonts.load('80px Anton')]).catch(function(){}) : Promise.resolve();

  /* ---------- Sound: original music made in the browser, different per page ---------- */
  var S={ctx:null,on:false,master:null,timer:null};
  var MOODS={ // root note (Hz), scale steps, tempo, chord roots (scale degrees), feel
    home:{root:110,scale:[0,2,3,5,7,8,10],bpm:96,prog:[0,5,3,4],kick:1},
    train:{root:98,scale:[0,2,3,5,7,8,10],bpm:112,prog:[0,3,4,3],kick:1},
    coaches:{root:123.5,scale:[0,2,4,5,7,9,11],bpm:90,prog:[0,4,5,3],kick:1},
    results:{root:130.8,scale:[0,2,4,5,7,9,11],bpm:100,prog:[0,5,3,4],kick:1},
    about:{root:103.8,scale:[0,2,4,7,9],bpm:78,prog:[0,3,4,2],kick:0},
    calm:{root:116.5,scale:[0,2,4,7,9],bpm:72,prog:[0,2,3,1],kick:0},
    read:{root:87.3,scale:[0,2,3,5,7,9,10],bpm:80,prog:[0,3,1,4],kick:0}
  };
  function note(deg,oct,m){ var s=m.scale, o=Math.floor(deg/s.length), i=((deg%s.length)+s.length)%s.length; return m.root*Math.pow(2,(s[i]/12)+o+(oct||0)); }
  function startMusic(){
    if(S.ctx&&S.ctx.state==='suspended'){ S.ctx.resume(); }
    if(S.timer) return;
    var AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
    if(!S.ctx){ S.ctx=new AC(); S.master=S.ctx.createGain(); S.master.gain.value=0; var comp=S.ctx.createDynamicsCompressor(); S.master.connect(comp); comp.connect(S.ctx.destination); }
    var c=S.ctx, m=MOODS[body.dataset.mood]||MOODS.home, beat=60/m.bpm, step=0, next=c.currentTime+0.1;
    S.master.gain.cancelScheduledValues(c.currentTime); S.master.gain.setTargetAtTime(0.22,c.currentTime,1.2);
    var lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=1400; lp.Q.value=0.7; lp.connect(S.master);
    var delay=c.createDelay(); delay.delayTime.value=beat*0.75; var fb=c.createGain(); fb.gain.value=0.32; delay.connect(fb); fb.connect(delay); var dl=c.createGain(); dl.gain.value=0.35; delay.connect(dl); dl.connect(lp);
    function pad(t,deg){ [0,2,4].forEach(function(k,j){ [-0.06,0.06].forEach(function(det){ var o=c.createOscillator(), g=c.createGain(); o.type='sawtooth'; o.frequency.value=note(deg+k,-1,m)*(1+det/100); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(0.035,t+beat*1.5); g.gain.setValueAtTime(0.035,t+beat*3); g.gain.linearRampToValueAtTime(0,t+beat*4.2); o.connect(g); g.connect(lp); o.start(t); o.stop(t+beat*4.3); }); }); }
    function pluck(t,deg){ var o=c.createOscillator(), g=c.createGain(); o.type='triangle'; o.frequency.value=note(deg,1,m); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.07,t+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t+beat*0.9); o.connect(g); g.connect(lp); g.connect(delay); o.start(t); o.stop(t+beat); }
    function kick(t){ var o=c.createOscillator(), g=c.createGain(); o.frequency.setValueAtTime(120,t); o.frequency.exponentialRampToValueAtTime(42,t+0.18); g.gain.setValueAtTime(0.35,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.3); o.connect(g); g.connect(S.master); o.start(t); o.stop(t+0.32); }
    function hat(t){ var n=c.createBufferSource(), b=c.createBuffer(1,c.sampleRate*0.05,c.sampleRate), ch=b.getChannelData(0); for(var i=0;i<ch.length;i++) ch[i]=(Math.random()*2-1)*(1-i/ch.length); n.buffer=b; var hp=c.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=7000; var g=c.createGain(); g.gain.value=0.05; n.connect(hp); hp.connect(g); g.connect(S.master); n.start(t); }
    var arp=[0,2,4,7,4,2,4,6];
    S.timer=setInterval(function(){
      while(next < c.currentTime+0.25){
        var bar=Math.floor(step/8), chord=m.prog[bar%m.prog.length];
        if(step%8===0) pad(next, chord);
        if(step%2===0 || Math.random()<0.35) pluck(next, chord+arp[step%8]);
        if(m.kick){ if(step%4===0) kick(next); if(step%2===1) hat(next); }
        step++; next+=beat/2;
      }
    },90);
  }
  function stopMusic(){ if(!S.ctx) return; clearInterval(S.timer); S.timer=null; S.master.gain.cancelScheduledValues(S.ctx.currentTime); S.master.gain.setTargetAtTime(0,S.ctx.currentTime,0.25); }
  function blip(kind){ // small interface sounds
    if(!S.on||!S.ctx) return; var c=S.ctx, t=c.currentTime, o=c.createOscillator(), g=c.createGain();
    if(kind==='whoosh'){ var n=c.createBufferSource(), b=c.createBuffer(1,c.sampleRate*0.6,c.sampleRate), ch=b.getChannelData(0); for(var i=0;i<ch.length;i++) ch[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/ch.length); n.buffer=b; var bp=c.createBiquadFilter(); bp.type='bandpass'; bp.frequency.setValueAtTime(400,t); bp.frequency.exponentialRampToValueAtTime(3000,t+0.5); g.gain.value=0.03; n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); return; }
    o.type='sine'; o.frequency.value= kind==='click'?520:880; g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(kind==='click'?0.022:0.008,t+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t+(kind==='click'?0.09:0.05));
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t+0.15);
    if(false){ var o2=c.createOscillator(), g2=c.createGain(); o2.frequency.value=990; g2.gain.setValueAtTime(0.0001,t+0.06); g2.gain.exponentialRampToValueAtTime(0.06,t+0.065); g2.gain.exponentialRampToValueAtTime(0.0001,t+0.18); o2.connect(g2); g2.connect(c.destination); o2.start(t+0.05); o2.stop(t+0.2); }
  }
  var sb=$('.sound');
  function setSound(on){ S.on=on; try{localStorage.setItem('owl_sound',on?'on':'off')}catch(e){} if(sb){ sb.classList.toggle('on',on); sb.setAttribute('aria-pressed',on); sb.querySelector('.t').textContent=on?'Sound on':'Sound off'; } if(on) startMusic(); else stopMusic(); }
  var pref='on'; try{pref=localStorage.getItem('owl_sound')||'on'}catch(e){}
  if(sb){ sb.addEventListener('click',function(e){ e.stopPropagation(); setSound(!S.on); if(S.on) blip('click'); }); }
  if(!STATIC && pref!=='off'){ // try right away; if the browser holds sound back, start on the first touch, click or key
    try{ setSound(true); }catch(e){}
    var evs=['pointerdown','touchstart','mousedown','keydown','click'];
    var first=function(){ if(S.ctx && S.ctx.state!=='running') S.ctx.resume(); if(!S.on) setSound(true); if(S.ctx && S.ctx.state==='running') evs.forEach(function(ev){ d.removeEventListener(ev,first,true); }); };
    evs.forEach(function(ev){ d.addEventListener(ev,first,true); });
  }
  var lastHover=0;
  d.addEventListener('mouseover',function(e){ var a=e.target.closest&&e.target.closest('a,button,.topic'); if(a && Date.now()-lastHover>70){ lastHover=Date.now(); blip('hover'); } });
  d.addEventListener('click',function(e){ if(e.target.closest&&e.target.closest('a,button')) blip('click'); });

  /* ---------- Loader ---------- */
  var ld=$('#loader');
  if(ld){
    // Plays on the first visit and on every refresh; clicking between pages skips it.
    var seen=false; try{seen=sessionStorage.getItem('owl_seen')==='1'; sessionStorage.setItem('owl_seen','1')}catch(e){}
    try{ var nv=performance.getEntriesByType('navigation')[0]; if((nv&&nv.type==='reload')||(!nv&&performance.navigation&&performance.navigation.type===1)) seen=false; }catch(e){}
    var done=function(){ if(ld.classList.contains('out')) return; ld.classList.add('out'); body.classList.remove('lock'); blip('whoosh'); setTimeout(function(){ld.remove()},1000); };
    if(STATIC||reduce){ ld.remove(); }
    else if(seen){ ld.querySelector('canvas').remove(); setTimeout(done,250); }
    else{
      body.classList.add('lock'); ld.querySelector('.skipl').onclick=done;
      fontsReady.then(function(){
        var cv=ld.querySelector('canvas'), dpr=Math.min(2,devicePixelRatio||1), W=innerWidth, H=innerHeight; cv.width=W*dpr; cv.height=H*dpr; var x=cv.getContext('2d'); x.scale(dpr,dpr);
        var gap=Math.max(7,Math.round(W/150)), bw=Math.round(Math.min(W*0.8,1100)), bh=Math.round(bw*0.34), ox=(W-bw)/2, oy=(H-bh)/2;
        // OWLPACT first; after a pause the OWL turns into IM, so it reads IMPACT, and the word re-centres.
        var size=Math.min(bh*0.92, bw/7*1.55), font=size+'px Anton';
        var mc=d.createElement('canvas').getContext('2d'); mc.font=font;
        var wOWL=mc.measureText('OWL').width, wIM=mc.measureText('IM').width, wPACT=mc.measureText('PACT').width;
        var start1=(bw-wOWL-wPACT)/2, pactX=start1+wOWL;
        var shift=Math.round((((bw-wIM-wPACT)/2+wIM)-pactX)/gap)*gap;
        function sample(draws){ var c=d.createElement('canvas'); c.width=bw; c.height=bh; var g=c.getContext('2d'); g.fillStyle='#fff'; g.textBaseline='middle'; g.textAlign='left'; g.font=font;
          draws.forEach(function(t){ g.fillText(t[0],t[1],bh/2); }); var data=g.getImageData(0,0,bw,bh).data, out=[];
          for(var yy=Math.floor(gap/2); yy<bh; yy+=gap) for(var xx=Math.floor(gap/2); xx<bw; xx+=gap){ if(data[(yy*bw+xx)*4+3]>130) out.push([xx,yy]); } return out; }
        var owl=sample([['OWL',start1]]), pact=sample([['PACT',pactX]]), im=sample([['IM',pactX+shift-wIM]]);
        function dot(p,dl){ return {x:Math.random()*W,y:Math.random()*H,tx:p[0]+ox,ty:p[1]+oy,dl:dl}; }
        var pts=[];
        pact.forEach(function(p){ var o=dot(p,Math.random()*0.5); o.mx=o.tx+shift; o.my=o.ty; pts.push(o); });
        var n=Math.max(owl.length,im.length);
        for(var i=0;i<n;i++){ var f=owl[i%owl.length], to=im[Math.floor(i*im.length/n)]; var o=dot(f,Math.random()*0.5); o.mx=to[0]+ox; o.my=to[1]+oy; o.md=Math.random()*0.35; o.extra=i>=owl.length; pts.push(o); }
        var t0=performance.now(), A=1500, HOLD1=900, M=900, HOLD2=1100, morphed=false;
        (function tick(now){
          var ms=now-t0, t=ms/A; x.clearRect(0,0,W,H); x.fillStyle='#fff';
          var mk=clamp((ms-A-HOLD1)/M,0,1);
          if(mk>0 && !morphed){ morphed=true; blip('whoosh'); }
          pts.forEach(function(p){
            var k=clamp((t-p.dl)/(1-0.5),0,1), e=1-Math.pow(1-k,3);
            var px=p.x+(p.tx-p.x)*e, py=p.y+(p.ty-p.y)*e;
            var q=clamp((mk-(p.md||0))/(1-(p.md||0)),0,1), qe=q<.5?4*q*q*q:1-Math.pow(-2*q+2,3)/2;
            px+=(p.mx-p.tx)*qe; py+=(p.my-p.ty)*qe - Math.sin(Math.PI*qe)*(p.md!==undefined?gap*3:0);
            if(p.extra && mk===0) return;
            x.beginPath(); x.arc(px,py,gap*0.34,0,7); x.fill(); });
          var sub=clamp((ms-A-HOLD1-M)/400,0,1);
          x.fillStyle='rgba(255,255,255,'+sub+')'; x.font='500 14px Schibsted Grotesk, sans-serif'; x.textAlign='center'; x.fillText('Personal training studio · Jurong East', W/2, oy+bh+40);
          if(ms<A+HOLD1+M+HOLD2) requestAnimationFrame(tick); else done();
        })(t0);
      });
    }
  }

  /* ---------- Header, dropdown, menu panel ---------- */
  var top=$('#top'), darks=$$('[data-dark]');
  var dd=$('.dd');
  if(dd){ dd.querySelector('button').addEventListener('click',function(e){ e.stopPropagation(); var o=dd.classList.toggle('open'); this.setAttribute('aria-expanded',o); }); d.addEventListener('click',function(){ dd.classList.remove('open'); }); }
  var mb=$('.menu-btn'), menuDrawn=false;
  function setMenu(o){ root.classList.toggle('menu-open',o); mb.setAttribute('aria-expanded',o); mb.querySelector('.t').textContent=o?'Close':'Menu'; if(o){ blip('whoosh'); if(!menuDrawn){ menuDrawn=true; fontsReady.then(function(){ $$('.menu canvas').forEach(function(cv){ drawDots(cv,['GRIND AND','GROW'],'#000',Math.max(6,Math.round(cv.getBoundingClientRect().width/95))); }); }); } } }
  if(mb){ mb.addEventListener('click',function(e){ e.preventDefault(); setMenu(!root.classList.contains('menu-open')); }); addEventListener('keydown',function(e){ if(e.key==='Escape') setMenu(false); }); $$('.menu a').forEach(function(a){ a.addEventListener('click',function(){ setMenu(false); }); }); }

  /* ---------- Reveal on scroll ---------- */
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}})},{rootMargin:'0px 0px -8% 0px'});
  $$('.rv').forEach(function(el){io.observe(el)});

  /* ---------- Floating cards follow the mouse a little ---------- */
  var floats=$$('.float');
  if(!reduce && matchMedia('(pointer:fine)').matches){ addEventListener('mousemove',function(e){ var nx=e.clientX/innerWidth-0.5, ny=e.clientY/innerHeight-0.5; floats.forEach(function(f,i){ var k=(i%3+1)*7; f.style.setProperty('--mx',(nx*k).toFixed(1)+'px'); if(!f.classList.contains('lift')) f.style.setProperty('--my',(ny*k).toFixed(1)+'px'); }); }); }

  /* ---------- Coaches list highlights its card ---------- */
  $$('.cfloat').forEach(function(sec){ var links=$$('.clist a',sec), cards=$$('.cpair .card',sec);
    links.forEach(function(a,i){ a.addEventListener('mouseenter',function(){ links.forEach(function(l){l.classList.remove('on')}); a.classList.add('on'); cards.forEach(function(c,j){ c.classList.toggle('dim',j!==i); c.classList.toggle('lift',j===i); if(j===i) c.style.setProperty('--my','-14px'); }); }); });
    sec.querySelector('.clist').addEventListener('mouseleave',function(){ cards.forEach(function(c){ c.classList.remove('dim','lift'); }); });
  });

  /* ---------- Pinned carousel, quote fill, studio reveal ---------- */
  var pin=$('.pin'), track=pin&&$('.track',pin), pinSpan=0;
  function sizePin(){ if(!pin) return; if(innerWidth<=760||STATIC){ pin.style.height=''; track.style.transform=''; pinSpan=0; return; }
    pinSpan=Math.max(0,track.scrollWidth-innerWidth); pin.style.height=(innerHeight+pinSpan+innerHeight*0.25)+'px'; }
  var qfs=$$('.qfill').map(function(s){ return {el:s, words:$$('blockquote span',s), figs:$$('.stack figure',s), last:-1}; });
  var rev=$('.reveal'), giant=$('.bigword');
  var lastWord=-1;
  function frame(){
    var y=scrollY, vh=innerHeight;
    if(top){ top.classList.toggle('scrolled', y>20); var dark=false; darks.forEach(function(s){ var r=s.getBoundingClientRect(); if(r.top<=32 && r.bottom>=32) dark=true; }); top.classList.toggle('on-black',dark); }
    if(reduce) return;
    if(giant){ var gr=giant.getBoundingClientRect(); giant.style.setProperty('--bx',((gr.top-vh*0.5)*-0.12).toFixed(0)+'px'); }
    if(pin && pinSpan){ var r=pin.getBoundingClientRect(), p=clamp(-r.top/(pin.offsetHeight-vh-vh*0.25),0,1); track.style.transform='translate3d('+(-p*pinSpan).toFixed(1)+'px,0,0)'; pin.style.setProperty('--p',p.toFixed(3)); }
    qfs.forEach(function(Q){ var r3=Q.el.getBoundingClientRect(); if(r3.bottom<-vh||r3.top>vh*2) return; var q=clamp(-r3.top/(Q.el.offsetHeight-vh),0,1);
      var n=Math.round(clamp(q/0.42,0,1)*Q.words.length); if(n!==Q.last){ Q.words.forEach(function(w,i){ w.classList.toggle('lit',i<n); }); Q.last=n; }
      Q.figs.forEach(function(f,i){ var s=0.46+i*0.11, k=clamp((q-s)/0.14,0,1), e=1-Math.pow(1-k,3); f.style.setProperty('--ty',((1-e)*130).toFixed(1)+'vh'); }); });
    if(rev){ var r2=rev.getBoundingClientRect(), qq=clamp(-r2.top/(r2.height-vh),0,1); rev.style.setProperty('--r',(14+qq*86)+'%'); rev.style.setProperty('--o',Math.min(1,qq*2.2).toFixed(2)); }
  }
  addEventListener('scroll',function(){requestAnimationFrame(frame)},{passive:true});
  addEventListener('resize',function(){sizePin();frame()});
  addEventListener('load',function(){sizePin();frame()});
  sizePin(); frame();

  /* ---------- Sliders and rotating reviews ---------- */
  $$('[data-slider]').forEach(function(w){
    var s=$$('.slide',w), c=$('.count',w), i=0;
    function go(n){ s[i].classList.remove('on'); i=(n+s.length)%s.length; s[i].classList.add('on'); if(c) c.textContent=(i+1)+' / '+s.length; }
    var tm, ms=+w.dataset.auto||0; function auto(){ clearInterval(tm); if(ms&&!reduce) tm=setInterval(function(){go(i+1)},ms); }
    $('.prev',w).onclick=function(){go(i-1);auto()}; $('.next',w).onclick=function(){go(i+1);auto()};
    w.addEventListener('mouseenter',function(){clearInterval(tm)}); w.addEventListener('mouseleave',auto); auto();
  });
  $$('[data-rot]').forEach(function(w){ var q=$$('.q',w), i=0; if(reduce||q.length<2) return; setInterval(function(){ q[i].classList.remove('on'); i=(i+1)%q.length; q[i].classList.add('on'); }, +w.dataset.rot); });
  $$('[data-scroll]').forEach(function(b){ b.addEventListener('click',function(){var el=d.getElementById(b.dataset.target); el.scrollBy({left:(b.dataset.scroll==='next'?1:-1)*el.clientWidth*0.8,behavior:reduce?'auto':'smooth'});}); });

  /* ---------- Instagram videos play in a pop-up, in Instagram's own player ---------- */
  var m=$('#modal'), fr=m&&$('iframe',m);
  $$('[data-ig]').forEach(function(a){ a.addEventListener('click',function(e){ if(!m) return; e.preventDefault(); fr.src='https://www.instagram.com/reel/'+a.dataset.ig+'/embed/'; m.classList.add('open'); if(S.on) stopMusic(); $('.x',m).focus(); }); });
  function closeM(){ m.classList.remove('open'); fr.src='about:blank'; if(S.on) startMusic(); }
  if(m){ $('.x',m).onclick=closeM; m.addEventListener('click',function(e){if(e.target===m)closeM()}); addEventListener('keydown',function(e){if(e.key==='Escape'&&m.classList.contains('open'))closeM()}); }

  /* ---------- FAQ page: topics and search ---------- */
  var fq=$('#q'), topics=$('#topics'), view=$('#faqView');
  if(fq&&topics&&view){
    var cats=$$('.cat',view), title=$('#faqTitle'), none=$('#none');
    function show(ci,name){ topics.hidden=true; view.hidden=false; cats.forEach(function(c){ c.classList.toggle('show', ci===null || c.dataset.cat===String(ci)); $$('details',c).forEach(function(x){x.classList.remove('hide')}); }); title.textContent=name; none.classList.remove('show'); }
    $$('.topic',topics).forEach(function(b){ b.addEventListener('click',function(){ show(b.dataset.cat,b.dataset.name); view.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'}); }); });
    $('#faqBack').onclick=function(){ view.hidden=true; topics.hidden=false; fq.value=''; };
    fq.addEventListener('input',function(){ var t=fq.value.trim().toLowerCase(); if(!t){ view.hidden=true; topics.hidden=false; return; }
      show(null,'Results for “'+fq.value.trim()+'”'); var hits=0;
      cats.forEach(function(c){ var any=false; $$('details',c).forEach(function(x){ var ok=x.textContent.toLowerCase().indexOf(t)>-1; x.classList.toggle('hide',!ok); if(ok){any=true;hits++;} }); c.classList.toggle('show',any); });
      none.classList.toggle('show',hits===0); });
    if(location.hash){ var tb=$('.topic[data-slug="'+location.hash.slice(1)+'"]',topics); if(tb) tb.click(); }
  }

  /* ---------- Booking form: keep the ad source, need at least one goal ---------- */
  try{
    var qs=new URLSearchParams(location.search), keys=['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','fbclid'];
    var src=JSON.parse(sessionStorage.getItem('owl_src')||'{}');
    keys.forEach(function(k){ if(qs.get(k)) src[k]=qs.get(k); });
    if(!src.landing) src.landing=location.pathname; sessionStorage.setItem('owl_src',JSON.stringify(src));
    $$('form[data-src]').forEach(function(f){ Object.keys(src).forEach(function(k){ var i=f.querySelector('[name="'+k+'"]'); if(i) i.value=src[k]; }); });
    var g=qs.get('goal'); if(g){ var box=$('input[name="goal"][data-slug="'+g+'"]'); if(box) box.checked=true; }
    if(qs.get('for')==='duo'){ var du=$('input[name="who"][value^="Me and"]'); if(du) du.checked=true; } var st=qs.get('start'); if(st){ var sb2=$('input[name="start"][value="'+st+'"]'); if(sb2) sb2.checked=true; }
  }catch(e){}
  $$('form[data-goals]').forEach(function(f){ f.addEventListener('submit',function(e){ if(!f.querySelector('input[name="goal"]:checked')){ e.preventDefault(); var er=f.querySelector('.err'); er.classList.add('show'); er.scrollIntoView({block:'center'}); } }); });
})();
/* Full FAQ page search */
(function(){ var q=document.getElementById('qall'); if(!q) return; var none=document.getElementById('none');
  q.addEventListener('input',function(){ var v=q.value.trim().toLowerCase(), any=false;
    document.querySelectorAll('.faq-cat').forEach(function(c){ var shown=0; c.querySelectorAll('details').forEach(function(d){ var m=!v||d.textContent.toLowerCase().indexOf(v)>-1; d.classList.toggle('hide',!m); if(m) shown++; if(v&&m) d.open=true; }); c.classList.toggle('hide',!shown); if(shown) any=true; });
    if(none) none.classList.toggle('show',!any); }); })();
/* Back to top */
(function(){ var b=document.querySelector('.totop'); if(!b) return;
  function f(){ b.classList.toggle('show', scrollY>window.innerHeight*0.8); }
  addEventListener('scroll',f,{passive:true}); f();
  b.addEventListener('click',function(){ window.scrollTo({top:0,behavior:'smooth'}); }); })();
/* Programme quiz: 3 questions, then a suggestion and a pre-filled booking link */
(function(){ var box=document.getElementById('quiz'); if(!box) return;
  var steps=[].slice.call(box.querySelectorAll('.qs')), res=box.querySelector('.qres'), back=box.querySelector('.qback'), bar=box.querySelector('.qbar i'), num=box.querySelector('.qstep b'), ans={}, i=0, opener=null;
  var P={
    'pain-and-injury':{t:'12-week programme with Jay',p:'S$1,458 for 12 sessions (about S$122 each)',w:'Jay coaches most of our clients with knee, back and shoulder pain. We start with what you can do comfortably, then build strength.',l:'pain-and-injury.html',n:'Training with pain'},
    'fat-loss':{t:'8-week fat loss with Tariq',p:'S$1,350 for 15 sessions (S$90 each)',w:'Strength training plus a food plan built around what you already eat, with weekly check-ins.',l:'fat-loss.html',n:'Fat loss'},
    'muscle':{t:'8-week programme with Tariq',p:'S$1,350 for 15 sessions (S$90 each)',w:'Tariq coaches physique and muscle building, with a plan that changes every week as you get stronger.',l:'personal-training.html',n:'Personal training'},
    'strength-over-50':{t:'12-week programme with Jay',p:'S$1,458 for 12 sessions (about S$122 each)',w:'Legs, hips, back and balance, at a pace your joints are happy with.',l:'strength-over-50.html',n:'Strength over 50'},
    'postnatal':{t:'12-week programme with Jay',p:'S$1,458 for 12 sessions (about S$122 each)',w:'Jay is certified in postnatal exercise. We rebuild your core and strength step by step, once your doctor has cleared you.',l:'postnatal-training.html',n:'Postnatal training'},
    'mobility':{t:'12-week programme with Jay',p:'S$1,458 for 12 sessions (about S$122 each)',w:'Mobility work for stiff shoulders, backs and hips, built into strength sessions so it lasts.',l:'mobility.html',n:'Mobility'}
  };
  function show(k){ i=k; steps.forEach(function(s,j){ s.hidden=j!==k; }); res.hidden=true; back.hidden=k===0; num.textContent=k+1; bar.style.width=(k/steps.length*100)+'%'; var b=steps[k].querySelector('button'); if(b) b.focus(); }
  function result(){
    var g=P[ans.goal]||P['pain-and-injury'], duo=ans.who==='duo';
    var title=duo?'Duo training':g.t, price=duo?'Duo price shared at your free assessment':g.p, why=duo?'Two people, one coach, and a plan for each of you. '+g.w:g.w;
    var url='free-assessment.html?goal='+encodeURIComponent(ans.goal)+(duo?'&for=duo':'')+(ans.start?'&start='+encodeURIComponent(ans.start):'');
    res.innerHTML='<p class="k">We\'d suggest</p><h2 class="h h-m">'+title+'</h2><p class="why">'+why+'</p><p class="pr">'+price+'. Every programme starts with a free 30-minute assessment.</p><div class="row"><a class="btn btn-go" href="'+url+'">Book a free assessment</a><a class="btn" href="'+g.l+'">'+(duo?'About duo training':'More on '+g.n.toLowerCase())+'</a></div>';
    if(duo) res.querySelector('.row a:last-child').href='duo-training.html';
    steps.forEach(function(s){ s.hidden=true; }); res.hidden=false; back.hidden=false; bar.style.width='100%'; num.parentNode.textContent='Your suggestion'; }
  box.addEventListener('click',function(e){ var b=e.target.closest('.qopts button'); if(b){ var k=b.closest('.qs').dataset.k; ans[k]=b.dataset.v; if(i<steps.length-1) show(i+1); else result(); } if(e.target===box) close(); });
  back.addEventListener('click',function(){ if(!res.hidden){ resetStep(); show(steps.length-1); } else if(i>0) show(i-1); });
  function resetStep(){ var t=box.querySelector('.qtop span'); t.innerHTML='Question <b>1</b> of '+steps.length; num=t.querySelector('b'); }
  function open(e){ if(e) e.preventDefault(); opener=document.activeElement; ans={}; resetStep(); box.hidden=false; document.body.style.overflow='hidden'; show(0); }
  function close(){ box.hidden=true; document.body.style.overflow=''; if(opener&&opener.focus) opener.focus(); }
  box.querySelector('.qx').addEventListener('click',close);
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&!box.hidden) close(); });
  [].slice.call(document.querySelectorAll('[data-quiz]')).forEach(function(b){ b.addEventListener('click',open); });
})();
/* Hero headline word swap */
(function(){ var sw=document.querySelector('[data-swap]'); if(!sw) return;
  var ws=[].slice.call(sw.querySelectorAll('.w')), i=0;
  function fit(){ sw.style.width=ws[i].scrollWidth+'px'; }
  (document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(fit); addEventListener('resize',fit);
  if(document.documentElement.classList.contains('static')||matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  setInterval(function(){ var cur=ws[i]; i=(i+1)%ws.length; var nx=ws[i];
    cur.classList.remove('on'); cur.classList.add('out');
    nx.style.transition='none'; nx.classList.remove('out'); void nx.offsetWidth; nx.style.transition=''; nx.classList.add('on'); fit();
    setTimeout(function(){ cur.style.transition='none'; cur.classList.remove('out'); void cur.offsetWidth; cur.style.transition=''; },750);
  },2600); })();
