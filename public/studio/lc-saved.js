/* 28 Dec 2026 (John): "My Saved Cards ka option Menu me Laga Do".
   A "My Saved Cards" row at the top of the Menu tab (#v-prof). It opens a full-screen list of the LiveCard cards this user saved
   (studio_saved_cards), each with Open card / Call / WhatsApp. Works even when CRM is switched off.
   The list uses the same #vw overlay as openVw(), so the phone's back closes it; after a card is opened from the list,
   back returns to the list. */
(function(){
  var HI=function(){try{return (localStorage.getItem('sp_lang')||'en')==='hi'}catch(e){return false}};
  var L=function(h,e){return HI()?h:e};
  var ICO='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="15" height="11" rx="2.2"/><circle cx="7" cy="10" r="1.8"/><path d="M4.8 13.6c.5-1.1 1.2-1.6 2.2-1.6s1.7.5 2.2 1.6M11 9h4M11 12h3"/><path d="M20.5 8v11.5l-2.6-1.7-2.6 1.7V16"/></svg>';
  var SV={call:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
    wa:'<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>',
    back:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    open:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    qr:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v.01M17 21h4v-4M14 21v-3"/></svg>'};
  var N=null,REOPEN=false;
  function css(){if(document.getElementById('lc-sv-css'))return;var s=document.createElement('style');s.id='lc-sv-css';
    s.textContent='#pf-saved{order:1;display:flex;align-items:center;gap:12px;width:100%;margin:8px 0;padding:12px 14px;min-height:0;border:0;border-radius:16px;text-align:left;cursor:pointer;color:#fff;background:linear-gradient(120deg,#5a0810,#a3121b 55%,#d4141c);box-shadow:0 6px 16px rgba(122,10,16,.22);position:relative;overflow:hidden}'+
      '#pf-saved:after{content:"";position:absolute;top:0;bottom:0;width:35%;left:-50%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.22),transparent);transform:skewX(-20deg);animation:lcSvSh 4s ease-in-out infinite}@keyframes lcSvSh{0%{left:-50%}40%,100%{left:130%}}@media (prefers-reduced-motion:reduce){#pf-saved:after{animation:none;display:none}}'+
      '#pf-saved .i{flex:none;width:44px;height:44px;border-radius:12px;background:rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center}#pf-saved .t{flex:1;min-width:0}#pf-saved .t b{display:block;font-size:16px;line-height:1.25}#pf-saved .t small{display:block;font-size:12.5px;opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
      '#pf-saved .n{flex:none;min-width:26px;padding:4px 9px;border-radius:99px;background:#fff;color:#a3121b;font-weight:800;font-size:13px;text-align:center}#pf-saved .ar{flex:none;font-size:22px;opacity:.85;line-height:1}'+
      '.lcsv-r{display:flex;gap:12px;align-items:flex-start;background:#fff;border:1px solid #f0dcda;border-radius:16px;padding:12px;margin:0 0 10px;box-shadow:0 2px 8px rgba(122,10,16,.06);animation:lcSvIn .25s ease both}@keyframes lcSvIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}'+
      '.lcsv-av{flex:none;width:46px;height:46px;border-radius:50%;background:linear-gradient(135deg,#d4141c,#7a0a10);color:#fff;font-weight:800;font-size:19px;display:flex;align-items:center;justify-content:center}'+
      '.lcsv-b{flex:1;min-width:0}.lcsv-b>b{display:block;font-size:15.5px;color:#2b0a0d;line-height:1.3;word-break:break-word}.lcsv-b>small{display:block;font-size:12.5px;color:#666;margin-top:2px;line-height:1.35;word-break:break-word}'+
      '.lcsv-a{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}.lcsv-a a,.lcsv-a button{display:inline-flex;align-items:center;gap:5px;width:auto;margin:0;min-height:34px;padding:6px 12px;border-radius:99px;font-size:13px;font-weight:700;text-decoration:none;border:1.5px solid #e7c9c6;background:#fff;color:#7a0a10;cursor:pointer}'+
      '.lcsv-a .p{background:#d4141c;border-color:#d4141c;color:#fff}.lcsv-a .w{color:#128c4a;border-color:#bfe5cf}';
    document.head.appendChild(s)}
  function sbc(){return window.__sb||null}
  function uid(){try{return (typeof ME!=='undefined'&&ME&&ME.id)||null}catch(e){return null}}
  async function fetchCards(){var s=sbc(),u=uid();if(!s||!u)return null;
    var r=await s.from('studio_saved_cards').select('id,product_type,slug,title,subtitle,mobile,whatsapp,created_at,fav').eq('user_id',u).order('created_at',{ascending:false});
    if(r.error)return null;var L2=r.data||[];var sl=L2.map(function(x){return x.slug}).filter(Boolean);
    if(sl.length){try{var oi=await s.rpc('studio_saved_owner_info',{p_slugs:sl});var mp={};((oi&&oi.data)||[]).forEach(function(y){mp[y.slug]=y});L2.forEach(function(x){var y=mp[x.slug];if(y){x.lcid=y.lcid||'';x.industry=y.industry||''}})}catch(e){}}
    return L2}
  function setCount(n){N=n;var b=document.getElementById('pf-saved');if(!b)return;var c=b.querySelector('.n');if(c){c.textContent=n>99?'99+':String(n);c.hidden=!n}}
  function row(){var box=document.getElementById('v-prof');if(!box||document.getElementById('pf-saved'))return;css();
    var b=document.createElement('button');b.type='button';b.id='pf-saved';
    b.innerHTML='<span class="i">'+ICO+'</span><span class="t"><b>My Saved Cards</b><small></small></span><span class="n" hidden></span><span class="ar">›</span>';
    b.querySelector('small').textContent=L('आपके सेव किए हुए LiveCard कार्ड','LiveCards you have saved');
    b.onclick=function(){open()};
    var at=document.getElementById('pf-sett');box.insertBefore(b,at||box.firstChild);
    if(N!=null)setCount(N)}
  function fmtMob(m){m=String(m||'').replace(/\D/g,'').slice(-10);return m.length===10?m:''}
  function draw(list,o){var body=o.querySelector('.lcsv-body');body.textContent='';if(window.__lcModHost)body.appendChild(window.__lcModHost);var q=(o.querySelector('input')||{}).value||'';q=q.trim().toLowerCase();
    var rows=list.filter(function(x){return !q||((x.title||'')+' '+(x.subtitle||'')+' '+(x.mobile||'')).toLowerCase().indexOf(q)>=0});
    if(!list.length){var e=document.createElement('div');e.style.cssText='text-align:center;padding:40px 18px;color:#555';
      e.innerHTML='<div style="width:76px;height:76px;margin:0 auto 14px;border-radius:22px;background:linear-gradient(135deg,#fff1f0,#ffe0de);color:#a3121b;display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="15" height="11" rx="2.2"/><circle cx="7" cy="10" r="1.8"/><path d="M4.8 13.6c.5-1.1 1.2-1.6 2.2-1.6s1.7.5 2.2 1.6M11 9h4M11 12h3"/><path d="M20.5 8v11.5l-2.6-1.7-2.6 1.7V16"/></svg></div><b style="display:block;font-size:17px;color:#2b0a0d"></b><div style="font-size:14px;margin-top:6px;line-height:1.45"></div>';
      e.querySelector('b').textContent=L('अभी कोई कार्ड सेव नहीं है','No saved cards yet');
      e.querySelector('div:last-child').textContent=L('किसी का LiveCard खोलकर "सेव करें" दबाएँ, या उसका QR स्कैन करें।','Open someone\'s LiveCard and tap "Save", or scan its QR.');
      var qb=document.getElementById('ct-qr');if(qb){var sc=document.createElement('button');sc.type='button';sc.style.cssText='display:inline-flex;align-items:center;gap:8px;width:auto;margin:18px auto 0;padding:11px 18px;border:0;border-radius:99px;background:#d4141c;color:#fff;font-weight:800;font-size:15px';sc.innerHTML=SV.qr+'<span></span>';sc.querySelector('span').textContent=L('QR स्कैन करें','Scan QR');sc.onclick=function(){history.back();setTimeout(function(){try{qb.onclick?qb.onclick():qb.click()}catch(x){}},250)};e.appendChild(sc)}
      body.appendChild(e);return}
    if(!rows.length){var nf=document.createElement('div');nf.style.cssText='text-align:center;padding:24px;color:#777';nf.textContent=L('कोई कार्ड नहीं मिला','No card found');body.appendChild(nf);return}
    rows.forEach(function(x,i){var r=document.createElement('div');r.className='lcsv-r';r.style.animationDelay=Math.min(i,10)*25+'ms';
      var nm=(x.title||x.slug||'').trim();var av=document.createElement('div');av.className='lcsv-av';av.textContent=(nm.replace(/[^\p{L}\p{N}]/gu,'').charAt(0)||'L').toUpperCase();r.appendChild(av);
      var bd=document.createElement('div');bd.className='lcsv-b';var t=document.createElement('b');t.textContent=(x.fav?'★ ':'')+nm;bd.appendChild(t);
      var sub=String(x.subtitle||'').trim();if(sub){var s=document.createElement('small');s.textContent=sub;bd.appendChild(s)}
      if(x.lcid||x.industry){var oi2=document.createElement('small');oi2.style.cssText='color:#7a0a10;font-weight:600';oi2.textContent=[x.lcid,x.industry?'🏷️ '+x.industry:''].filter(Boolean).join(' · ');bd.appendChild(oi2)}
      var mob=fmtMob(x.mobile);if(mob){var m=document.createElement('small');m.textContent='+91 '+mob;m.style.color='#333';m.style.fontWeight='600';bd.appendChild(m)}
      var ac=document.createElement('div');ac.className='lcsv-a';
      if(x.slug){var ob=document.createElement('button');ob.type='button';ob.className='p';ob.innerHTML=SV.open+'<span></span>';ob.querySelector('span').textContent=L('कार्ड खोलें','Open card');
        ob.onclick=function(){if(typeof openVw!=='function'){location.href='/'+(x.product_type==='invitation'?'inv':'v')+'/'+x.slug;return}REOPEN=true;openVw(x.slug,x.product_type,nm)};ac.appendChild(ob)}
      if(mob){var c=document.createElement('a');c.href='tel:+91'+mob;c.innerHTML=SV.call+'<span></span>';c.querySelector('span').textContent=L('कॉल','Call');ac.appendChild(c);
        var wm=fmtMob(x.whatsapp)||mob,w=document.createElement('a');w.className='w';w.href='https://wa.me/91'+wm;w.target='_blank';w.rel='noopener';w.innerHTML=SV.wa+'<span>WhatsApp</span>';ac.appendChild(w)}
      bd.appendChild(ac);r.appendChild(bd);body.appendChild(r)})}
  async function open(again){try{if(typeof closeVw==='function')closeVw(true)}catch(e){}css();
    var o=document.createElement('div');o.id='vw';o.setAttribute('data-lcsv','1');o.style.cssText='position:fixed;inset:0;z-index:200;background:#fbf6f5;display:flex;flex-direction:column;height:100vh;height:100dvh;overflow:hidden';
    var hd=document.createElement('div');hd.style.cssText='background:linear-gradient(120deg,#5a0810,#a3121b);color:#fff;padding:10px 12px;display:flex;align-items:center;gap:10px;box-shadow:0 2px 10px rgba(0,0,0,.15)';
    var bk=document.createElement('button');bk.type='button';bk.setAttribute('aria-label',L('वापस','Back'));bk.innerHTML=SV.back;bk.style.cssText='flex:none;width:40px;height:40px;margin:0;min-height:0;padding:0;border:0;border-radius:12px;background:rgba(255,255,255,.16);color:#fff;display:flex;align-items:center;justify-content:center';bk.onclick=function(){history.back()};hd.appendChild(bk);
    var tt=document.createElement('b');tt.style.cssText='flex:1;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';tt.textContent='My Saved Cards';hd.appendChild(tt);o.appendChild(hd);
    var sr=document.createElement('div');sr.style.cssText='padding:10px 12px 0;display:none';var inp=document.createElement('input');inp.type='search';inp.placeholder=L('नाम, बिज़नेस या नंबर से खोजें','Search by name, business or number');inp.style.cssText='width:100%;box-sizing:border-box;margin:0;padding:11px 14px;border:1.5px solid #e7c9c6;border-radius:12px;font-size:15px;background:#fff';sr.appendChild(inp);o.appendChild(sr);
    var body=document.createElement('div');body.className='lcsv-body';body.style.cssText='flex:1 1 0;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px 12px 90px';
    var ld=document.createElement('div');ld.style.cssText='text-align:center;padding:40px;color:#888';ld.textContent=L('लोड हो रहा है…','Loading…');body.appendChild(ld);o.appendChild(body);
    document.body.appendChild(o);if(!again){try{history.pushState({vw:1,lcsv:1},'')}catch(e){}}
    var list=await fetchCards();if(!document.body.contains(o))return;
    if(list==null){ld.textContent=L('सूची लोड नहीं हुई। इंटरनेट जाँचकर दोबारा खोलें।','Could not load the list. Check internet and try again.');return}
    setCount(list.length);tt.textContent='My Saved Cards ('+list.length+')';if(list.length>5)sr.style.display='block';
    inp.oninput=function(){draw(list,o)};draw(list,o)}
  /* back from a card opened from this list -> show the list again (closeVw's own popstate listener has already removed the card) */
  window.addEventListener('popstate',function(){if(!REOPEN)return;REOPEN=false;setTimeout(function(){if(!document.getElementById('vw'))open(true)},0)});
  window.LCSaved={open:function(){open()}};
  function count(){var u=uid();if(!u)return setTimeout(count,1500);fetchCards().then(function(l){if(l)setCount(l.length)})}
  function init(){row();if(!document.getElementById('pf-saved'))return setTimeout(init,800);count()}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
