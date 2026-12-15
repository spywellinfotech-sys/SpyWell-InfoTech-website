/* In the LiveCard app, open outside websites inside the app (not Chrome) */
(function(){
  function nv(){try{if(window.ViNative&&ViNative.openWeb)return ViNative}catch(e){}try{if(parent!==window&&parent.ViNative&&parent.ViNative.openWeb)return parent.ViNative}catch(e){}try{if(top.ViNative&&top.ViNative.openWeb)return top.ViNative}catch(e){}return null}
  /* links that must leave the app: social apps, WhatsApp, maps, Play Store, payments, Google sign-in. The app hands these to Android, which opens the native app (Instagram, Facebook, YouTube...) or the phone's browser. */
  var EXT=/^https?:\/\/(([a-z0-9-]+\.)*(wa\.me|whatsapp\.com|instagram\.com|instagr\.am|facebook\.com|fb\.com|fb\.me|fb\.watch|m\.me|messenger\.com|twitter\.com|x\.com|t\.co|linkedin\.com|lnkd\.in|t\.me|telegram\.me|telegram\.dog|threads\.net|threads\.com|snapchat\.com|pinterest\.com|pin\.it|tiktok\.com|youtube\.com|youtu\.be|g\.page|maps\.app\.goo\.gl|play\.google\.com|accounts\.google\.com|razorpay\.com)([\/?#:]|$)|maps\.google\.|(www\.)?google\.[a-z.]+\/maps|goo\.gl\/maps)/i;
  document.addEventListener('click',function(e){
    var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a||e.defaultPrevented)return;
    var u=a.href;if(!/^https?:/i.test(u)||EXT.test(u))return;
    var N=nv();if(!N)return;
    var h='';try{h=new URL(u).hostname}catch(x){return}
    if(/(^|\.)livecard\.in$/i.test(h)&&a.target!=='_blank')return;
    e.preventDefault();try{N.openWeb(u)}catch(x){location.href=u}
  },true);
})();
