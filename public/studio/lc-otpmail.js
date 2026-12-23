/* LiveCard 23 Dec 2026: login / sign-up codes and links go out by Brevo (edge function lc-otp) from LiveCard <admin@livecard.in>,
   not by Supabase Auth's old Zoho mail. If lc-otp fails, the old supabase call runs, so it is never worse than before. */
(function(){var F='https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-otp',K='sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
async function call(body){var ac=window.AbortController?new AbortController():null,t=ac?setTimeout(function(){ac.abort()},20000):0;
  try{var r=await fetch(F,{method:'POST',headers:{'content-type':'application/json',apikey:K},body:JSON.stringify(body),signal:ac?ac.signal:undefined});var j={};try{j=await r.json()}catch(e){}return {st:r.status,j:j||{}}}
  catch(e){return {st:0,j:{}}}finally{if(t)clearTimeout(t)}}
var RATE={message:'rate limit: too many requests, try again after some seconds'};
window.lcOtpSend=async function(sb,email,data,redirect){var r=await call({action:'send',email:email,data:data||{},redirect:redirect||''});
  if(r.j.ok)return {error:null,via:'brevo'};
  if(r.j.code==='wait'||r.j.code==='rate')return {error:RATE};
  if(r.j.code==='bad_email')return {error:{message:'Unable to validate email address: invalid format'}};
  var o={shouldCreateUser:true,data:data||{}};if(redirect)o.emailRedirectTo=redirect;
  var x=await sb.auth.signInWithOtp({email:email,options:o});x.via='sb';return x};
window.lcRecover=async function(sb,email,redirect){var r=await call({action:'recover',email:email,redirect:redirect||''});
  if(r.j.ok)return {error:null};if(r.j.code==='wait'||r.j.code==='rate')return {error:RATE};
  return await sb.auth.resetPasswordForEmail(email,{redirectTo:redirect})};
window.lcSignup=async function(sb,email,password,data,redirect){var r=await call({action:'signup',email:email,password:password,data:data||{},redirect:redirect||''});
  if(r.j.ok)return {ok:true};if(r.j.code==='exists')return {exists:true};if(r.j.code==='wait'||r.j.code==='rate')return {error:RATE};
  if(r.j.code==='weak')return {error:{message:'Password should be at least 6 characters'}};
  var x=await sb.auth.signUp({email:email,password:password,options:{emailRedirectTo:redirect,data:data||{}}});
  if(x.error)return {error:x.error};if(x.data.user&&x.data.user.identities&&!x.data.user.identities.length)return {exists:true};return {ok:true,session:x.data.session}};
})();
