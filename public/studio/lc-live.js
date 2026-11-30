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
  function ping(){if(document.hidden)return;var h={'content-type':'application/json',apikey:K},t=tok();if(t)h.Authorization='Bearer '+t;
    fetch(U,{method:'POST',keepalive:true,headers:h,body:JSON.stringify({p_vid:v,p_path:where(),p_dev:d,p_app:app()})}).catch(function(){})}
  setTimeout(ping,1500);setInterval(ping,45000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)ping()});
  window.lcLivePing=ping;
}catch(e){}})();
