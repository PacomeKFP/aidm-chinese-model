import json, io, os
DATA = open('out/artifact_data.json').read()

HTML = r"""<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>AI Decision Matrix des modèles de fondation, AI Builders Research</title>
<style>
:root{--b:#004E98;--bm:#0075B7;--bl:#049DD9;--bp:#ABDFFF;--nv:#024059;--co:#FE5F55;
--ink:#0b2233;--ink2:#45677d;--ink3:#7d99ac;--stroke:rgba(2,64,89,.09);
--glass:rgba(255,255,255,.62);--blur:saturate(180%) blur(22px);
--sh:0 2px 6px rgba(2,64,89,.06),0 14px 34px rgba(2,64,89,.09);
--ease:cubic-bezier(.32,.72,0,1);
--sans:-apple-system,BlinkMacSystemFont,'SF Pro Display','Inter','Segoe UI',Roboto,sans-serif;
--mono:'SF Mono',ui-monospace,Menlo,Consolas,monospace}
*{box-sizing:border-box}
body{margin:0;font-family:var(--sans);color:var(--ink);background:#eef3f8;
-webkit-font-smoothing:antialiased;font-feature-settings:'tnum' 1}
body::before{content:'';position:fixed;inset:-15vmax;z-index:-1;
background:radial-gradient(46vmax 38vmax at 10% 2%,rgba(4,157,217,.22),transparent 62%),
radial-gradient(42vmax 36vmax at 94% 6%,rgba(0,78,152,.17),transparent 60%),
radial-gradient(50vmax 44vmax at 80% 98%,rgba(254,95,85,.1),transparent 64%),
linear-gradient(160deg,#f4f8fc,#e2ebf4 55%,#dde8f3)}
.wrap{max-width:1220px;margin:0 auto;padding:26px 20px 44px}
header{display:flex;align-items:center;gap:13px;margin-bottom:20px;flex-wrap:wrap}
.mark{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;
background:linear-gradient(145deg,var(--bl),var(--b) 70%);box-shadow:0 3px 10px rgba(0,78,152,.32)}
h1{margin:0;font-size:17px;font-weight:680;letter-spacing:-.02em}
.sub{font-size:11.5px;color:var(--ink3);margin-top:1px}
.card{background:var(--glass);backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur);
border:1px solid rgba(255,255,255,.72);box-shadow:var(--sh),inset 0 1px 0 rgba(255,255,255,.8);
border-radius:22px;padding:18px 20px;margin-bottom:14px}
.ctrls{display:grid;grid-template-columns:repeat(auto-fit,minmax(196px,1fr));gap:15px}
label{display:block;font-size:11px;font-weight:640;letter-spacing:.06em;text-transform:uppercase;
color:var(--ink3);margin-bottom:6px}
select,input[type=date]{width:100%;padding:8px 11px;border-radius:10px;font:inherit;font-size:12.5px;
background:rgba(255,255,255,.8);border:1px solid var(--stroke);color:var(--ink);appearance:none}
select:focus,input:focus{outline:none;border-color:var(--bl);box-shadow:0 0 0 3px rgba(4,157,217,.16)}
input[type=range]{-webkit-appearance:none;width:100%;height:20px;background:transparent}
input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:99px;background:rgba(2,64,89,.14)}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;margin-top:-6px;
border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(2,64,89,.3)}
.seg{display:flex;padding:3px;gap:2px;border-radius:12px;background:rgba(2,64,89,.06);border:1px solid var(--stroke)}
.seg button{flex:1;padding:6px 8px;border:none;background:none;border-radius:9px;font:inherit;font-size:11.5px;
font-weight:560;color:var(--ink2);cursor:pointer;transition:.22s var(--ease);white-space:nowrap}
.seg button.on{background:#fff;color:var(--b);box-shadow:0 1px 3px rgba(2,64,89,.14)}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:11px;margin-bottom:14px}
.tile{background:var(--glass);backdrop-filter:var(--blur);border:1px solid rgba(255,255,255,.68);
border-radius:16px;padding:12px 14px;box-shadow:0 1px 2px rgba(2,64,89,.06)}
.tile .k{font-size:9.5px;font-weight:650;letter-spacing:.08em;text-transform:uppercase}
.tile .v{font-size:22px;font-weight:670;letter-spacing:-.03em;margin-top:2px}
.tile .s{font-size:10.5px;color:var(--ink3)}
.tile .bar{height:3px;border-radius:99px;background:rgba(2,64,89,.09);margin-top:8px;overflow:hidden}
.tile .bar i{display:block;height:100%;border-radius:99px}
svg{display:block;width:100%}
.ql{font-size:10.5px;font-weight:700;letter-spacing:.11em}
.at{font-size:10.5px;font-weight:660;letter-spacing:.06em}
.nl{font-size:9.4px;font-weight:570;paint-order:stroke;stroke:rgba(255,255,255,.92);stroke-width:3px;
stroke-linejoin:round;pointer-events:none}
.dot{cursor:pointer;transition:.2s}
table{width:100%;border-collapse:separate;border-spacing:0;font-size:12px}
th{padding:8px 10px;text-align:right;font-size:10px;font-weight:640;letter-spacing:.05em;
text-transform:uppercase;color:var(--ink3);border-bottom:1px solid var(--stroke);white-space:nowrap;cursor:pointer}
th:first-child,th.l{text-align:left}
td{padding:8px 10px;text-align:right;border-bottom:1px solid rgba(2,64,89,.05);white-space:nowrap}
td:first-child,td.l{text-align:left}
tbody tr:hover{background:rgba(4,157,217,.07)}
.qt{display:inline-block;padding:2px 7px;border-radius:99px;font-size:9px;font-weight:680;letter-spacing:.04em}
.hint{font-size:11px;color:var(--ink3);line-height:1.5}
.note{padding:10px 12px;border-radius:12px;background:rgba(4,157,217,.07);
border:1px solid rgba(4,157,217,.16);font-size:11px;line-height:1.55;color:var(--ink2);margin-top:12px}
.tip{position:fixed;z-index:99;pointer-events:none;max-width:290px;padding:11px 13px;border-radius:15px;
background:rgba(255,255,255,.93);backdrop-filter:blur(26px);border:1px solid rgba(255,255,255,.9);
box-shadow:0 8px 26px rgba(2,64,89,.16);font-size:11.5px;display:none}
.tip b{font-size:12.5px;letter-spacing:-.01em}
.tip dl{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;margin:8px 0 0}
.tip dt{color:var(--ink3)}.tip dd{margin:0;font-weight:600;text-align:right;font-family:var(--mono)}
.mono{font-family:var(--mono)}
.scr{overflow-x:auto}
</style></head><body>
<div class="wrap">
<header>
<div class="mark"><svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="#fff" stroke-width="1.8"
stroke-linecap="round"><path d="M3 16V4M3 16h14"/><circle cx="8" cy="11.5" r="1.6" fill="#fff" stroke="none"/>
<circle cx="13.5" cy="7" r="1.6" fill="#fff" stroke="none"/></svg></div>
<div><h1>AI Decision Matrix des modèles de fondation</h1>
<div class="sub">AI Builders Research, performance (Artificial Analysis) croisée avec adoption (OpenRouter), aperçu dynamique</div></div>
</header>

<div class="card">
<div class="ctrls">
<div><label>Sortie depuis</label><input type="date" id="from"></div>
<div><label>Sortie jusqu'au</label><input type="date" id="to"></div>
<div><label>Axe performance</label><select id="perf">
<option value="composite">Composite pondéré 40 / 40 / 20</option>
<option value="i">Intelligence Index</option>
<option value="a">Agentic Index</option>
<option value="k">Coding Index</option></select></div>
<div><label>Axe adoption</label><select id="adopt">
<option value="mt">Tokens sur le mois glissant</option>
<option value="mr">Requêtes sur le mois glissant</option>
<option value="savg">Part moyenne hebdo</option>
<option value="stot">Part cumulée sur la fenêtre</option>
<option value="slast">Part dernière semaine</option>
<option value="grow">Momentum (variation de part)</option></select></div>
<div><label>Échelle adoption</label><div class="seg" id="sc">
<button data-v="log" class="on">Log</button><button data-v="pct">Percentile</button><button data-v="mm">Min max</button>
</div></div>
<div><label>Zone éditeur</label><select id="geo">
<option value="">Toutes</option><option>États-Unis</option><option>Chine</option><option>Europe</option><option>Autre</option>
</select></div>
<div><label>Index manquant</label><div class="seg" id="ms">
<button data-v="renorm" class="on">Renormaliser</button><button data-v="est">Estimer</button><button data-v="excl">Exclure</button>
</div></div>
<div><label>Fenêtre d'observation <span id="wl" class="mono" style="text-transform:none;letter-spacing:0"></span></label>
<input type="range" id="wk" min="4" max="52" value="26"></div>
</div>
<div class="note" id="src"></div>
</div>

<div class="tiles" id="tiles"></div>

<div class="card"><svg id="mx" viewBox="0 0 980 620" role="img" aria-label="AI Decision Matrix"></svg>
<div class="hint" id="axl" style="margin-top:8px"></div></div>

<div class="card"><div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:10px">
<div style="font-size:13px;font-weight:650">Classement de la sélection</div>
<div class="hint" id="cnt"></div></div>
<div class="scr"><table><thead><tr>
<th class="l" data-s="n">Modèle</th><th class="l" data-s="d">Sortie</th><th class="l" data-s="q">Quadrant</th>
<th data-s="P">Perf.</th><th data-s="A">Adoption</th><th data-s="i">Intel.</th><th data-s="a">Agent.</th>
<th data-s="k">Coding</th><th data-s="p">$/Mtok</th><th class="l" data-s="s">OpenRouter</th>
</tr></thead><tbody id="tb"></tbody></table></div></div>

<div class="card"><div class="hint">
<b style="color:var(--ink)">Lecture.</b> L'axe vertical mesure la performance publiée par Artificial Analysis ;
l'axe horizontal l'adoption réelle observée sur OpenRouter, agrégateur d'API, ce qui constitue un proxy d'adoption
<i>développeur</i>, pas une part de marché absolue. Le classement hebdomadaire d'OpenRouter ne détaille que
les 9 modèles les plus utilisés de chaque semaine : un modèle sans série hebdomadaire a une part inférieure
à environ 2 %, le détail mensuel (446 modèles) sert alors de repli. L'index agentique n'est pas publié pour tous les
modèles ; les trois stratégies proposées ci-dessus sont explicites et réversibles, aucune valeur n'est inventée.
Les volumes d'utilisateurs revendiqués par fournisseur ne sont pas encore intégrés.
</div></div>
</div>
<div class="tip" id="tip"></div>

<script>
const D = __DATA__;
const CC={Anthropic:'#004E98',OpenAI:'#0075B7',Google:'#049DD9',DeepSeek:'#FE5F55',Alibaba:'#8B5CF6',
Kimi:'#F59E0B','Z AI':'#10B981',MiniMax:'#EC4899',Xiaomi:'#F97316',Tencent:'#14B8A6',StepFun:'#6366F1',
SpaceXAI:'#334155',Meta:'#2563EB',NVIDIA:'#65A30D',Mistral:'#DB2777',InclusionAI:'#0891B2',
Microsoft:'#7C3AED',Amazon:'#B45309',Cohere:'#BE123C'};
const PAL=['#004E98','#0075B7','#049DD9','#FE5F55','#8B5CF6','#10B981','#F59E0B','#EC4899','#14B8A6','#6366F1','#F97316','#65A30D'];
const col=c=>{if(CC[c])return CC[c];let h=0;for(let i=0;i<(c||'').length;i++)h=(h*31+c.charCodeAt(i))%9973;return PAL[h%PAL.length]};
const QM={'BEST IN CLASS':'#004E98','SAFE BET':'#0075B7','RISING STAR':'#049DD9','NEXT GEN':'#FE5F55'};
const fT=n=>{if(n==null||!isFinite(n))return 'n.d.';const a=Math.abs(n);
if(a>=1e12)return (n/1e12).toFixed(a>=1e13?0:1)+' T';if(a>=1e9)return (n/1e9).toFixed(a>=1e10?0:1)+' G';
if(a>=1e6)return (n/1e6).toFixed(1)+' M';if(a>=1e3)return (n/1e3).toFixed(1)+' k';return n.toFixed(0)};
const fN=(n,d=1)=>n==null||!isFinite(n)?'n.d.':n.toFixed(d);
const MOIS=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const fD=s=>{if(!s)return 'n.d.';const p=s.split('-');return +p[2]+' '+MOIS[+p[1]-1]+' '+p[0]};
const AL={mt:['Tokens sur le mois glissant','tok'],mr:['Requêtes sur le mois glissant','req'],
savg:['Part moyenne hebdomadaire','%'],stot:['Part cumulée sur la fenêtre','%'],
slast:['Part sur la dernière semaine','%'],grow:['Momentum (variation de part)','pts']};
const PL={composite:'Score composite',i:'Intelligence Index',a:'Agentic Index',k:'Coding Index'};

// régression agentique ~ intelligence (sur les modèles où les deux existent)
let RG=null;(()=>{const ps=D.models.filter(m=>m.i!=null&&m.a!=null).map(m=>[m.i,m.a]);
if(ps.length<8)return;const mx=ps.reduce((s,p)=>s+p[0],0)/ps.length,my=ps.reduce((s,p)=>s+p[1],0)/ps.length;
let sxy=0,sxx=0,syy=0;for(const[x,y]of ps){sxy+=(x-mx)*(y-my);sxx+=(x-mx)**2;syy+=(y-my)**2}
RG={a:sxy/sxx,b:my-(sxy/sxx)*mx,r2:sxy*sxy/(sxx*syy),n:ps.length}})();

const S={from:'',to:D.lw,perf:'composite',adopt:'mt',sc:'log',geo:'',ms:'renorm',wk:26,sort:'A',dir:-1,sel:null};
(()=>{const d=new Date(D.lw+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()-6);S.from=d.toISOString().slice(0,10)})();

const $=s=>document.querySelector(s);
$('#from').value=S.from;$('#to').value=S.to;
$('#src').innerHTML='<b style="color:var(--ink)">Sources.</b> Performance : export Artificial Analysis ('+
'index Intelligence / Agentic / Coding). Adoption : OpenRouter, tokens traités, séries hebdomadaires (de '+
D.weeks[0]+' à '+D.lw+') et détail mensuel (de '+D.mw[0]+' à '+D.mw[1]+', 446 modèles). Appariement via le '+
'crosswalk officiel entre OpenRouter et Artificial Analysis.'+(RG?' Estimation agentique : l\'index agentique '+
'vaut '+fN(RG.a,3)+' fois l\'index intelligence '+(RG.b>=0?'plus':'moins')+' '+fN(Math.abs(RG.b),2)+', avec un R2 de '+
fN(RG.r2,3)+' sur '+RG.n+' mesures.':'');

function perfOf(m){
  if(S.perf!=='composite'){const v=m[S.perf];
    if(v!=null)return{v,e:false};
    if(S.ms==='est'&&S.perf==='a'&&m.i!=null&&RG)return{v:Math.max(0,RG.a*m.i+RG.b),e:true};
    if(S.ms==='excl')return null;return null}
  const W={i:40,a:40,k:20};let parts=[],est=false;
  for(const key of ['i','a','k']){let v=m[key];
    if(v==null&&S.ms==='est'&&key==='a'&&m.i!=null&&RG){v=Math.max(0,RG.a*m.i+RG.b);est=true}
    if(v!=null)parts.push([key,v])}
  if(parts.length<3&&S.ms==='excl')return null;
  if(!parts.length)return null;
  const ws=parts.reduce((s,p)=>s+W[p[0]],0);
  return{v:parts.reduce((s,p)=>s+p[1]*W[p[0]],0)/ws,e:est}}

function series(m){const n=D.weeks.length,f=Math.max(0,n-S.wk);
  const w=m.w?m.w.slice(f):null,tot=D.wt.slice(f),wks=D.weeks.slice(f);
  if(!w)return{wks,tot,sh:null,sum:0,pres:0};
  const sh=w.map((t,i)=>t/tot[i]*100);
  return{wks,tot,w,sh,sum:w.reduce((a,b)=>a+b,0),pres:w.filter(t=>t>0).length}}

function adoptOf(m){const s=series(m);const mtShare=D.gt?m.mt/D.gt*100:0;
  if(S.adopt==='mt')return m.mt>0?{v:m.mt,src:'mois'}:null;
  if(S.adopt==='mr')return m.mr>0?{v:m.mr,src:'mois'}:null;
  if(!s.sh||!s.pres){if(m.mt>0)return{v:S.adopt==='grow'?0:mtShare,src:'mois'};return null}
  if(S.adopt==='savg'){const p=s.sh.filter((_,i)=>s.w[i]>0);return{v:p.reduce((a,b)=>a+b,0)/p.length,src:'hebdo'}}
  if(S.adopt==='stot'){const t=s.tot.reduce((a,b)=>a+b,0);return{v:t?s.sum/t*100:0,src:'hebdo'}}
  if(S.adopt==='slast')return{v:s.sh[s.sh.length-1],src:'hebdo'};
  if(S.adopt==='grow'){const k=Math.min(4,Math.floor(s.sh.length/2));
    const h=s.sh.slice(0,k).reduce((a,b)=>a+b,0)/k,t=s.sh.slice(-k).reduce((a,b)=>a+b,0)/k;return{v:t-h,src:'hebdo'}}
  return null}

function scale(vals,mode){const ns=vals.filter(v=>v!=null&&isFinite(v));if(!ns.length)return vals.map(()=>null);
  if(mode==='pct'){const so=[...ns].sort((a,b)=>a-b);return vals.map(v=>{if(v==null)return null;
    let lo=0;while(lo<so.length&&so[lo]<v)lo++;let hi=lo;while(hi<so.length&&so[hi]===v)hi++;
    return so.length===1?50:((lo+hi-1)/2)/(so.length-1)*100})}
  if(mode==='log'){const mn=Math.min(...ns),sh=mn<=0?1-mn:0,lg=v=>Math.log10(v+sh+(sh?0:1e-6));
    const ls=ns.map(lg),lo=Math.min(...ls),hi=Math.max(...ls);
    return vals.map(v=>v==null?null:hi===lo?50:(lg(v)-lo)/(hi-lo)*100)}
  const lo=Math.min(...ns),hi=Math.max(...ns);
  return vals.map(v=>v==null?null:hi===lo?50:(v-lo)/(hi-lo)*100)}

const med=a=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;
  return s.length%2?s[m]:(s[m-1]+s[m])/2};

let ROWS=[],TP=50,TA=50;
function compute(){
  const pool=D.models.filter(m=>m.d>=S.from&&m.d<=S.to&&(!S.geo||m.g===S.geo));
  const st=pool.map(m=>{const p=perfOf(m),a=adoptOf(m);return{m,p,a}});
  const P=scale(st.map(x=>x.p?x.p.v:null),'mm'),A=scale(st.map(x=>x.a?x.a.v:null),S.sc);
  ROWS=st.map((x,i)=>({...x,P:P[i],A:A[i]}));
  const ok=ROWS.filter(r=>r.P!=null&&r.A!=null);
  TP=med(ok.map(r=>r.P));TA=med(ok.map(r=>r.A));
  for(const r of ok)r.q=r.A>=TA?(r.P>=TP?'BEST IN CLASS':'SAFE BET'):(r.P>=TP?'RISING STAR':'NEXT GEN');
  return ok}

function tiles(ok){const q={};for(const r of ok)q[r.q]=(q[r.q]||0)+1;
  const t=Object.keys(QM).map(k=>{const n=q[k]||0,p=ok.length?n/ok.length*100:0;
    return '<div class="tile"><div class="k" style="color:'+QM[k]+'">'+k+'</div><div class="v">'+n+
    '</div><div class="s">'+p.toFixed(0)+' %</div><div class="bar"><i style="width:'+p+'%;background:'+QM[k]+'"></i></div></div>'});
  t.push('<div class="tile"><div class="k">Positionnés</div><div class="v">'+ok.length+
    '</div><div class="s">/ '+ROWS.length+' dans la fenêtre</div></div>');
  const tt=ok.reduce((s,r)=>s+r.m.mt,0);
  t.push('<div class="tile"><div class="k">Tokens sur le mois</div><div class="v" style="font-size:19px">'+fT(tt)+
    '</div><div class="s">périmètre sélectionné</div></div>');
  $('#tiles').innerHTML=t.join('')}

const PADm={t:52,r:34,b:52,l:56};
function matrix(ok){const W=980,H=620,iw=W-PADm.l-PADm.r,ih=H-PADm.t-PADm.b;
  const sx=v=>PADm.l+v/100*iw,sy=v=>PADm.t+ih-v/100*ih;
  const n=Math.max(1,ok.length),rMax=Math.max(8,Math.min(17,17*Math.sqrt(55/n))),rMin=Math.max(3.5,rMax*.32);
  const key=S.adopt==='mr'?'mr':'mt';const vs=ok.map(r=>r.m[key]).filter(v=>v>0);
  const lo=vs.length?Math.log10(Math.min(...vs)+1):0,hi=vs.length?Math.log10(Math.max(...vs)+1):1;
  const nodes=ok.map(r=>{const v=r.m[key];
    const t=v>0&&hi!==lo?(Math.log10(v+1)-lo)/(hi-lo):0;
    return{r0:r,x:sx(r.A),y:sy(r.P),rr:v>0?rMin+t*(rMax-rMin):rMin*.85,c:col(r.m.c)}});
  for(let k=0;k<40;k++){let mv=false;
    for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){const a=nodes[i],b=nodes[j];
      let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),mn=a.rr+b.rr+1.4;
      if(d>1e-4&&d<mn){const pu=(mn-d)/2,ux=dx/d,uy=dy/d;a.x-=ux*pu;a.y-=uy*pu;b.x+=ux*pu;b.y+=uy*pu;mv=true}
      else if(d<=1e-4){a.x-=.7;b.x+=.7;mv=true}}
    if(!mv)break}
  for(const d of nodes){d.x=Math.max(PADm.l+d.rr,Math.min(PADm.l+iw-d.rr,d.x));
    d.y=Math.max(PADm.t+d.rr,Math.min(PADm.t+ih-d.rr,d.y))}
  // étiquettes
  const placed=[[PADm.l+iw-175,PADm.t+6,175,15],[PADm.l+4,PADm.t+6,160,15],
    [PADm.l+iw-155,PADm.t+ih-22,155,15],[PADm.l+4,PADm.t+ih-22,150,15]];
  const ht=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
  const labs=[];const rk=[...nodes].sort((a,b)=>(b.r0.A+b.r0.P)-(a.r0.A+a.r0.P));
  for(const d of rk){if(labs.length>=Math.min(34,nodes.length))break;
    const tx=d.r0.m.n.length>24?d.r0.m.n.slice(0,23)+'...':d.r0.m.n,w=tx.length*5.2+4;
    const cs=[[d.x+d.rr+5,d.y+3.3,'start',[d.x+d.rr+5,d.y-4,w,10]],
      [d.x-d.rr-5,d.y+3.3,'end',[d.x-d.rr-5-w,d.y-4,w,10]],
      [d.x,d.y-d.rr-5,'middle',[d.x-w/2,d.y-d.rr-15,w,10]],
      [d.x,d.y+d.rr+11,'middle',[d.x-w/2,d.y+d.rr+2,w,10]]];
    const okc=cs.find(c=>c[3][0]>PADm.l-20&&c[3][0]+c[3][2]<W-4&&c[3][1]>6&&c[3][1]+c[3][3]<H-22&&!placed.some(p=>ht(p,c[3])));
    if(!okc)continue;placed.push(okc[3]);labs.push({x:okc[0],y:okc[1],a:okc[2],t:tx})}
  const g=[0,20,40,60,80,100];
  let s='<defs>'+
  '<linearGradient id="g1" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#004E98" stop-opacity=".05"/><stop offset="1" stop-color="#004E98" stop-opacity=".13"/></linearGradient>'+
  '<linearGradient id="g2" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#049DD9" stop-opacity=".04"/><stop offset="1" stop-color="#049DD9" stop-opacity=".11"/></linearGradient>'+
  '<linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0075B7" stop-opacity=".04"/><stop offset="1" stop-color="#0075B7" stop-opacity=".1"/></linearGradient>'+
  '<linearGradient id="g4" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FE5F55" stop-opacity=".03"/><stop offset="1" stop-color="#FE5F55" stop-opacity=".08"/></linearGradient>'+
  '<filter id="sf" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="1.4" stdDeviation="1.7" flood-color="#024059" flood-opacity=".22"/></filter></defs>';
  s+='<rect x="'+sx(TA)+'" y="'+PADm.t+'" width="'+(PADm.l+iw-sx(TA))+'" height="'+(sy(TP)-PADm.t)+'" fill="url(#g1)" rx="13"/>';
  s+='<rect x="'+PADm.l+'" y="'+PADm.t+'" width="'+(sx(TA)-PADm.l)+'" height="'+(sy(TP)-PADm.t)+'" fill="url(#g2)" rx="13"/>';
  s+='<rect x="'+sx(TA)+'" y="'+sy(TP)+'" width="'+(PADm.l+iw-sx(TA))+'" height="'+(PADm.t+ih-sy(TP))+'" fill="url(#g3)" rx="13"/>';
  s+='<rect x="'+PADm.l+'" y="'+sy(TP)+'" width="'+(sx(TA)-PADm.l)+'" height="'+(PADm.t+ih-sy(TP))+'" fill="url(#g4)" rx="13"/>';
  s+='<g stroke="rgba(2,64,89,.055)">'+g.map(v=>'<line x1="'+PADm.l+'" y1="'+sy(v)+'" x2="'+(PADm.l+iw)+'" y2="'+sy(v)+'"/><line x1="'+sx(v)+'" y1="'+PADm.t+'" x2="'+sx(v)+'" y2="'+(PADm.t+ih)+'"/>').join('')+'</g>';
  s+='<g stroke="rgba(2,64,89,.3)" stroke-dasharray="5 5"><line x1="'+sx(TA)+'" y1="'+(PADm.t-4)+'" x2="'+sx(TA)+'" y2="'+(PADm.t+ih+4)+'"/><line x1="'+(PADm.l-4)+'" y1="'+sy(TP)+'" x2="'+(PADm.l+iw+4)+'" y2="'+sy(TP)+'"/></g>';
  s+='<g stroke="rgba(2,64,89,.22)"><line x1="'+PADm.l+'" y1="'+(PADm.t+ih)+'" x2="'+(PADm.l+iw)+'" y2="'+(PADm.t+ih)+'"/><line x1="'+PADm.l+'" y1="'+PADm.t+'" x2="'+PADm.l+'" y2="'+(PADm.t+ih)+'"/></g>';
  s+='<g fill="#7d99ac" font-size="9.5" font-family="var(--mono)">'+[0,25,50,75,100].map(v=>
    '<text x="'+sx(v)+'" y="'+(PADm.t+ih+15)+'" text-anchor="middle">'+v+'</text><text x="'+(PADm.l-8)+'" y="'+(sy(v)+3.3)+'" text-anchor="end">'+v+'</text>').join('')+'</g>';
  const qc={};for(const r of ok)qc[r.q]=(qc[r.q]||0)+1;
  const qp=[['BEST IN CLASS',PADm.l+iw-8,PADm.t+18,'end'],['RISING STAR',PADm.l+8,PADm.t+18,'start'],
    ['SAFE BET',PADm.l+iw-8,PADm.t+ih-10,'end'],['NEXT GEN',PADm.l+8,PADm.t+ih-10,'start']];
  s+=qp.map(q=>'<text class="ql" x="'+q[1]+'" y="'+q[2]+'" text-anchor="'+q[3]+'" fill="'+QM[q[0]]+'" opacity=".5">'+q[0]+' ('+(qc[q[0]]||0)+')</text>').join('');
  s+='<text class="at" x="'+(PADm.l+iw/2)+'" y="'+(H-14)+'" text-anchor="middle" fill="#024059">ADOPTION, CROISSANT VERS LA DROITE</text>';
  s+='<text class="at" x="16" y="'+(PADm.t+ih/2)+'" text-anchor="middle" fill="#024059" transform="rotate(-90 16 '+(PADm.t+ih/2)+')">PERFORMANCE, CROISSANT VERS LE HAUT</text>';
  s+='<text x="'+(PADm.l+iw/2)+'" y="'+(H-3)+'" text-anchor="middle" font-size="9.3" fill="#94a9b8">'+AL[S.adopt][0]+', source OpenRouter</text>';
  s+='<text x="30" y="'+(PADm.t+ih/2)+'" text-anchor="middle" font-size="9.3" fill="#94a9b8" transform="rotate(-90 30 '+(PADm.t+ih/2)+')">'+PL[S.perf]+', source Artificial Analysis</text>';
  s+=nodes.map((d,i)=>{const sel=S.sel===d.r0.m.n;
    return '<g class="dot" data-i="'+i+'" opacity="'+(S.sel&&!sel?.18:1)+'"><circle cx="'+d.x.toFixed(1)+'" cy="'+d.y.toFixed(1)+'" r="'+d.rr.toFixed(1)+
    '" fill="'+d.c+'" fill-opacity="'+(sel?.95:.78)+'" stroke="#fff" stroke-width="'+(sel?2.4:1.4)+'" filter="url(#sf)"/>'+
    (d.r0.p&&d.r0.p.e?'<circle cx="'+d.x.toFixed(1)+'" cy="'+d.y.toFixed(1)+'" r="'+(d.rr+3).toFixed(1)+'" fill="none" stroke="'+d.c+'" stroke-opacity=".5" stroke-width="1" stroke-dasharray="2 2.5"/>':'')+'</g>'}).join('');
  s+=labs.map(l=>'<text class="nl" x="'+l.x.toFixed(1)+'" y="'+l.y.toFixed(1)+'" text-anchor="'+l.a+'" fill="#45677d">'+
    l.t.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</text>').join('');
  const mx=$('#mx');mx.innerHTML=s;
  mx.querySelectorAll('.dot').forEach(el=>{const d=nodes[+el.dataset.i];
    el.onmouseenter=e=>tip(d.r0,e);el.onmousemove=e=>tip(d.r0,e);el.onmouseleave=()=>{$('#tip').style.display='none'};
    el.onclick=()=>{S.sel=S.sel===d.r0.m.n?null:d.r0.m.n;render()}});
  $('#axl').innerHTML='<b style="color:var(--ink)">Axe vertical :</b> '+PL[S.perf]+' (échelle min max). <b style="color:var(--ink)">Axe horizontal :</b> '+
    AL[S.adopt][0]+' (échelle '+({log:'log',pct:'percentile',mm:'min max'})[S.sc]+'). Les seuils sont les médianes de la sélection'+
    (S.ms==='est'?'. Les points cerclés en pointillés portent un index agentique estimé.':'.')}

function tip(r,e){const t=$('#tip'),u=AL[S.adopt][1];
  t.innerHTML='<b>'+r.m.n+'</b><div style="font-size:10.5px;color:var(--ink3);margin-top:1px">'+r.m.c+', '+fD(r.m.d)+
  (r.q?', <span style="color:'+QM[r.q]+';font-weight:650">'+r.q+'</span>':'')+'</div><dl>'+
  '<dt>'+PL[S.perf]+'</dt><dd>'+fN(r.p?r.p.v:null)+(r.p&&r.p.e?' *':'')+'</dd>'+
  '<dt>'+AL[S.adopt][0]+'</dt><dd>'+(u==='%'?fN(r.a?r.a.v:null,3)+' %':u==='pts'?fN(r.a?r.a.v:null,2)+' pts':fT(r.a?r.a.v:null))+'</dd>'+
  '<dt>Intelligence</dt><dd>'+fN(r.m.i)+'</dd>'+
  '<dt>Agentique</dt><dd'+(r.m.a==null?' style="color:var(--co)"':'')+'>'+(r.m.a==null?'manquant':fN(r.m.a))+'</dd>'+
  '<dt>Coding</dt><dd>'+fN(r.m.k)+'</dd>'+
  '<dt>Prix 3:1</dt><dd>'+(r.m.p==null?'n.d.':'$'+fN(r.m.p,2))+'</dd>'+
  (r.m.s?'<dt>OpenRouter</dt><dd style="font-size:9.5px;font-weight:500">'+r.m.s+'</dd>':'')+'</dl>'+
  (r.a&&r.a.src==='mois'?'<div style="font-size:10px;color:var(--ink3);margin-top:7px">Adoption issue du détail mensuel (repli).</div>':'');
  t.style.display='block';const w=t.offsetWidth,h=t.offsetHeight;
  t.style.left=Math.min(e.clientX+15,innerWidth-w-10)+'px';
  t.style.top=Math.min(e.clientY+13,innerHeight-h-10)+'px'}

function table(ok){const k=S.sort,dir=S.dir;
  const gv=r=>k==='P'?r.P:k==='A'?(r.a?r.a.v:null):k==='q'?(r.q||'zz'):r.m[k];
  const rows=[...ok].sort((a,b)=>{const x=gv(a),y=gv(b);
    if(x==null&&y==null)return 0;if(x==null)return 1;if(y==null)return -1;
    return typeof x==='string'?String(x).localeCompare(String(y))*dir:(x-y)*dir});
  const u=AL[S.adopt][1];
  $('#tb').innerHTML=rows.slice(0,60).map(r=>'<tr'+(S.sel===r.m.n?' style="background:rgba(0,78,152,.08)"':'')+'>'+
   '<td class="l"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:'+col(r.m.c)+';margin-right:8px"></span><b style="font-weight:620">'+r.m.n+'</b><div style="font-size:10px;color:var(--ink3);margin-left:16px">'+r.m.c+'</div></td>'+
   '<td class="l">'+fD(r.m.d)+'</td>'+
   '<td class="l"><span class="qt" style="background:'+QM[r.q]+'1f;color:'+QM[r.q]+'">'+r.q+'</span></td>'+
   '<td>'+fN(r.p.v)+(r.p.e?' <span class="qt" style="background:rgba(245,158,11,.16);color:#92600a">est.</span>':'')+'</td>'+
   '<td>'+(u==='%'?fN(r.a.v,3)+'&nbsp;%':u==='pts'?fN(r.a.v,2):fT(r.a.v))+'</td>'+
   '<td>'+fN(r.m.i)+'</td><td'+(r.m.a==null?' style="color:var(--co)"':'')+'>'+(r.m.a==null?'n/d':fN(r.m.a))+'</td>'+
   '<td>'+fN(r.m.k)+'</td><td>'+(r.m.p==null?'n.d.':'$'+fN(r.m.p,2))+'</td>'+
   '<td class="l mono" style="font-size:10px;color:var(--ink2)">'+(r.m.s||'n.d.')+'</td></tr>').join('');
  $('#cnt').textContent=rows.length+' modèles positionnés'+(rows.length>60?', 60 premiers affichés':'')}

function render(){const ok=compute();$('#wl').textContent='('+S.wk+' sem.)';tiles(ok);matrix(ok);table(ok)}

$('#from').onchange=e=>{S.from=e.target.value;render()};
$('#to').onchange=e=>{S.to=e.target.value;render()};
$('#perf').onchange=e=>{S.perf=e.target.value;render()};
$('#adopt').onchange=e=>{S.adopt=e.target.value;render()};
$('#geo').onchange=e=>{S.geo=e.target.value;render()};
$('#wk').oninput=e=>{S.wk=+e.target.value;render()};
document.querySelectorAll('#sc button').forEach(b=>b.onclick=()=>{S.sc=b.dataset.v;
  document.querySelectorAll('#sc button').forEach(x=>x.classList.toggle('on',x===b));render()});
document.querySelectorAll('#ms button').forEach(b=>b.onclick=()=>{S.ms=b.dataset.v;
  document.querySelectorAll('#ms button').forEach(x=>x.classList.toggle('on',x===b));render()});
document.querySelectorAll('th[data-s]').forEach(th=>th.onclick=()=>{
  const k=th.dataset.s;if(S.sort===k)S.dir=-S.dir;else{S.sort=k;S.dir=-1}render()});
addEventListener('resize',()=>render());
render();
</script></body></html>
"""
open('out/aidm_dashboard.html','w',encoding='utf-8').write(HTML.replace('__DATA__', DATA))
print('ok', os.path.getsize('out/aidm_dashboard.html')//1024, 'KB')
