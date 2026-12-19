'use strict';
const START = '2026-12-19';
const BIN = 'https://api.npoint.io/bd3c0b2a8b3d43167818';
const K = 'busuu_v3';
const NAMES = ['عبد الرحمن', 'محمد'];
const DAYNAME = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const MONTH = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const app = document.getElementById('app');
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function norm(s){ return String(s==null?'':s).toLowerCase().replace(/[\u2018\u2019\u02bc]/g,"'").replace(/[.,!?;:"\u061f()\[\]]/g,' ').replace(/\s+/g,' ').trim(); }
function ymd(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function todayYmd(){ return ymd(new Date()); }
function shuffle(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=a[i];a[i]=a[j];a[j]=t;} return a; }
function dayDate(i){
const d = new Date(START+'T00:00:00'); let n=0;
for(;;){
if(d.getDay()!==5){ if(n===i) return new Date(d); n++; }
d.setDate(d.getDate()+1);
}
}
function fmtDate(d){ return DAYNAME[d.getDay()]+' '+d.getDate()+' '+MONTH[d.getMonth()]; }
function isUnlocked(i){ return todayYmd() >= ymd(dayDate(i)); }
function nextFriday(){
const d=new Date(); d.setHours(0,0,0,0);
const add=(5-d.getDay()+7)%7;
d.setDate(d.getDate()+add);
return d;
}
function lastFridayBack(){ const d=nextFriday(); d.setDate(d.getDate()-7); return d; }
function relTime(ts){
if(!ts) return 'لسه مادخلش';
const diff=Date.now()-ts, m=Math.round(diff/60000);
if(m<2) return 'دلوقتي';
if(m<60) return 'منذ '+m+' دقيقة';
const h=Math.round(m/60);
if(h<24) return 'منذ '+h+' ساعة';
const days=Math.round(h/24);
if(days===1) return 'امبارح';
if(days<7) return 'منذ '+days+' أيام';
const d=new Date(ts);
return d.getDate()+' '+MONTH[d.getMonth()];
}
function clock(ts){ const d=new Date(ts); let h=d.getHours(); const mm=String(d.getMinutes()).padStart(2,'0'); const ap=h<12?'ص':'م'; h=h%12; if(h===0)h=12; return h+':'+mm+' '+ap; }
let S = load();
function load(){
let s={me:null,upd:0,seen:0,days:{},tests:[],other:null,meet:null};
try{ const r=JSON.parse(localStorage.getItem(K)||'null'); if(r&&typeof r==='object') s=Object.assign(s,r); }catch(e){}
return s;
}
function persist(){ try{ localStorage.setItem(K, JSON.stringify(S)); }catch(e){} }
function touch(){ S.upd=Date.now(); S.seen=Date.now(); persist(); schedulePush(); }
function rec(di){
if(!S.days[di]) S.days[di]={ex:{pos:0,ans:{},right:0,done:false,at:0},chat:{pos:0,done:{},at:0}};
const r=S.days[di];
if(!r.ex) r.ex={pos:0,ans:{},right:0,done:false,at:0};
if(!r.chat) r.chat={pos:0,done:{},at:0};
return r;
}
function exTotal(di){ return DAYS[di].qs.length; }
function chatTotal(di){ return CHAT[di].qs.length; }
function ansCount(di){ const t=exTotal(di), a=rec(di).ex.ans||{}; let n=0; Object.keys(a).forEach(k=>{ if(+k<t) n++; }); return n; }
function ansOk(di){ const t=exTotal(di), a=rec(di).ex.ans||{}; let n=0; Object.keys(a).forEach(k=>{ if(+k<t&&a[k]&&a[k].ok) n++; }); return n; }
function exAnswered(di){ return ansCount(di); }
function chatDoneCount(di){ const t=chatTotal(di), d=rec(di).chat.done||{}; let n=0; Object.keys(d).forEach(k=>{ if(+k<t) n++; }); return n; }
function exPct(di){ const t=exTotal(di); if(!t) return 0; return Math.max(0,Math.min(100,Math.round(ansOk(di)/t*100))); }
function dayDone(di){ const t=exTotal(di); return t? ansCount(di)>=t : false; }
function dayState(di){
if(!isUnlocked(di)) return 'locked';
if(dayDone(di)) return 'done';
if(exAnswered(di)>0 || chatDoneCount(di)>0) return 'prog';
return 'open';
}
function otherDay(di){
const o=S.other; if(!o||!o.days||!o.days[di]) return null;
const d=o.days[di]; if(!d||!d.ex) return null;
const t=exTotal(di), a=d.ex.ans||{}; let ok=0, answered=0; Object.keys(a).forEach(k=>{ if(+k<t){ answered++; if(a[k]&&a[k].ok) ok++; } });
return {answered, total:t, ok, done:answered>=t, pct:t?Math.max(0,Math.min(100,Math.round(ok/t*100))):0, at:d.ex.at||0};
}
let syncState='...';
let ready=false;
let pushInFlight=false;
function tsOf(v){ return (typeof v==='number'&&isFinite(v))?v:0; }
function mergeAns(a,b){
const out={};
const keys=new Set(Object.keys(a||{}).concat(Object.keys(b||{})));
keys.forEach(k=>{
const A=(a||{})[k], B=(b||{})[k];
if(!A){ out[k]=B; return; }
if(!B){ out[k]=A; return; }
const ta=tsOf(A.t), tb=tsOf(B.t);
if(tb>ta) out[k]=B;
else if(ta>tb) out[k]=A;
else out[k]=(A.ok?A:B);
});
return out;
}
function mergeDay(x,y,di){
x=x||{}; y=y||{};
const xe=x.ex||{}, ye=y.ex||{};
const ans=mergeAns(xe.ans,ye.ans);
let ok=0; Object.keys(ans).forEach(k=>{ if(ans[k]&&ans[k].ok) ok++; });
const total=(DAYS&&DAYS[di])?exTotal(di):0;
const ex={ans:ans, right:ok, at:Math.max(tsOf(xe.at),tsOf(ye.at)),
pos:(tsOf(ye.at)>tsOf(xe.at)?(ye.pos||0):(xe.pos||0)),
done: total? (Object.keys(ans).filter(k=>+k<total).length>=total) : !!(xe.done||ye.done)};
const xc=x.chat||{}, yc=y.chat||{};
const done=Object.assign({},xc.done||{},yc.done||{});
const chat={done:done, at:Math.max(tsOf(xc.at),tsOf(yc.at)),
pos:(tsOf(yc.at)>tsOf(xc.at)?(yc.pos||0):(xc.pos||0))};
return {ex:ex, chat:chat};
}
function mergeDays(a,b){
const out={};
const keys=new Set(Object.keys(a||{}).concat(Object.keys(b||{})));
keys.forEach(k=>{ out[k]=mergeDay((a||{})[k],(b||{})[k],parseInt(k,10)); });
return out;
}
function mergeTests(a,b){
const all=(a||[]).concat(b||[]);
const seen={}, out=[];
all.forEach(t=>{ if(!t) return; const k=JSON.stringify([t.at||0,t.scopeLabel||'',t.pct]); if(!seen[k]){ seen[k]=1; out.push(t); } });
out.sort((p,q)=>tsOf(p.at)-tsOf(q.at));
return out;
}
function mergePeople(x,y){
x=x||{}; y=y||{};
return {
name: x.name||y.name,
upd: Math.max(tsOf(x.upd),tsOf(y.upd)),
seen: Math.max(tsOf(x.seen),tsOf(y.seen)),
days: mergeDays(x.days,y.days),
tests: mergeTests(x.tests,y.tests)
};
}
function mergeMeet(x,y){
x=x||{}; y=y||{};
const out={};
out.when = (tsOf(y.tWhen)>tsOf(x.tWhen))? y.when : (x.when!==undefined? x.when : y.when);
out.place= (tsOf(y.tPlace)>tsOf(x.tPlace))? y.place : (x.place!==undefined? x.place : y.place);
out.tWhen=Math.max(tsOf(x.tWhen),tsOf(y.tWhen));
out.tPlace=Math.max(tsOf(x.tPlace),tsOf(y.tPlace));
const p=Object.assign({},x.present||{},y.present||{});
Object.keys(p).forEach(k=>{ p[k]=Math.max(tsOf((x.present||{})[k]),tsOf((y.present||{})[k]),1); });
out.present=p;
const rx=x.result, ry=y.result;
if(rx&&ry){ const takeY=tsOf(ry.at)>=tsOf(rx.at); out.result=takeY?ry:rx; out.resultFor=takeY?y.resultFor:x.resultFor; }
else { out.result=rx||ry; out.resultFor=rx?x.resultFor:y.resultFor; }
out.upd=Math.max(tsOf(x.upd),tsOf(y.upd));
return out;
}
function myDoc(){
return {name:NAMES[S.me==null?0:S.me], upd:S.upd, seen:S.seen, days:S.days, tests:S.tests};
}
function mergeDoc(doc){
if(!doc||typeof doc!=='object') return;
const me=S.me;
if(doc.people){
if(me!=null && doc.people[me]){
const m=mergePeople(myDoc(), doc.people[me]);
S.days=m.days; S.tests=m.tests; S.upd=m.upd;
persist();
}
const oi=(me==null?1:(1-me));
if(doc.people[oi]){
S.other=mergePeople(S.other||{}, doc.people[oi]);
persist();
}
}
if(doc.meet){ S.meet=mergeMeet(S.meet, doc.meet); persist(); }
if(doc.backup){ S.backup=doc.backup; }
}
async function pull(quiet){
try{
const r=await fetch(BIN+'?t='+Date.now(),{cache:'no-store'});
if(!r.ok) throw new Error('http '+r.status);
const doc=await r.json();
mergeDoc(doc);
syncState='synced';
if(!quiet) render();
return true;
}catch(e){ syncState='offline'; if(!quiet) render(); return false; }
}
let pushTimer=null, dirty=false;
function schedulePush(){
dirty=true;
clearTimeout(pushTimer);
pushTimer=setTimeout(()=>push(), 5000);
}
function localBackup(){
try{
const day=todayYmd();
const prev=JSON.parse(localStorage.getItem(K+'_bak')||'null');
if(!prev || prev.day!==day){
localStorage.setItem(K+'_bak', JSON.stringify({day:day, at:Date.now(), me:S.me, days:S.days, tests:S.tests}));
}
}catch(e){}
}
async function push(){
if(S.me==null || !ready) return;
if(pushInFlight){ dirty=true; return; }
clearTimeout(pushTimer);
pushInFlight=true;
try{
localBackup();
const r=await fetch(BIN+'?t='+Date.now(),{cache:'no-store'});
const doc=(r.ok? await r.json():{})||{};
doc.v=1; doc.people=doc.people||{};
const day=todayYmd();
if(!doc.backup || doc.backup.day!==day){
doc.backup={day:day, at:Date.now(), people:JSON.parse(JSON.stringify(doc.people))};
}
if(doc.people[S.me]){
const m=mergePeople(myDoc(), doc.people[S.me]);
S.days=m.days; S.tests=m.tests; S.upd=Math.max(tsOf(S.upd),tsOf(m.upd));
persist();
}
doc.people[S.me]=myDoc();
S.meet=mergeMeet(S.meet||{}, doc.meet||{});
doc.meet=S.meet;
const w=await fetch(BIN,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(doc)});
if(!w.ok) throw new Error('http '+w.status);
syncState='synced'; dirty=false;
}catch(e){ syncState='offline'; }
pushInFlight=false;
const el=document.getElementById('sync');
if(el) el.innerHTML=syncChip();
}
function syncChip(){
const map={synced:['#14795a','متزامن ✓'],offline:['#a9661f','مش متزامن — التقدم محفوظ على الموبايل'],'...':['#6f7772','بيزامن…']};
const c=map[syncState]||map['...'];
return '<span class="syncchip" style="color:'+c[0]+';border-color:'+c[0]+'33;background:'+c[0]+'12">'+c[1]+'</span>';
}
let view={name:'home'};
function go(v){ view=v; render(); window.scrollTo(0,0); }
function render(){
if(S.me==null){ renderWho(); return; }
S.seen=Date.now();
if(view.name==='home') renderHome();
else if(view.name==='day') renderDay();
else if(view.name==='res') renderRes();
else if(view.name==='review') renderReview();
else if(view.name==='test') renderTest();
}
function renderWho(){
app.innerHTML =
'<header class="hero"><span class="badge">Busuu · English A1</span><h1>موقع بوسو</h1>'+
'<p class="lede">كل واحد فيكم بيحل أيامه لوحده في أي وقت. اختار اسمك مرة واحدة وبس.</p></header>'+
'<div class="who">'+
'<div class="whotitle">إنت مين؟</div>'+
'<div class="whobtns">'+
NAMES.map((n,i)=>'<button class="btn whobtn" data-act="who" data-i="'+i+'">'+esc(n)+'</button>').join('')+
'</div>'+
'<p class="whonote">الاختيار بيتحفظ على الموبايل ده، وتقدر تغيّره في أي وقت.</p>'+
'</div>';
}
function renderHome(){
const me=S.me, other=S.other;
const myDone=DAYS.filter((_,i)=>dayDone(i)).length;
const myPcts=DAYS.map((_,i)=>dayDone(i)?exPct(i):null).filter(x=>x!=null);
const myAvg=myPcts.length?Math.round(myPcts.reduce((a,b)=>a+b,0)/myPcts.length):0;
let oDone=0,oPcts=[];
if(other&&other.days){ DAYS.forEach((_,i)=>{ const d=other.days[i]; if(d&&d.ex){ const a=d.ex.ans||{}; const t=exTotal(i); let answered=0, ok=0; Object.keys(a).forEach(k=>{ if(+k<t){ answered++; if(a[k]&&a[k].ok) ok++; } }); if(t && answered>=t){ oDone++; oPcts.push(Math.max(0,Math.min(100,Math.round(ok/t*100)))); } } }); }
const oAvg=oPcts.length?Math.round(oPcts.reduce((a,b)=>a+b,0)/oPcts.length):0;
const late=[];
DAYS.forEach((_,i)=>{ if(isUnlocked(i) && !dayDone(i) && ymd(dayDate(i)) < todayYmd()) late.push(i); });
let daysHtml='';
DAYS.forEach((d,i)=>{
const st=dayState(i), dt=dayDate(i), od=otherDay(i);
let cls='dcard '+st;
let statusTxt='', meta='';
if(st==='locked'){ statusTxt='مقفول'; meta='يفتح '+fmtDate(dt); }
else if(st==='done'){ statusTxt='خلصت ✓ '+exPct(i)+'%'; meta=chatDoneCount(i)+'/'+chatTotal(i)+' سؤال محادثة'; }
else if(st==='prog'){ statusTxt='جاري — '+exAnswered(i)+'/'+exTotal(i); meta=chatDoneCount(i)+'/'+chatTotal(i)+' سؤال محادثة'; }
else { statusTxt='مفتوح'; meta=exTotal(i)+' تمرين · '+chatTotal(i)+' سؤال'; }
let otherTxt='';
if(st==='locked') otherTxt='';
else if(od) otherTxt = od.done? (NAMES[1-me]+' ✓ '+od.pct+'%') : (NAMES[1-me]+' بدأ '+od.answered+'/'+od.total);
else otherTxt = NAMES[1-me]+': لسه';
daysHtml +=
'<button class="dcard '+st+'" data-act="day" data-i="'+i+'" '+(st==='locked'?'disabled':'')+'>'+
'<span class="dnum">'+(i+1)+'</span>'+
'<span class="dmain">'+
'<span class="dtitle">'+esc(d.title.replace(/^Chapter (\d+): /,'شابتر $1 · '))+'</span>'+
'<span class="ddate">'+fmtDate(dt)+'</span>'+
'<span class="dmeta">'+meta+'</span>'+
'</span>'+
'<span class="dside">'+
'<span class="dstate">'+statusTxt+'</span>'+
'<span class="dother">'+otherTxt+'</span>'+
'</span>'+
'</button>';
});
const meet=meetInfo();
app.innerHTML =
'<header class="hero"><span class="badge">Busuu · English A1</span><h1>موقع بوسو</h1>'+
'<div class="syncrow" id="sync">'+syncChip()+'</div>'+
'</header>'+
'<section class="pcards">'+
pcard(NAMES[me], myDone, myAvg, S.seen, true)+
pcard(NAMES[1-me], oDone, oAvg, other?other.seen:0, false)+
'</section>'+
(late.length?
'<section class="late">'+
'<div class="lateh">متأخراتك <span>'+late.length+'</span></div>'+
late.map(i=>'<button class="lateitem" data-act="day" data-i="'+i+'">يوم '+(i+1)+' · '+esc(DAYS[i].title.replace(/^Chapter (\d+): /,'شابتر $1 · '))+' <b>احله</b></button>').join('')+
'</section>':'' )+
'<section class="days">'+daysHtml+'</section>'+
'<section class="meetcard" data-act="review">'+
'<div class="meeth">مراجعة الجمعة <span>'+meet.whenLabel+'</span></div>'+
'<div class="meetb">'+meet.line+'</div>'+
'<div class="meetgo">افتح صفحة المراجعة ←</div>'+
'</section>'+
'<section class="testcard"><button class="btn" data-act="test">اختبار لوحدك</button><span class="testnote">١٥ سؤال من الأيام اللي اتفتحت</span></section>'+
'<div class="foot">الأسئلة من دروس Busuu · التقدم بيتزامن بين الأجهزة · <a href="#" data-act="switch">تبديل الاسم</a></div>';
document.getElementById('sync').innerHTML=syncChip();
}
function pcard(name,done,avg,seen,isMe){
return '<div class="pcard'+(isMe?' me':'')+'">'+
'<div class="pname">'+esc(name)+(isMe?' <span class="you">إنت</span>':'')+'</div>'+
'<div class="pstat"><b>'+done+'</b> من '+DAYS.length+' أيام</div>'+
'<div class="pstat2">متوسط النتيجة '+(avg?avg+'%':'—')+'</div>'+
'<div class="pseen">آخر دخول: '+relTime(seen)+'</div>'+
'</div>';
}
function meetInfo(){
const f=nextFriday();
const m=S.meet||{};
const whenLabel=fmtDate(f);
let line;
if(m.when||m.place){
line='<b>'+esc(m.when||'الوقت يتفقوا عليه')+'</b>'+(m.place?' · '+esc(m.place):'');
} else line='الوقت يتفقوا عليه — افتح الصفحة وحدده';
return {whenLabel, line};
}
let tab='ex';
function renderDay(){
const di=view.di;
const d=DAYS[di], c=CHAT[di];
const r=rec(di);
const st=dayState(di);
const total = tab==='ex'? d.qs.length : c.qs.length;
const pos = tab==='ex'? Math.min(r.ex.pos||0, total-1) : Math.min(r.chat.pos||0, total-1);
const doneCount = tab==='ex'? exAnswered(di) : chatDoneCount(di);
let body='';
if(tab==='ex') body = exCard(di,pos);
else body = chatCard(di,pos);
app.innerHTML =
'<div class="topbar">'+
'<button class="back" data-act="home">→</button>'+
'<div class="ttl"><div class="t1">يوم '+(di+1)+' · '+esc(d.title.replace(/^Chapter (\d+): /,'شابتر $1 · '))+'</div><div class="t2">'+fmtDate(dayDate(di))+'</div></div>'+
'<div class="syncrow" id="sync">'+syncChip()+'</div>'+
'</div>'+
'<div class="tabs"><span class="ind"></span>'+
'<button data-act="tab" data-t="ex" class="'+(tab==='ex'?'on':'')+'">التمارين<span class="cnt2">'+d.qs.length+'</span></button>'+
'<button data-act="tab" data-t="chat" class="'+(tab==='chat'?'on':'')+'">أسئلة المحادثة<span class="cnt2">'+c.qs.length+'</span></button>'+
'</div>'+
'<div class="pbar"><i style="width:'+Math.round(doneCount/total*100)+'%"></i></div>'+
'<div class="ptext">'+doneCount+' من '+total+' خلصت</div>'+
body;
document.getElementById('sync').innerHTML=syncChip();
}
function exCard(di,pos){
const q=DAYS[di].qs[pos];
const r=rec(di).ex;
const saved=r.ans[pos];
let inner='';
const prompt='<div class="prompt">'+esc(q.p||'')+'</div>';
if(q.t==='mcq'){
const opts=q.opts.map((o,k)=>{
let cls='opt';
if(saved){ if(norm(o)===norm(q.a)) cls+=' ok'; else if(saved.v===k) cls+=' bad'; }
return '<button class="'+cls+'" dir="ltr" data-act="ans" data-k="'+k+'" '+(saved?'disabled':'')+'>'+esc(o)+'</button>';
}).join('');
inner=prompt+(q.text?'<div class="qtext" dir="ltr">'+esc(q.text).replace(/_____/g,'<span class="blank"></span>')+'</div>':'')+
(q.passage?'<div class="passage" dir="ltr">'+esc(q.passage)+'</div>':'')+
'<div class="optlist">'+opts+'</div>';
} else if(q.t==='fill'){
inner=prompt+'<div class="qtext" dir="ltr">'+esc(q.text).replace(/_____/g,'<span class="blank"></span>')+'</div>'+
(saved?'':'<div class="fillrow"><input class="fill" dir="ltr" id="fillin" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="اكتب الكلمة"><button class="btn" data-act="fillok">تحقق</button></div>');
if(saved){
inner+='<div class="fb '+(saved.ok?'good':'bad')+'">'+(saved.ok?'صح ✓':'الإجابة الصح: '+esc(q.a.join(' / ')))+'</div>';
}
} else if(q.t==='order'){
const words=shuffle(q.words);
inner=prompt+'<div class="orderzone" id="orderzone"><div class="built" id="built"></div><div class="pool">'+
words.map((w,k)=>'<button class="chip2" dir="ltr" data-act="word" data-w="'+k+'">'+esc(w)+'</button>').join('')+
'</div></div>';
if(saved){
inner+='<div class="fb '+(saved.ok?'good':'bad')+'">'+(saved.ok?'صح ✓':'الصح: '+esc(q.answer))+'</div>';
} else {
inner+='<div class="rowbtns"><button class="btn ghost" data-act="orderclear">مسح</button><button class="btn" data-act="orderok">تحقق</button></div>';
}
} else if(q.t==='match'){
inner=prompt+'<div class="matchwrap"><div class="mcol">'+
q.pairs.map((p,k)=>'<button class="mitem l" dir="ltr" data-act="ml" data-k="'+k+'" '+(saved?'disabled':'')+'>'+esc(p[0])+'</button>').join('')+
'</div><div class="mcol">'+
shuffle(q.pairs.map((p,k)=>k)).map(k=>'<button class="mitem r" dir="ltr" data-act="mr" data-k="'+k+'" '+(saved?'disabled':'')+'>'+esc(q.pairs[k][1])+'</button>').join('')+
'</div></div>';
if(saved) inner+='<div class="fb '+(saved.ok?'good':'bad')+'">'+(saved.ok?'صح ✓':'فيه غلط — الصح: '+esc(q.pairs.map(p=>p[0]+' → '+p[1]).join('، ')))+'</div>';
}
if(saved && q.note) inner+='<div class="note">'+esc(q.note)+'</div>';
const last = pos>=DAYS[di].qs.length-1;
return '<div class="card qcard">'+
'<div class="qhead"><span class="qnum">'+(pos+1)+' / '+DAYS[di].qs.length+'</span></div>'+
inner+
'<div class="actions">'+
(pos>0?'<button class="btn ghost" data-act="prev">السابق</button>':'')+
(saved?'<button class="btn" data-act="next">'+(last?'خلصت اليوم':'اللي بعده')+'</button>':'')+
'</div>'+
'</div>';
}
let matchPick=null;
function chatCard(di,pos){
const q=CHAT[di].qs[pos];
const r=rec(di).chat;
const isDone=!!r.done[pos];
let inner='<div class="prompt">'+esc(q.q)+'</div>';
if(q.en) inner+='<div class="enline en" dir="ltr">'+esc(q.en)+'</div>';
if(q.dlg) inner+='<div class="dlgbox">'+q.dlg.map(l=>'<div class="dline '+(l.s==='me'?'me':'p')+'" dir="ltr">'+esc(l.t)+'</div>').join('')+'</div>';
if(q.opts) inner+='<div class="optlist">'+q.opts.map(o=>'<div class="opt static" dir="ltr">'+esc(o)+'</div>').join('')+'</div>';
inner+='<div class="reveal"><button class="btn ghost" data-act="reveal">شوف الإجابة</button><div class="keybox" id="keybox" hidden><div class="kh">الإجابة</div><div class="kbody">'+esc(q.key||'')+'</div></div></div>';
const last=pos>=CHAT[di].qs.length-1;
return '<div class="card qcard">'+
'<div class="qhead"><span class="qnum">'+(pos+1)+' / '+CHAT[di].qs.length+'</span></div>'+
inner+
'<div class="actions">'+
(pos>0?'<button class="btn ghost" data-act="prev">السابق</button>':'')+
(isDone?'<button class="btn" data-act="next">'+(last?'خلصت اليوم':'اللي بعده')+'</button>':'<button class="btn" data-act="chatdone">خلصت السؤال ✓</button>')+
'</div>'+
'</div>';
}
function saveEx(di,pos,ok,val){
const r=rec(di);
r.ex.ans[pos]={ok:ok?1:0,v:val,t:Date.now()};
r.ex.at=Date.now();
r.ex.pos=pos;
if(Object.keys(r.ex.ans).length>=exTotal(di) && !r.ex.done){ r.ex.done=true; }
touch();
}
function renderRes(){
const di=view.di;
const pct=exPct(di), r=rec(di).ex;
let ok=ansOk(di);
const od=otherDay(di);
const nextDi = di+1<DAYS.length? di+1 : null;
app.innerHTML =
'<div class="topbar"><button class="back" data-act="home">→</button><div class="ttl"><div class="t1">نتيجة يوم '+(di+1)+'</div><div class="t2">'+fmtDate(dayDate(di))+'</div></div></div>'+
'<div class="card rescard">'+
'<div class="ring" style="--p:'+pct+'"><span>'+pct+'%</span></div>'+
'<div class="resline">'+ok+' صح من '+exTotal(di)+' تمرين</div>'+
'<div class="resline2">أسئلة المحادثة: '+chatDoneCount(di)+' من '+chatTotal(di)+'</div>'+
'</div>'+
'<div class="card cmpcard">'+
'<div class="cmph">مقارنة اليوم</div>'+
'<div class="cmprow"><span>'+esc(NAMES[S.me])+'</span><b>'+pct+'%</b></div>'+
'<div class="cmprow other"><span>محمد</span><b>'+(od?(od.done?od.pct+'%':'لسه ماخلصش — '+od.answered+'/'+od.total):'لسه مابدأش')+'</b></div>'+
'</div>'+
'<div class="actions">'+
(nextDi!=null?'<button class="btn" data-act="day" data-i="'+nextDi+'">اليوم اللي بعده</button>':'')+
'<button class="btn ghost" data-act="home">ارجع للرئيسية</button>'+
'</div>';
}
function coveredDays(){
const out=[]; const t=new Date(); t.setHours(0,0,0,0);
const from=new Date(t); from.setDate(from.getDate()-6);
DAYS.forEach((_,i)=>{ const d=dayDate(i); if(d>=from && d<=t && isUnlocked(i)) out.push(i); });
return out;
}
function presence(meet){
const now=Date.now();
const p=(meet&&meet.present)||{};
return {me: !!(p[S.me] && now-p[S.me]<10*60000), other: !!(p[1-S.me] && now-p[1-S.me]<10*60000)};
}
function renderReview(){
const f=nextFriday();
const m=S.meet||{};
const pr=presence(m);
const cov=coveredDays();
const res=m.result;
let body;
if(res && m.resultFor===ymd(f)){
body='<div class="card rescard"><div class="ring" style="--p:'+Math.round(res.ok/res.total*100)+'"><span>'+Math.round(res.ok/res.total*100)+'%</span></div>'+
'<div class="resline">'+res.ok+' صح من '+res.total+'</div><div class="resline2">نتيجة ميتنج '+fmtDate(f)+'</div></div>';
} else {
body='<div class="card revstart">'+
'<div class="revline">المراجعة بتبدأ لما الاتنين يكونوا موجودين.</div>'+
'<div class="presrow"><span class="'+(pr.me?'on':'')+'">إنت: '+(pr.me?'موجود ✓':'مش موجود')+'</span><span class="'+(pr.other?'on':'')+'">محمد: '+(pr.other?'موجود ✓':'مش موجود')+'</span></div>'+
'<button class="btn ghost" data-act="imhere">أنا موجود</button>'+
'<button class="btn" data-act="revstart" '+(pr.me&&pr.other?'':'disabled')+'>ابدأ المراجعة</button>'+
(pr.me&&pr.other?'':'<div class="hint">مستنيين محمد يكون موجود</div>')+
'</div>';
}
app.innerHTML=
'<div class="topbar"><button class="back" data-act="home">→</button><div class="ttl"><div class="t1">مراجعة الجمعة</div><div class="t2">'+fmtDate(f)+'</div></div></div>'+
'<div class="card meetedit">'+
'<div class="meeth">الموعد والمكان</div>'+
'<label class="fl">الوقت<input id="mwhen" value="'+esc(m.when||'')+'" placeholder="مثال: ٨ م"></label>'+
'<label class="fl">المكان / اللينك<input id="mplace" value="'+esc(m.place||'')+'" placeholder="مثال: أونلاين"></label>'+
'<button class="btn ghost" data-act="msave">احفظ الموعد</button>'+
'</div>'+
'<div class="card revcover"><div class="meeth">هتراجعوا إيه</div><div class="revline">'+ (cov.length? 'أيام '+cov.map(i=>i+1).join('، ') : 'لسه مفيش أيام اتفتحت') +'</div></div>'+
body;
}
let testState=null;
function unlockedDays(){ const a=[]; DAYS.forEach((_,i)=>{ if(isUnlocked(i)) a.push(i); }); return a; }
function renderTest(){
if(testState && testState.qs){
const q=testState.qs[testState.i];
const done=testState.i>=testState.qs.length;
if(done){
const pct=Math.round(testState.ok/testState.qs.length*100);
if(testState.mode==='review' && !testState.saved){
testState.saved=true;
const m=S.meet||{}; const f=nextFriday();
m.result={ok:testState.ok,total:testState.qs.length,at:Date.now()};
m.resultFor=ymd(f); m.upd=Date.now(); S.meet=m; persist(); push();
}
const others=(S.other&&S.other.tests)||[];
app.innerHTML='<div class="topbar"><button class="back" data-act="home">→</button><div class="ttl"><div class="t1">نتيجة الاختبار</div><div class="t2">'+esc(testState.scopeLabel)+'</div></div></div>'+
'<div class="card rescard"><div class="ring" style="--p:'+pct+'"><span>'+pct+'%</span></div><div class="resline">'+testState.ok+' صح من '+testState.qs.length+'</div>'+
(testState.mode==='review'?'<div class="resline2">نتيجة ميتنج الجمعة — محفوظة للاتنين</div>':'')+'</div>'+
'<div class="card cmpcard"><div class="cmph">نتايج الاتنين</div>'+
'<div class="cmprow"><span>'+esc(NAMES[S.me])+'</span><b>'+pct+'%</b></div>'+
'<div class="cmprow other"><span>محمد</span><b>'+(others.length? others[others.length-1].pct+'% ('+esc(others[others.length-1].scopeLabel||'')+')' : 'لسه ماعملش اختبار')+'</b></div>'+
'</div>'+
'<div class="actions"><button class="btn" data-act="test">اختبار تاني</button><button class="btn ghost" data-act="home">ارجع</button></div>';
return;
}
app.innerHTML='<div class="topbar"><button class="back" data-act="home">→</button><div class="ttl"><div class="t1">اختبار</div><div class="t2">'+esc(testState.scopeLabel)+'</div></div></div>'+
'<div class="pbar"><i style="width:'+Math.round(testState.i/testState.qs.length*100)+'%"></i></div>'+
'<div class="ptext">سؤال '+(testState.i+1)+' من '+testState.qs.length+'</div>'+
exCardTest(q);
return;
}
const ud=unlockedDays();
app.innerHTML='<div class="topbar"><button class="back" data-act="home">→</button><div class="ttl"><div class="t1">اختبار لوحدك</div><div class="t2">١٥ سؤال</div></div></div>'+
'<div class="card"><div class="meeth">اختار من فين</div>'+
'<div class="testopts">'+
ud.map(i=>'<button class="btn ghost" data-act="testday" data-i="'+i+'">يوم '+(i+1)+' · '+esc(DAYS[i].title.replace(/^Chapter (\d+): /,'شابتر $1 · '))+'</button>').join('')+
'<button class="btn" data-act="testall">كل اللي اتفتح</button>'+
'</div>'+
'</div>';
}
function exCardTest(q){
const st=testState;
const cur=st.qs[st.i];
const saved=st.ans[st.i];
let inner='<div class="prompt">'+esc(q.p||'')+'</div>';
if(q.t==='mcq'){
inner+=(q.text?'<div class="qtext" dir="ltr">'+esc(q.text).replace(/_____/g,'<span class="blank"></span>')+'</div>':'')+
'<div class="optlist">'+q.opts.map((o,k)=>{
let cls='opt'; if(saved){ if(norm(o)===norm(q.a)) cls+=' ok'; else if(saved.v===k) cls+=' bad'; }
return '<button class="'+cls+'" dir="ltr" data-act="tans" data-k="'+k+'" '+(saved?'disabled':'')+'>'+esc(o)+'</button>';
}).join('')+'</div>';
} else if(q.t==='fill'){
inner+='<div class="qtext" dir="ltr">'+esc(q.text).replace(/_____/g,'<span class="blank"></span>')+'</div>'+
(saved?'<div class="fb '+(saved.ok?'good':'bad')+'">'+(saved.ok?'صح ✓':'الصح: '+esc(q.a.join(' / ')))+'</div>'
:'<div class="fillrow"><input class="fill" dir="ltr" id="tfill" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn" data-act="tfillok">تحقق</button></div>');
} else if(q.t==='order'){
inner+='<div class="orderzone"><div class="built" id="built"></div><div class="pool">'+
shuffle(q.words).map((w,k)=>'<button class="chip2" dir="ltr" data-act="tword" data-w="'+k+'">'+esc(w)+'</button>').join('')+'</div></div>'+
(saved?'<div class="fb '+(saved.ok?'good':'bad')+'">'+(saved.ok?'صح ✓':'الصح: '+esc(q.answer))+'</div>':'<div class="rowbtns"><button class="btn ghost" data-act="torderclear">مسح</button><button class="btn" data-act="torderok">تحقق</button></div>');
} else if(q.t==='match'){
inner+='<div class="matchwrap"><div class="mcol">'+q.pairs.map((p,k)=>'<button class="mitem l" dir="ltr" data-act="tml" data-k="'+k+'" '+(saved?'disabled':'')+'>'+esc(p[0])+'</button>').join('')+'</div>'+
'<div class="mcol">'+shuffle(q.pairs.map((p,k)=>k)).map(k=>'<button class="mitem r" dir="ltr" data-act="tmr" data-k="'+k+'" '+(saved?'disabled':'')+'>'+esc(q.pairs[k][1])+'</button>').join('')+'</div></div>'+
(saved?'<div class="fb '+(saved.ok?'good':'bad')+'">'+(saved.ok?'صح ✓':'فيه غلط')+'</div>':'');
}
return '<div class="card qcard">'+inner+
'<div class="actions">'+(saved?'<button class="btn" data-act="tnext">'+(st.i>=st.qs.length-1?'خلص':'اللي بعده')+'</button>':'')+'</div></div>';
}
document.addEventListener('click', function(ev){
const el=ev.target.closest('[data-act]');
if(!el) return;
const a=el.dataset.act;
ev.preventDefault();
if(a==='who'){ S.me=parseInt(el.dataset.i,10); touch(); render(); pull(true).then(()=>{ ready=true; return push(); }).then(()=>{ render(); }); return; }
if(a==='switch'){ S.me=null; persist(); render(); return; }
if(a==='home'){ go({name:'home'}); return; }
if(a==='day'){ const i=parseInt(el.dataset.i,10); if(!isUnlocked(i)) return; tab='ex'; go({name:'day',di:i}); return; }
if(a==='tab'){ tab=el.dataset.t; render(); return; }
if(a==='review'){ go({name:'review'}); return; }
if(a==='test'){ testState=null; go({name:'test'}); return; }
if(view.name==='day'){
const di=view.di;
const pos = tab==='ex'? (rec(di).ex.pos||0) : (rec(di).chat.pos||0);
if(a==='ans'){
const k=parseInt(el.dataset.k,10);
const qq=DAYS[di].qs[pos];
const ok = norm(qq.opts[k])===norm(qq.a);
saveEx(di,pos,ok,k); render(); return;
}
if(a==='fillok'){
const v=(document.getElementById('fillin')||{}).value||'';
const qq=DAYS[di].qs[pos];
const ok = qq.a.some(x=>norm(x)===norm(v));
saveEx(di,pos,ok,-1); render(); return;
}
if(a==='word'){
const wbtn=el; const w=wbtn.textContent;
const built=document.getElementById('built');
built.appendChild(Object.assign(document.createElement('button'),{className:'chip2 used',textContent:w}));
wbtn.disabled=true; wbtn.classList.add('used'); return;
}
if(a==='orderclear'){ render(); return; }
if(a==='orderok'){
const built=document.getElementById('built');
const txt=Array.from(built.children).map(c=>c.textContent).join(' ');
const qq=DAYS[di].qs[pos];
saveEx(di,pos,norm(txt)===norm(qq.answer),0); render(); return;
}
if(a==='ml'){ matchPick=parseInt(el.dataset.k,10); document.querySelectorAll('.mitem.l').forEach(x=>x.classList.remove('sel')); el.classList.add('sel'); return; }
if(a==='mr'){
if(matchPick==null) return;
const k=parseInt(el.dataset.k,10);
const qq=DAYS[di].qs[pos];
const ok = matchPick===k;
saveEx(di,pos,ok,0); matchPick=null; render(); return;
}
if(a==='reveal'){ const kb=document.getElementById('keybox'); if(kb) kb.hidden=!kb.hidden; return; }
if(a==='chatdone'){ const r=rec(di).chat; r.done[pos]=Date.now(); r.at=Date.now(); r.pos=pos; touch(); nextQ(di,'chat'); return; }
if(a==='prev'){ if(tab==='ex'){ rec(di).ex.pos=Math.max(0,pos-1); } else { rec(di).chat.pos=Math.max(0,pos-1); } persist(); render(); return; }
if(a==='next'){ nextQ(di,tab); return; }
}
if(view.name==='review'){
if(a==='imhere'){
const m=S.meet||{}; m.present=m.present||{}; m.present[S.me]=Date.now(); m.upd=Date.now(); S.meet=m; persist(); pushMeet(); render(); return;
}
if(a==='msave'){
const m=S.meet||{}; m.when=(document.getElementById('mwhen')||{}).value||''; m.place=(document.getElementById('mplace')||{}).value||''; m.tWhen=Date.now(); m.tPlace=Date.now(); m.upd=Date.now(); S.meet=m; persist(); pushMeet(); render(); return;
}
if(a==='revstart'){ startReview(); return; }
}
if(view.name==='test'){
if(a==='testday'){ startTest([parseInt(el.dataset.i,10)]); return; }
if(a==='testall'){ startTest(unlockedDays()); return; }
if(a==='tans'){
const k=parseInt(el.dataset.k,10); const q=testState.qs[testState.i];
const ok=norm(q.opts[k])===norm(q.a);
testState.ans[testState.i]={ok:ok?1:0,v:k}; if(ok) testState.ok++;
render(); return;
}
if(a==='tfillok'){
const v=(document.getElementById('tfill')||{}).value||'';
const q=testState.qs[testState.i]; const ok=q.a.some(x=>norm(x)===norm(v));
testState.ans[testState.i]={ok:ok?1:0,v:-1}; if(ok) testState.ok++; render(); return;
}
if(a==='tword'){ const built=document.getElementById('built'); built.appendChild(Object.assign(document.createElement('button'),{className:'chip2 used',textContent:el.textContent})); el.disabled=true; el.classList.add('used'); return; }
if(a==='torderclear'){ render(); return; }
if(a==='torderok'){ const built=document.getElementById('built'); const txt=Array.from(built.children).map(c=>c.textContent).join(' '); const q=testState.qs[testState.i]; const ok=norm(txt)===norm(q.answer); testState.ans[testState.i]={ok:ok?1:0,v:0}; if(ok) testState.ok++; render(); return; }
if(a==='tml'){ matchPick=parseInt(el.dataset.k,10); document.querySelectorAll('.mitem.l').forEach(x=>x.classList.remove('sel')); el.classList.add('sel'); return; }
if(a==='tmr'){ if(matchPick==null) return; const k=parseInt(el.dataset.k,10); const ok=matchPick===k; testState.ans[testState.i]={ok:ok?1:0,v:0}; if(ok) testState.ok++; matchPick=null; render(); return; }
if(a==='tnext'){ testState.i++; render(); return; }
}
});
function nextQ(di,which){
const total = which==='ex'? exTotal(di) : chatTotal(di);
const r = which==='ex'? rec(di).ex : rec(di).chat;
let n=r.pos||0;
if(which==='ex'){ while(n<total && r.ans[n]) n++; }
else { while(n<total && r.done[n]) n++; }
if(n>=total){ if(which==='ex'){ r.pos=total-1; persist(); go({name:'res',di:di}); } else { go({name:'home'}); } return; }
r.pos=n; persist(); render();
}
function pushMeet(){ push(); }
function startReview(){
const cov=coveredDays();
const exPool=[];
cov.forEach(i=>{ DAYS[i].qs.forEach(q=>exPool.push(q)); });
if(!exPool.length) return;
const qs=shuffle(exPool).slice(0,Math.min(20,exPool.length));
testState={mode:'review',qs:qs,ans:{},i:0,ok:0,scopeLabel:'مراجعة الجمعة · أيام '+cov.map(i=>i+1).join('، ')};
go({name:'test'});
}
function startTest(days){
const pool=[]; days.forEach(i=>DAYS[i].qs.forEach(q=>pool.push(q)));
const qs=shuffle(pool).slice(0,Math.min(15,pool.length));
testState={mode:'test',qs:qs,ans:{},i:0,ok:0,scopeLabel:(days.length===1? 'يوم '+(days[0]+1) : 'كل اللي اتفتح')};
render();
}
pull(true).then(()=>{ ready=true; render(); if(S.me!=null) push(); });
setInterval(()=>{ if(S.me!=null) pull(true).then(()=>{ if(view.name==='home'||view.name==='review') render(); }); }, 60000);
setInterval(()=>{ if(dirty && ready) push(); }, 30000);
document.addEventListener('visibilitychange',()=>{ if(document.hidden && dirty) push(); else if(!document.hidden) pull(true).then(()=>{ if(view.name==='home') render(); }); });
window.addEventListener('focus',()=>{ pull(true); });
