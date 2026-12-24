(function(){try{
  if(window.top!==window)return;
  if(!(window.Capacitor||/; wv\)/.test(navigator.userAgent)))return;
  if(location.pathname.replace(/\/+$/,'')==='/studio')return;
  history.pushState({ab:1},'');
  /* 24 Dec 2026: a page can handle the phone's back itself (admin user page, card editor): it adds a hook that returns true.
     __lcBackIgnore = one back that the page made itself (closing its own screen). Otherwise back leaves to the LiveCard home. */
  window.__lcBackHooks=window.__lcBackHooks||[];
  window.addEventListener('popstate',function(e){try{if(window.__lcBackIgnore){window.__lcBackIgnore=false;return}var H=window.__lcBackHooks;for(var i=0;i<H.length;i++)if(H[i](e)===true)return}catch(x){}location.replace('/studio/')});
}catch(e){}})();
