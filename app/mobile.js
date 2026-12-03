(function(){
  var mq=matchMedia('(max-width:900px)'); if(!mq.matches) return;
  function resize(){ try{ window.dispatchEvent(new Event('resize')); }catch(e){} }
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('.sidebar .nav-item'); if(!b) return;
    setTimeout(function(){ window.scrollTo(0,0); b.scrollIntoView({inline:'center',block:'nearest'}); resize(); },80);
  },true);
  setTimeout(resize,500);
})();
