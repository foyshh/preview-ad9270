/* Owlpact source tracking. Loaded on every page.
   - Keeps the ad source (click IDs, UTMs, landing URL, first-visit date) for 90 days in a first-party cookie "owl_src".
   - Gives each visitor a reference code OWL-G/M/W-123456 (G = Google ads, M = Meta ads, W = website/other).
   - Adds the code to every WhatsApp link, and pushes dataLayer events for GTM (whatsapp_click, booking_submitted).
   - ?debug=1 shows a small panel with the stored source and every dataLayer event. */
(function(){
  var W=window, D=document, DAY=864e5, KEEP=90;
  W.dataLayer=W.dataLayer||[];
  var meta=D.querySelector('meta[name="owl-endpoint"]'), ENDPOINT=meta?meta.content:'';
  var CLICK=['gclid','gbraid','wbraid','fbclid'], UTM=['utm_source','utm_medium','utm_campaign','utm_term','utm_content'];

  function getCookie(n){ var m=D.cookie.match('(?:^|; )'+n+'=([^;]*)'); return m?decodeURIComponent(m[1]):''; }
  function setCookie(n,v,days){ D.cookie=n+'='+encodeURIComponent(v)+'; max-age='+(days*86400)+'; path=/; SameSite=Lax'+(location.protocol==='https:'?'; Secure':''); }
  function today(){ var d=new Date(); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }
  function letterOf(s){
    var u=(s.utm_source||'').toLowerCase();
    var m=(s.utm_medium||'').toLowerCase();
    if(s.gclid||s.gbraid||s.wbraid||(u==='google'&&/^(cpc|ppc|paid)/.test(m))) return 'G';
    if(s.fbclid||/^(meta|facebook|instagram)$/.test(u)) return 'M';
    return 'W';
  }
  var ABC='23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O or 1/I, easy to read out
  function newRef(L){ var n=''; for(var i=0;i<4;i++){ var r; try{ var a=new Uint32Array(1); crypto.getRandomValues(a); r=a[0]; }catch(e){ r=Math.floor(Math.random()*1e9); } n+=ABC[r%ABC.length]; } return 'OWL-'+L+'-'+n; }
  var SOURCE={G:'google_ads',M:'meta_ads',W:'other'};
  function uuid(){ try{ return crypto.randomUUID(); }catch(e){ return 'e'+Date.now().toString(36)+Math.random().toString(36).slice(2,10); } }

  /* 1. Source: a new ad click or UTM visit replaces the old source; otherwise keep what we have */
  var qs=new URLSearchParams(location.search), src={};
  try{ src=JSON.parse(getCookie('owl_src')||'{}'); }catch(e){ src={}; }
  var fresh=CLICK.concat(UTM).some(function(k){ return qs.get(k); });
  if(fresh){
    var keepFirst=src.first_visit||today(), old=src.ref, oldL=src.letter;
    src={}; CLICK.concat(UTM).forEach(function(k){ if(qs.get(k)) src[k]=qs.get(k).slice(0,300); });
    src.landing=location.href.slice(0,500); src.first_visit=keepFirst; src.touch_date=today();
    src.letter=letterOf(src); src.ref=(old&&oldL===src.letter)?old:newRef(src.letter);
    setCookie('owl_src',JSON.stringify(src),KEEP);
  } else if(!src.ref){
    src={landing:location.href.slice(0,500), first_visit:today(), touch_date:today(), referrer:(D.referrer||'').slice(0,300)};
    src.letter='W'; src.ref=newRef('W');
    setCookie('owl_src',JSON.stringify(src),KEEP);
  }

  /* 2. Helpers other scripts use */
  var OWL=W.OWL={src:src, ref:src.ref, letter:src.letter, source:SOURCE[src.letter]||'other', endpoint:ENDPOINT, uuid:uuid,
    fb:function(){ return {fbp:getCookie('_fbp'), fbc:getCookie('_fbc')||(src.fbclid?'fb.1.'+Date.now()+'.'+src.fbclid:'')}; },
    waText:function(t){ return t.indexOf('Ref OWL-')>-1 ? t : t.replace(/[\s.]+$/,'')+'. Ref '+src.ref; },
    beacon:function(payload){ if(!ENDPOINT) return false; try{ return navigator.sendBeacon(ENDPOINT, JSON.stringify(payload)); }catch(e){ return false; } }
  };

  /* 3. Every WhatsApp link carries the code; a tap pushes whatsapp_click (GTM) and logs the tap (sheet + Meta Contact) */
  function tagLinks(){
    [].slice.call(D.querySelectorAll('a[href^="https://wa.me/6581568359"]')).forEach(function(a){
      try{ var u=new URL(a.href); u.searchParams.set('text', OWL.waText(u.searchParams.get('text')||'Hi Owlpact')); a.href=u.toString().replace(/\+/g,'%20'); }catch(e){}
    });
  }
  if(D.readyState==='loading') D.addEventListener('DOMContentLoaded',tagLinks); else tagLinks();
  D.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href^="https://wa.me/6581568359"]'); if(!a) return;
    var id=uuid(), f=OWL.fb();
    W.dataLayer.push({event:'whatsapp_click', event_id:id, ref:src.ref, source:OWL.source, source_letter:src.letter, link_text:(a.textContent||'').trim().slice(0,60)});
    OWL.beacon({type:'whatsapp_tap', event_id:id, ref:src.ref, letter:src.letter, source:OWL.source, src:src, page:location.href, fbp:f.fbp, fbc:f.fbc, ua:navigator.userAgent});
  },true);

  /* 4. Debug panel: add ?debug=1 to any page */
  if(qs.get('debug')==='1'||sessionStorage.getItem('owl_debug')==='1'){
    sessionStorage.setItem('owl_debug','1');
    var box, lines=[];
    function draw(){ if(!box){ box=D.createElement('pre'); box.style.cssText='position:fixed;left:8px;bottom:8px;z-index:99999;max-width:min(520px,94vw);max-height:46vh;overflow:auto;margin:0;padding:10px 12px;background:rgba(0,0,0,.86);color:#9f9;font:11px/1.45 ui-monospace,Consolas,monospace;border-radius:8px;white-space:pre-wrap'; D.body.appendChild(box); }
      box.textContent='owl_src '+JSON.stringify(src,null,1)+'\nendpoint '+(ENDPOINT||'(none: preview, nothing is sent)')+'\n\ndataLayer:\n'+lines.join('\n'); }
    var push=W.dataLayer.push; W.dataLayer.push=function(o){ lines.push(JSON.stringify(o)); if(D.body) draw(); return push.apply(W.dataLayer,arguments); };
    if(D.readyState==='loading') D.addEventListener('DOMContentLoaded',draw); else draw();
  }
})();
