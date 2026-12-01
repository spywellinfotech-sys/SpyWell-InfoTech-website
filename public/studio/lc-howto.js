/* LiveCard: "how to make a card" video (YouTube Short) in a full-screen player. window.lcHowTo() */
(function(){
  var ID='IvFMelCZVlo';window.LC_HOWTO_ID=ID;
  window.lcHowTo=function(){
    if(document.getElementById('lc-howto'))return;
    var o=document.createElement('div');o.id='lc-howto';o.style.cssText='position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px';
    var x=document.createElement('button');x.type='button';x.textContent='✕';x.setAttribute('aria-label','Close');x.style.cssText='position:absolute;top:12px;right:12px;width:44px;height:44px;min-height:0;margin:0;padding:0;border:0;border-radius:50%;background:#fff;color:#111;font-size:22px;font-weight:800;z-index:2';
    var h=Math.min(window.innerHeight-90,(window.innerWidth-24)*16/9),w=h*9/16;
    var f=document.createElement('iframe');f.src='https://www.youtube.com/embed/'+ID+'?autoplay=1&playsinline=1&rel=0&modestbranding=1';f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;
    f.style.cssText='width:'+Math.floor(w)+'px;height:'+Math.floor(h)+'px;border:0;border-radius:14px;background:#000';
    var a=document.createElement('a');a.href='https://youtube.com/shorts/'+ID;a.target='_blank';a.rel='noopener';a.textContent='▶ YouTube';a.style.cssText='margin-top:10px;color:#fff;font-weight:700;font-size:14px;opacity:.85';
    function close(){try{o.remove()}catch(e){}}
    x.onclick=close;o.onclick=function(e){if(e.target===o)close()};
    o.appendChild(x);o.appendChild(f);o.appendChild(a);document.body.appendChild(o);
  };
})();
