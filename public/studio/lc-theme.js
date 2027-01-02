/* LiveCard app theme: accent colour (preset or custom picker) + dark mode (saved per phone) */
(function(){
  var T={
    red:{n:'🔴 लाल',w:'#d4141c',a:'#b30e15',b:'#ef3b34'},
    blue:{n:'🔵 नीला',w:'#1d4ed8',a:'#1e3a8a',b:'#3b82f6'},
    green:{n:'🟢 हरा',w:'#0f8a4f',a:'#065f46',b:'#10b981'},
    purple:{n:'🟣 बैंगनी',w:'#7c3aed',a:'#4c1d95',b:'#a855f7'},
    orange:{n:'🟠 नारंगी',w:'#ea580c',a:'#9a3412',b:'#f97316'},
    black:{n:'⚫ काला',w:'#1f2937',a:'#0b0f17',b:'#374151'},
    pink:{n:'🩷 गुलाबी',w:'#db2777',a:'#9d174d',b:'#ec4899'},
    teal:{n:'🩵 फ़िरोज़ी',w:'#0d9488',a:'#115e59',b:'#14b8a6'},
    brown:{n:'🟤 भूरा',w:'#92400e',a:'#5c2a0a',b:'#b45309'},
    indigo:{n:'💠 गहरा नीला',w:'#4338ca',a:'#312e81',b:'#6366f1'}
  };
  function hexOk(h){return /^#[0-9a-f]{6}$/i.test(String(h||''))}
  function mix(h,to,t){var a=[1,3,5].map(function(i){return parseInt(h.substr(i,2),16)}),b=[1,3,5].map(function(i){return parseInt(to.substr(i,2),16)});
    return '#'+a.map(function(x,i){var v=Math.round(x+(b[i]-x)*t);return (v<16?'0':'')+v.toString(16)}).join('')}
  function get(){var s={c:'red',dk:0,hex:''};try{var j=JSON.parse(localStorage.getItem('lc_theme')||'null');if(j){if(T[j.c])s.c=j.c;if(j.c==='custom'&&hexOk(j.hex)){s.c='custom';s.hex=j.hex.toLowerCase()}s.dk=j.dk?1:0}}catch(e){}return s}
  var css='';
  Object.keys(T).forEach(function(k){if(k==='red')return;var t=T[k];
    css+='html[data-th='+k+']{--wine:'+t.w+'}'+
      'html[data-th='+k+'] .top{background:linear-gradient(135deg,'+t.a+','+t.b+')!important}'+
      'html[data-th='+k+'] .top button{color:'+t.w+'}'});
  /* 29 Dec 2026 (John: "Ye color change hona chahiye tha"): card buttons follow the chosen app colour on this phone */
  /* 29 Dec 2026 (John: "1 ya 2 me contrast hona chahiye"): page background gets a light tint of the app colour so the buttons stand out */
  css+='html[data-thset] body,html[data-thset]{background:var(--lc-bg)!important}'+
    'html[data-thset] .pf-share{background:linear-gradient(135deg,var(--lc-a),var(--lc-b))!important}'+
    'html[data-thset] .fl-bt{box-shadow:0 6px 16px rgba(0,0,0,.25)}';
  css+='html[data-dk="1"]{filter:invert(1) hue-rotate(180deg);background:#fff}'+
    'html[data-dk="1"] img,html[data-dk="1"] video,html[data-dk="1"] iframe,html[data-dk="1"] canvas,html[data-dk="1"] picture,html[data-dk="1"] .lc-noinv{filter:invert(1) hue-rotate(180deg)}';
  function customCss(hex){var a=mix(hex,'#000000',0.35),b=mix(hex,'#ffffff',0.2);
    return 'html[data-th=custom]{--wine:'+hex+'}html[data-th=custom] .top{background:linear-gradient(135deg,'+a+','+b+')!important}html[data-th=custom] .top button{color:'+hex+'}'}
  function apply(){var s=get(),h=document.documentElement;h.setAttribute('data-th',s.c);if(s.dk)h.setAttribute('data-dk','1');else h.removeAttribute('data-dk');
    var ab=s.c==='custom'?{a:mix(s.hex,'#000000',0.35),b:mix(s.hex,'#ffffff',0.2)}:{a:T[s.c].a,b:T[s.c].b};
    h.style.setProperty('--lc-a',ab.a);h.style.setProperty('--lc-b',ab.b);h.style.setProperty('--lc-bg',mix(ab.a,'#ffffff',0.82));
    var saved=false;try{saved=!!localStorage.getItem('lc_theme')}catch(e){}if(saved)h.setAttribute('data-thset','1');else h.removeAttribute('data-thset');
    var cs=document.getElementById('lc-theme-custom');if(!cs){cs=document.createElement('style');cs.id='lc-theme-custom';(document.head||document.documentElement).appendChild(cs)}
    cs.textContent=s.c==='custom'?customCss(s.hex):'';
    try{var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',s.dk?'#111':(s.c==='custom'?mix(s.hex,'#000000',0.35):T[s.c].a))}catch(e){}}
  var st=document.createElement('style');st.id='lc-theme-css';st.textContent=css;(document.head||document.documentElement).appendChild(st);apply();
  window.addEventListener('storage',function(e){if(e.key==='lc_theme')apply()});
  function save(s){try{localStorage.setItem('lc_theme',JSON.stringify(s))}catch(e){}apply()}
  window.LCTheme={list:T,get:get,
    set:function(c,dk){var s=get();if(c!=null&&T[c]){s.c=c;s.hex=''}if(dk!=null)s.dk=dk?1:0;save(s)},
    setCustom:function(hex){var s=get();if(!hexOk(hex))return;s.c='custom';s.hex=hex.toLowerCase();save(s)},
    open:function(){var o=document.createElement('div');o.style.cssText='position:fixed;inset:0;z-index:400;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center';
      var bx=document.createElement('div');bx.style.cssText='background:#fff;color:#1a1212;width:100%;max-width:560px;border-radius:18px 18px 0 0;padding:16px 16px 26px;box-sizing:border-box;font:16px/1.4 Hind,system-ui,sans-serif';o.appendChild(bx);
      function draw(){var s=get();bx.innerHTML='';var h=document.createElement('div');h.style.cssText='display:flex;align-items:center;margin-bottom:12px';h.innerHTML='<b style="flex:1;font-size:18px">🎨 ऐप थीम</b>';var x=document.createElement('button');x.type='button';x.textContent='✕';x.style.cssText='width:auto;min-height:0;margin:0;padding:6px 12px;border:0;border-radius:10px;background:#eee;color:#333';x.onclick=function(){o.remove()};h.appendChild(x);bx.appendChild(h);
        var l=document.createElement('div');l.textContent='रंग चुनें';l.style.cssText='font-weight:700;margin:4px 0 8px';bx.appendChild(l);
        var g=document.createElement('div');g.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);gap:10px';
        Object.keys(T).forEach(function(k){var t=T[k],b=document.createElement('button');b.type='button';b.textContent=t.n;var on=s.c===k;
          b.style.cssText='margin:0;min-height:56px;padding:6px;border-radius:14px;font-weight:800;font-size:14px;color:#fff;border:'+(on?'3px solid #ffc21a':'3px solid transparent')+';background:linear-gradient(135deg,'+t.a+','+t.b+');box-shadow:0 3px 8px rgba(0,0,0,.2)';
          if(on)b.textContent='✓ '+t.n.replace(/^\S+\s/,'');b.onclick=function(){window.LCTheme.set(k);draw()};g.appendChild(b)});bx.appendChild(g);
        /* custom colour picker (29 Dec 2026, John: "Custom color picker for app theme color") */
        var cp=document.createElement('label');var on2=s.c==='custom';var cur=on2?s.hex:'#7a0a10';
        cp.style.cssText='display:flex;align-items:center;gap:12px;margin-top:12px;padding:10px 12px;border-radius:14px;cursor:pointer;border:'+(on2?'3px solid #ffc21a':'3px solid #eee')+';background:linear-gradient(135deg,'+mix(cur,'#000000',0.35)+','+mix(cur,'#ffffff',0.2)+');color:#fff;font-weight:800;font-size:15px;box-shadow:0 3px 8px rgba(0,0,0,.2)';
        var ci=document.createElement('input');ci.type='color';ci.value=cur;ci.style.cssText='width:44px;height:44px;border:0;padding:0;background:none;cursor:pointer';
        ci.onchange=function(){window.LCTheme.setCustom(ci.value);draw()};
        var ct=document.createElement('span');ct.textContent=(on2?'✓ ':'')+'🎯 अपना रंग चुनें';ct.style.flex='1';
        cp.appendChild(ct);cp.appendChild(ci);bx.appendChild(cp);
        var d=document.createElement('div');d.style.cssText='display:flex;gap:10px;margin-top:16px';
        [[0,'☀️ लाइट'],[1,'🌙 डार्क']].forEach(function(p){var b=document.createElement('button');b.type='button';b.textContent=(s.dk===p[0]?'✓ ':'')+p[1];
          b.style.cssText='flex:1;margin:0;min-height:52px;border-radius:14px;font-weight:800;font-size:16px;border:2px solid '+(s.dk===p[0]?'#1a1212':'#ddd')+';background:'+(p[0]?'#1a1a1a':'#fff')+';color:'+(p[0]?'#fff':'#1a1212');
          b.onclick=function(){window.LCTheme.set(null,p[0]);draw()};d.appendChild(b)});bx.appendChild(d);
        var n=document.createElement('div');n.textContent='थीम इसी फ़ोन में सेव रहती है।';n.style.cssText='font-size:12px;color:#777;margin-top:10px;text-align:center';bx.appendChild(n)}
      draw();o.onclick=function(e){if(e.target===o)o.remove()};document.body.appendChild(o)}};
})();
