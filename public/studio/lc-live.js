/* LiveCard live presence: tells admin who is on which page right now */
(function(){try{
  if(window.__lcLive)return;window.__lcLive=1;
  if(localStorage.getItem('lc_notrack')==='1')return;
  if(navigator.webdriver||/bot|crawl|spider|preview/i.test(navigator.userAgent))return;
  if(location.hostname.indexOf('livecard.in')<0)return;
  var U='https://rxhanrtoaplwphmwpgqg.supabase.co/rest/v1/rpc/lc_live_ping',K='sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  var v=localStorage.getItem('lc_vid');if(!v){v=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('lc_vid',v)}
  var ua=navigator.userAgent,d=/iphone|ipad/i.test(ua)?'iPhone':/android/i.test(ua)?'Android':/mobi/i.test(ua)?'Mobile':'Computer';
  function app(){try{return !!(window.ViNative||(parent!==window&&parent.ViNative))}catch(e){return false}}
  function tok(){try{var j=JSON.parse(localStorage.getItem('spywell-studio-auth')||localStorage.getItem('sb-rxhanrtoaplwphmwpgqg-auth-token')||'null');if(j&&j.currentSession)j=j.currentSession;if(j&&j.access_token&&(!j.expires_at||j.expires_at*1000>Date.now()+5000))return j.access_token}catch(e){}return ''}
  function where(){var p=location.pathname;if(window.__lcTab)p+='#'+window.__lcTab;else if(/[?&]t=([^&]+)/.test(location.search)&&/\/studio\/view/.test(p))p+='?'+location.search.slice(1,60);return p}
  /* rough place (city/state) from a free IP lookup, once per 12h; the IP itself is not saved */
  var G=null,gsent=0;try{G=JSON.parse(localStorage.getItem('lc_geo')||'null');if(G&&!(G.t>Date.now()-432e5))G=null}catch(e){G=null}
  function geo(){if(G)return;function keep(c,r,n){if(!c&&!r&&!n)return false;G={city:c||'',region:r||'',country:n||'',t:Date.now()};try{localStorage.setItem('lc_geo',JSON.stringify(G))}catch(e){}gsent=0;ping();return true}
    function j(u){return fetch(u,{credentials:'omit'}).then(function(r){return r.ok?r.json():Promise.reject(r)})}
    j('https://get.geojs.io/v1/ip/geo.json').then(function(x){if(!keep(x.city,x.region,x.country))throw 0}).catch(function(){j('https://ipapi.co/json/').then(function(x){keep(x.city,x.region,x.country_name)}).catch(function(){})})}
  function ping(){if(document.hidden)return;var h={'content-type':'application/json',apikey:K},t=tok();if(t)h.Authorization='Bearer '+t;
    var b={p_vid:v,p_path:where(),p_dev:d,p_app:app()};if(G&&!gsent){b.p_geo={city:G.city,region:G.region,country:G.country};gsent=1}
    fetch(U,{method:'POST',keepalive:true,headers:h,body:JSON.stringify(b)}).then(function(r){return r.ok?r.json():null}).then(function(j){if(j&&j.m&&+j.m>+(localStorage.getItem('lc_vchat_seen')||0))chat(true)}).catch(function(){})}

  /* live chat with LiveCard team (opens only when the team writes first) */
  var CH=null,last=0,poll=null,B='https://rxhanrtoaplwphmwpgqg.supabase.co/rest/v1/rpc/';
  function rpc(n,b){return fetch(B+n,{method:'POST',headers:{'content-type':'application/json',apikey:K},body:JSON.stringify(b)}).then(function(r){return r.ok?r.json():Promise.reject(r)})}
  function hi(){return (localStorage.getItem('sp_lang')||'en')==='hi'}
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  var SEEN={},maxA=0,acked=0;
  /* tell the team the message was seen: chat box open on a visible screen */
  function seen(){if(!CH||CH.w.style.display==='none'||document.hidden||maxA<=acked)return;var u=maxA;acked=u;rpc('lc_vchat_ack',{p_vid:v,p_upto:u}).catch(function(){if(acked===u)acked=0})}
  function add(m){if(!CH||!m||SEEN[m.id])return;SEEN[m.id]=1;var me=!m.a;var r=el('div','row '+(me?'me':'them'));r.appendChild(el('div','b',m.b));CH.list.appendChild(r);CH.list.scrollTop=1e9;if(m.id>last)last=m.id;if(m.a&&m.id>maxA)maxA=m.id;if(m.a)try{localStorage.setItem('lc_vchat_seen',String(Math.max(m.id,+(localStorage.getItem('lc_vchat_seen')||0))))}catch(e){}}
  var busy=false;function pull(){if(busy)return;busy=true;rpc('lc_vchat_pull',{p_vid:v,p_since:last}).then(function(a){(a||[]).forEach(add);setTimeout(seen,700)}).catch(function(){}).then(function(){busy=false})}
  var CSS=':host{all:initial}*{box-sizing:border-box;margin:0;padding:0;font-family:Hind,Poppins,system-ui,-apple-system,sans-serif}'+
   '.w{position:fixed;right:12px;left:12px;bottom:14px;z-index:2147483000;max-width:380px;margin-left:auto;background:#fff;border-radius:18px;box-shadow:0 12px 40px rgba(0,0,0,.28);overflow:hidden;display:flex;flex-direction:column;max-height:62vh}'+
   '.hd{background:linear-gradient(135deg,#d4141c,#8b1a2b);color:#fff;padding:10px 12px 10px 14px;display:flex;align-items:center;gap:8px}.hd b{flex:1;font-size:15.5px;font-weight:700}'+
   '.x{flex:0 0 30px;width:30px;height:30px;border:0;border-radius:50%;background:rgba(255,255,255,.22);color:#fff;font-size:15px;line-height:30px;text-align:center;cursor:pointer}'+
   '.list{padding:8px 12px;overflow-y:auto;flex:1 1 auto;min-height:80px}.row{display:flex;margin:6px 0}.row.me{justify-content:flex-end}'+
   '.b{max-width:80%;white-space:pre-wrap;word-wrap:break-word;padding:8px 11px;border-radius:14px;font-size:14.5px;line-height:1.4}.them .b{background:#f1f5f9;color:#111;border-bottom-left-radius:4px}.me .b{background:#d4141c;color:#fff;border-bottom-right-radius:4px}'+
   '.f{display:flex;gap:6px;padding:8px;border-top:1px solid #eee;align-items:center}.in{flex:1 1 auto;min-width:0;width:auto;height:42px;border:1px solid #ddd;border-radius:12px;padding:0 10px;font-size:15px;color:#111;background:#fff;outline:none}'+
   '.s{flex:0 0 46px;width:46px;height:42px;border:0;border-radius:12px;background:#d4141c;color:#fff;font-size:17px;font-weight:700;cursor:pointer}'+
   '.bub{position:fixed;right:14px;bottom:84px;z-index:2147483000;width:56px;height:56px;border-radius:50%;border:0;background:#d4141c;color:#fff;font-size:24px;box-shadow:0 8px 24px rgba(212,20,28,.4);cursor:pointer;display:none}';
  function chat(open){
    if(!CH){var host=document.createElement('div');host.id='lc-vchat';var R=host.attachShadow?host.attachShadow({mode:'open'}):host;var st=document.createElement('style');st.textContent=CSS;R.appendChild(st);
      var w=el('div','w');var hd=el('div','hd');hd.appendChild(el('b','',hi()?'💬 LiveCard टीम':'💬 LiveCard team'));var x=el('button','x','✕');x.type='button';hd.appendChild(x);w.appendChild(hd);
      var list=el('div','list');w.appendChild(list);
      var f=el('div','f');var inp=el('input','in');inp.placeholder=hi()?'जवाब लिखें…':'Type a reply…';inp.maxLength=1000;var snd=el('button','s','➤');snd.type='button';f.appendChild(inp);f.appendChild(snd);w.appendChild(f);
      var bub=el('button','bub','💬');bub.type='button';
      function send(){var t=inp.value.trim();if(!t)return;inp.value='';snd.disabled=true;rpc('lc_vchat_reply',{p_vid:v,p_body:t}).then(function(){pull()}).catch(function(){inp.value=t}).then(function(){snd.disabled=false})}
      snd.onclick=send;inp.addEventListener('keydown',function(e){if(e.key==='Enter')send()});
      x.onclick=function(){w.style.display='none';bub.style.display='block';clearInterval(poll);poll=null};bub.onclick=function(){chat(true)};
      R.appendChild(w);R.appendChild(bub);document.body.appendChild(host);CH={w:w,list:list,bub:bub};pull()}
    if(open){CH.w.style.display='flex';CH.bub.style.display='none';pull();if(!poll)poll=setInterval(function(){if(!document.hidden)pull()},8000)}}
  window.lcVChat=chat;
  setTimeout(ping,1500);setTimeout(geo,2500);setInterval(ping,45000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden){ping();setTimeout(seen,700)}});
  window.lcLivePing=ping;
}catch(e){}})();
