/* In the LiveCard app, open outside websites inside the app (not Chrome) */
(function(){
  function nv(){try{if(window.ViNative&&ViNative.openWeb)return ViNative}catch(e){}try{if(parent!==window&&parent.ViNative&&parent.ViNative.openWeb)return parent.ViNative}catch(e){}try{if(top.ViNative&&top.ViNative.openWeb)return top.ViNative}catch(e){}return null}
  var EXT=/^https?:\/\/((wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|maps\.app\.goo\.gl|play\.google\.com|youtu\.be|accounts\.google\.com|([a-z]+\.)?razorpay\.com)([\/?#]|$)|(www\.|m\.)?youtube\.com[\/?#]|maps\.google\.|(www\.)?google\.[a-z.]+\/maps)/i;
  document.addEventListener('click',function(e){
    var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a||e.defaultPrevented)return;
    var u=a.href;if(!/^https?:/i.test(u)||EXT.test(u))return;
    var N=nv();if(!N)return;
    var h='';try{h=new URL(u).hostname}catch(x){return}
    if(/(^|\.)livecard\.in$/i.test(h)&&a.target!=='_blank')return;
    e.preventDefault();try{N.openWeb(u)}catch(x){location.href=u}
  },true);
})();
