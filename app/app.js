// 2번 가계부(../index.html)를 읽어 휴대폰 화면 설정을 덧붙여 보여 준다. 원본은 바꾸지 않는다.
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var SOURCE='../index.html', CACHE='ledger-data-v1';
var CSP="<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; connect-src data: blob:; frame-src 'self' data: blob: https://www.youtube.com\">";
function text(u,opt){return fetch(u,opt).then(function(r){if(!r.ok)throw new Error(r.status);return r.text()})}
function latest(){
  return fetch(SOURCE,{cache:'no-cache'}).then(function(r){
    if(!r.ok)throw new Error(r.status);
    var copy=r.clone();
    return r.text().then(function(t){
      if(window.caches)caches.open(CACHE).then(function(c){return c.put(SOURCE,copy)}).catch(function(){});
      return {t:t,offline:false}})
  }).catch(function(){
    return caches.open(CACHE).then(function(c){return c.match(SOURCE)}).then(function(r){
      if(!r)throw new Error('none');
      return r.text().then(function(t){return {t:t,offline:true}})})
  });
}
function load(){
  $('retry').hidden=true;$('home').hidden=false;$('app').hidden=true;$('msg').textContent='가계부를 불러오는 중입니다…';
  Promise.all([latest(),text('mobile.css'),text('mobile.js')]).then(function(a){
    var src=a[0].t,h=src.indexOf('<head>')+6,i=src.lastIndexOf('</body>');
    var add='<style id="m-css">'+a[1]+'</style><script id="m-js">'+a[2]+'<\/script>';
    var url=URL.createObjectURL(new Blob([src.slice(0,h),CSP,src.slice(h,i),add,src.slice(i)],{type:'text/html;charset=utf-8'}));
    var old=$('frame').dataset.url;if(old)URL.revokeObjectURL(old);
    $('frame').dataset.url=url;$('frame').src=url;
    $('state').textContent=a[0].offline?'오프라인 저장본':'';
    $('home').hidden=true;$('app').hidden=false;
  }).catch(function(){$('msg').textContent='불러오지 못했습니다. 인터넷 연결을 확인해 주세요.';$('retry').hidden=false});
}
$('retry').onclick=load;$('reload').onclick=load;
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('sw.js');
  navigator.serviceWorker.ready.then(load,load);
}else load();
})();
