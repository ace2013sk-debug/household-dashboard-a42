(function(){
  var mq=matchMedia('(max-width:900px)'); if(!mq.matches) return;
  function resize(){ try{ window.dispatchEvent(new Event('resize')); }catch(e){} }
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('.sidebar .nav-item'); if(!b) return;
    setTimeout(function(){ window.scrollTo(0,0); b.scrollIntoView({inline:'center',block:'nearest'}); resize(); },80);
  },true);
  var DONUTS=['assetTotalDonut','assetDebtDonut','assetProductDonut','financialTopAssets','financialDebtChart'];
  function plain(chart){
    var o=chart.config.options, pl=o&&o.plugins; if(!pl) return;
    pl.doughnutOuterLabelPlugin=false; pl.doughnutValueLabelPlugin=false;
    o.layout={padding:10}; o.radius='92%'; o.cutout='62%';
    if(pl.doughnutCenterTextPlugin) pl.doughnutCenterTextPlugin.lineHeight=20;
  }
  function list(chart){
    var box=chart.canvas.closest('.chart-box'); if(!box) return;
    var ul=box.parentNode.querySelector(':scope > .m-donut-list');
    if(!ul){ ul=document.createElement('ul'); ul.className='m-donut-list'; box.parentNode.insertBefore(ul,box.nextSibling); }
    var d=chart.data.datasets[0]||{}, v=d.actualValues||d.data||[];
    var sum=v.reduce(function(a,x){return a+Math.abs(Number(x)||0)},0);
    ul.textContent='';
    (chart.data.labels||[]).forEach(function(name,i){
      var li=document.createElement('li'), dot=document.createElement('i'), n=document.createElement('span'), amt=document.createElement('b');
      dot.style.background=[].concat(d.backgroundColor)[i%[].concat(d.backgroundColor).length];
      n.textContent=name;
      amt.textContent=(typeof fmtMoney==='function'?fmtMoney(Number(v[i])||0):Math.round(v[i]).toLocaleString())+(sum?' · '+(Math.abs(v[i])/sum*100).toFixed(1)+'%':'');
      li.appendChild(dot); li.appendChild(n); li.appendChild(amt); ul.appendChild(li);
    });
  }
  function donuts(){
    if(!window.Chart) return;
    Chart.register({id:'mDonutList',
      beforeInit:function(c){ if(DONUTS.indexOf(c.canvas.id)>=0) plain(c); },
      afterUpdate:function(c){ if(DONUTS.indexOf(c.canvas.id)>=0) list(c); }});
    Object.keys(Chart.instances).forEach(function(k){ var c=Chart.instances[k]; if(DONUTS.indexOf(c.canvas.id)>=0){ plain(c); c.update(); } });
  }
  function setup(){
    var bar=document.getElementById('globalPeriodBar');
    if(bar&&!document.getElementById('mPeriodToggle')){
      var t=document.createElement('button'); t.type='button'; t.id='mPeriodToggle';
      function label(){ t.textContent=document.body.classList.contains('m-period-closed')?'기간·대상 선택 ▼':'기간·대상 접기 ▲'; }
      function sync(){ t.hidden=bar.hidden; }
      document.body.classList.add('m-period-closed'); label(); sync();
      t.addEventListener('click',function(){ document.body.classList.toggle('m-period-closed'); label(); resize(); });
      bar.parentNode.insertBefore(t,bar);
      new MutationObserver(sync).observe(bar,{attributes:true,attributeFilter:['hidden']});
    }
    donuts();
    resize();
  }
  setTimeout(setup,500);
})();
