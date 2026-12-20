/* Free assessment (ad) page: booking form. Needs track.js first.
   On confirmed success only: dataLayer booking_submitted (with event_id for Meta dedup and user_data for enhanced conversions),
   then the thank-you state with the reference code and a WhatsApp link that carries it. */
(function(){
  var D=document, W=window, OWL=W.OWL||{src:{},ref:'',letter:'W',uuid:function(){return 'e'+Date.now();},fb:function(){return{};}};
  var f=D.getElementById('book-form'); if(!f) return;
  var done=D.getElementById('booked'), btn=f.querySelector('button[type=submit]'), started=Date.now();

  /* Prefill from the quiz or an ad link: ?goal=fat-loss&start=This%20month&for=duo */
  var qs=new URLSearchParams(location.search);
  (qs.get('goal')||'').split(',').forEach(function(g){ var b=f.querySelector('input[name=goal][data-slug="'+g+'"]'); if(b) b.checked=true; });
  var st=qs.get('start'); if(st){ var r=f.querySelector('input[name=start][value="'+st+'"]'); if(r) r.checked=true; }
  if(qs.get('for')==='duo'){ var du=f.querySelector('input[name=duo]'); if(du) du.checked=true; }

  /* Mobile bar appears once the first screen has scrolled away */
  var bar=D.querySelector('.mbar'), hero=D.querySelector('.ahero');
  if(bar&&hero&&'IntersectionObserver' in W){ new IntersectionObserver(function(es){ var formIn=f.getBoundingClientRect().top<innerHeight&&f.getBoundingClientRect().bottom>0; bar.classList.toggle('show',!es[0].isIntersecting&&!formIn); }).observe(hero);
    addEventListener('scroll',function(){ var r=f.getBoundingClientRect(); if(r.top<innerHeight&&r.bottom>0) bar.classList.remove('show'); },{passive:true}); }

  function vals(n){ return [].slice.call(f.querySelectorAll('input[name='+n+']:checked')).map(function(i){ return i.value; }); }
  function err(name,on){ var e=f.querySelector('[data-err='+name+']'); if(e) e.hidden=!on; return on; }
  function phoneE164(p){ var d=(p||'').replace(/\D/g,''); if(d.length===8) return '+65'+d; if(d.length===10&&d.indexOf('65')===0) return '+'+d; return d?'+'+d:''; }

  f.addEventListener('submit',function(e){
    e.preventDefault();
    var E=f.elements, name=E["name"].value.trim(), phone=E.phone.value.trim(), digits=phone.replace(/\D/g,'');
    var bad=[ err('goal',!vals('goal').length), err('start',!vals('start').length), err('name',!name),
              err('phone',!(digits.length===8&&/^[3689]/.test(digits))&&!(digits.length>=10&&digits.length<=15)), err('consent',!E.consent.checked) ];
    if(bad.some(Boolean)){ var first=f.querySelector('.ferr:not([hidden])'); if(first) first.scrollIntoView({block:'center',behavior:'smooth'}); return; }
    if(E.company.value) return; // hidden field only bots fill in

    var id=OWL.uuid(), fb=OWL.fb(), s=OWL.src||{};
    var payload={type:'form', event_id:id, ref:OWL.ref, letter:OWL.letter, name:name, phone:phoneE164(phone),
      goal:vals('goal').join(', '), start:vals('start')[0], times:vals('times').join(', '), who:E.duo.checked?'Me and one other person':'Just me', source:OWL.source,
      message:E.message.value.trim().slice(0,600), secs:Math.round((Date.now()-started)/1000), consent:'Yes', src:s, page:location.href, fbp:fb.fbp, fbc:fb.fbc, ua:navigator.userAgent};

    btn.disabled=true; btn.textContent='Sending…'; err('send',false);
    var send = OWL.endpoint
      ? (function(){ var c=('AbortController' in W)?new AbortController():null, t=setTimeout(function(){ if(c) c.abort(); },15000);
          return fetch(OWL.endpoint,{method:'POST', body:JSON.stringify(payload), signal:c?c.signal:undefined})
            .then(function(r){ clearTimeout(t); return r.json(); })
            .then(function(j){ if(!j||!j.ok) throw new Error((j&&j.error)||'not saved'); return j; }); })()
      : Promise.resolve({ok:true, preview:true});

    send.then(function(j){
      W.dataLayer.push({event:'booking_submitted', event_id:id, ref:OWL.ref, source:OWL.source, source_letter:OWL.letter, goal:payload.goal, start:payload.start,
        user_data:{phone_number:payload.phone}});
      var waUrl='https://wa.me/6581568359?text='+encodeURIComponent('Hi Owlpact, I just booked a free assessment. Ref '+OWL.ref);
      done.querySelector('[data-name]').textContent=name.split(' ')[0];
      [].slice.call(done.querySelectorAll('[data-ref]')).forEach(function(n){ n.textContent=OWL.ref; });
      done.querySelector('a.wa-ref').href=waUrl;
      if(j.preview) done.querySelector('.pv').hidden=false;
      f.hidden=true; done.hidden=false; done.scrollIntoView({block:'start'}); done.querySelector('h2').focus();
    }).catch(function(){
      btn.disabled=false; btn.textContent='Book my free assessment'; err('send',true);
      var a=f.querySelector('[data-err=send] a'); if(a) a.href='https://wa.me/6581568359?text='+encodeURIComponent('Hi Owlpact, I\'d like to book a free assessment. I\'m '+name+'. Ref '+OWL.ref);
    });
  });
})();
