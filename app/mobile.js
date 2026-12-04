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
  // M_CALENDAR_TABS_V1: 달력 홈과 하단 5개 탭 (앱 화면 전용, 원본 데이터는 읽기만 한다)
  var cal={month:'',day:'',member:'전체'};
  var TABS=[['cal','달력','M4 6h16v14H4zM4 10h16M9 3v5M15 3v5'],['overview','요약','M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z'],
    ['expense-detail','지출','M4 7l6 6 4-4 6 7M20 11v5h-5'],['bank-assets','자산','M3 7h18v12H3zM3 7l3-3h12v3M16 13h2'],['menu','전체','M4 6h16M4 12h16M4 18h16']];
  function el(tag,cls,text){ var n=document.createElement(tag); if(cls) n.className=cls; if(text!=null) n.textContent=text; return n; }
  function records(){ return (typeof dashboardData!=='undefined'&&dashboardData.transactionRecords)||[]; }
  function dayOf(r){ return String(r.date||'').slice(0,10); }
  function won(v){ return (v>0?'+':v<0?'-':'')+Math.abs(Math.round(v)).toLocaleString('ko-KR')+'원'; }
  function short(v){
    var a=Math.abs(v), t=a>=1e8?(a/1e8).toFixed(1)+'억':a>=1e6?Math.round(a/1e4).toLocaleString('ko-KR')+'만':a>=1e4?(a/1e4).toFixed(1)+'만':Math.round(a).toLocaleString('ko-KR');
    return (v<0?'-':'+')+t.replace('.0','');
  }
  function sums(rows){ var s={inc:0,exp:0}; rows.forEach(function(r){ if(r.type==='수입') s.inc+=Number(r.amount)||0; else if(r.type==='지출') s.exp+=Number(r.amount)||0; }); return s; }
  function picked(){ return records().filter(function(r){ return cal.member==='전체'||r.member===cal.member; }); }
  function months(){ var m={}; records().forEach(function(r){ var d=dayOf(r); if(d) m[d.slice(0,7)]=1; }); return Object.keys(m).sort(); }
  function lastDay(){ return records().reduce(function(a,r){ var d=dayOf(r); return d>a?d:a; },''); }
  function draw(){
    var root=document.getElementById('mCal'); if(!root) return;
    var ms=months(); root.textContent='';
    if(!ms.length){ root.appendChild(el('p','m-cal-note','표시할 거래 데이터가 없습니다.')); return; }
    if(ms.indexOf(cal.month)<0) cal.month=ms[ms.length-1];
    var idx=ms.indexOf(cal.month), rows=picked().filter(function(r){ return dayOf(r).slice(0,7)===cal.month; }), byDay={};
    rows.forEach(function(r){ (byDay[dayOf(r)]=byDay[dayOf(r)]||[]).push(r); });
    if(cal.day.slice(0,7)!==cal.month){ var keys=Object.keys(byDay).sort(); cal.day=keys.length?keys[keys.length-1]:cal.month+'-01'; }

    var head=el('div','m-cal-head');
    function move(label,aria,to){ var b=el('button','m-cal-move',label); b.type='button'; b.setAttribute('aria-label',aria); b.disabled=to===undefined; b.onclick=function(){ cal.month=to; draw(); }; return b; }
    head.appendChild(move('‹','이전 달',ms[idx-1]));
    head.appendChild(el('strong','m-cal-title',cal.month.slice(0,4)+'년 '+Number(cal.month.slice(5))+'월'));
    head.appendChild(move('›','다음 달',ms[idx+1]));
    root.appendChild(head);

    var mem=el('div','m-cal-members');
    var names=['전체']; records().forEach(function(r){ if(r.member&&names.indexOf(r.member)<0) names.push(r.member); });
    if(names.length>2) names.forEach(function(n){ var b=el('button',n===cal.member?'on':'',n); b.type='button'; b.onclick=function(){ cal.member=n; draw(); }; mem.appendChild(b); });
    root.appendChild(mem);

    var total=sums(rows), box=el('div','m-cal-sum');
    [['수입',total.inc,'inc'],['지출',total.exp,'exp'],['수입-지출',total.inc+total.exp,total.inc+total.exp<0?'exp':'inc']].forEach(function(x){
      var c=el('div'); c.appendChild(el('small','',x[0])); c.appendChild(el('b','m-money '+x[2],won(x[1]))); box.appendChild(c); });
    root.appendChild(box);

    var refund=rows.reduce(function(a,r){ return a+(r.type==='지출'&&r.amount>0?r.amount:0); },0);
    if(refund) root.appendChild(el('p','m-cal-note m-money','지출은 환급·취소 '+won(refund)+'을 차감한 값입니다. 요약 화면은 환급을 지출에 더해 '+Math.round(2*refund-total.exp).toLocaleString('ko-KR')+'원으로 표시됩니다.'));

    var grid=el('div','m-cal-grid');
    ['월','화','수','목','금','토','일'].forEach(function(w){ grid.appendChild(el('span','m-cal-week',w)); });
    var y=Number(cal.month.slice(0,4)), m=Number(cal.month.slice(5)), first=(new Date(y,m-1,1).getDay()+6)%7, last=new Date(y,m,0).getDate();
    for(var i=0;i<first;i++) grid.appendChild(el('span'));
    for(var d=1;d<=last;d++){ (function(d){
      var key=cal.month+'-'+String(d).padStart(2,'0'), s=sums(byDay[key]||[]), b=el('button','m-cal-day'+(key===cal.day?' on':''));
      b.type='button'; b.dataset.day=key; b.appendChild(el('em','',String(d)));
      if(s.inc) b.appendChild(el('span','m-money inc',short(s.inc)));
      if(s.exp) b.appendChild(el('span','m-money exp',short(s.exp)));
      b.onclick=function(){ cal.day=key; draw(); };
      grid.appendChild(b);
    })(d); }
    root.appendChild(grid);

    var list=(byDay[cal.day]||[]).slice().sort(function(a,b){ return (a.type==='이체')-(b.type==='이체')||Math.abs(b.amount)-Math.abs(a.amount); });
    var ds=sums(list), title=el('div','m-cal-daytitle');
    title.appendChild(el('strong','',Number(cal.day.slice(5,7))+'월 '+Number(cal.day.slice(8))+'일'));
    title.appendChild(el('span','m-money',(ds.inc?'수입 '+won(ds.inc)+'  ':'')+(ds.exp?'지출 '+won(ds.exp):'')));
    root.appendChild(title);
    var ul=el('ul','m-cal-list');
    list.forEach(function(r){
      var li=el('li'), left=el('div');
      left.appendChild(el('b','',(r.mainCat||'미분류')+(r.subCat&&r.subCat!=='미분류'?' · '+r.subCat:'')));
      left.appendChild(el('small','',[r.member,r.desc,r.payment].filter(Boolean).join(' | ')));
      li.appendChild(left);
      li.appendChild(el('span','m-money '+(r.type==='수입'?'inc':r.type==='지출'?'exp':'move'),(r.type==='이체'?'이체 ':r.type==='지출'&&r.amount>0?'환급 ':'')+won(Number(r.amount)||0)));
      ul.appendChild(li);
    });
    if(!list.length) ul.appendChild(el('li','m-cal-note','이 날짜에는 거래가 없습니다.'));
    root.appendChild(ul);
    root.appendChild(el('p','m-cal-note','합계는 이체를 제외한 값입니다. 데이터 기준일: '+lastDay()));
  }
  function mark(name){ var nav=document.getElementById('mTabs'); if(nav) Array.prototype.forEach.call(nav.children,function(b){ b.classList.toggle('on',b.dataset.tab===name); }); }
  function current(){ var v=document.querySelector('.sidebar .nav-item.active'); v=v&&v.dataset.view; return TABS.some(function(t){return t[0]===v;})?v:'menu'; }
  function openTab(name){
    var c=document.body.classList;
    if(name==='menu'){ var open=!c.contains('m-menu-open'); c.toggle('m-menu-open',open); mark(open?'menu':c.contains('m-cal-on')?'cal':current()); return; }
    c.remove('m-menu-open');
    if(name==='cal'){ c.add('m-cal-on'); draw(); }
    else { c.remove('m-cal-on'); var item=document.querySelector('.sidebar .nav-item[data-view="'+name+'"]'); if(item) item.click(); }
    mark(name); window.scrollTo(0,0); resize();
  }
  function tabs(){
    var content=document.querySelector('.app>.content'); if(!content||document.getElementById('mTabs')) return;
    var root=el('section'); root.id='mCal'; content.insertBefore(root,content.firstChild);
    var nav=el('nav'); nav.id='mTabs';
    TABS.forEach(function(t){
      var b=el('button'); b.type='button'; b.dataset.tab=t[0];
      var NS='http://www.w3.org/2000/svg', svg=document.createElementNS(NS,'svg'), path=document.createElementNS(NS,'path');
      svg.setAttribute('viewBox','0 0 24 24'); path.setAttribute('d',t[2]); svg.appendChild(path);
      b.appendChild(svg); b.appendChild(el('span','',t[1])); b.onclick=function(){ openTab(t[0]); }; nav.appendChild(b);
    });
    document.body.appendChild(nav);
    document.addEventListener('click',function(e){
      var item=e.target.closest&&e.target.closest('[data-view]'); if(!item||item.closest('#mTabs')) return;
      document.body.classList.remove('m-menu-open','m-cal-on'); setTimeout(function(){ mark(current()); resize(); },50);
    },true);
    openTab('cal');
  }
  setTimeout(function(){ setup(); tabs(); },500);
})();
