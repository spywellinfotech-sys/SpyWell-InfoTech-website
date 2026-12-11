(function(){try{if(localStorage.getItem('lc_notrack')==='1')return;if(navigator.webdriver||/bot|crawl|spider|preview/i.test(navigator.userAgent))return;var h=location.hostname;if(h&&h.indexOf('livecard.in')<0)return;
var k='lc_vid',v;try{v=localStorage.getItem(k);if(!v){v=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem(k,v)}}catch(e){v='x'+Math.random().toString(36).slice(2)}
var ua=navigator.userAgent,d=/iphone|ipad/i.test(ua)?'iPhone':/android/i.test(ua)?'Android':/mobi/i.test(ua)?'मोबाइल':'कंप्यूटर';
var r=document.referrer;if(r&&r.indexOf(location.host)>-1)r='';
fetch('https://rxhanrtoaplwphmwpgqg.supabase.co/rest/v1/rpc/lc_site_hit',{method:'POST',keepalive:true,headers:{'content-type':'application/json',apikey:'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d'},body:JSON.stringify({p_path:location.pathname,p_ref:r,p_vid:v,p_dev:d,p_lang:(document.documentElement.lang||'')})}).catch(function(){})}catch(e){}})();

(function(){try{var s=document.createElement('script');s.src='/studio/lc-live.js?v=3';s.async=true;document.head.appendChild(s)}catch(e){}})();
