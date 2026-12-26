// ===== guardar la partida y repeticiones. Fuente: guardado/guardado.js (python3 guardado/armar.py la mete aquí; no editar esta parte a mano en index.html)
// Partida guardada = copia de todas las variables de la batalla nombradas en GDV. Una variable nueva que cambie durante la batalla
// (let o const) debe ir en GDV si importa al cargar, o en GDX si es dibujo o se recalcula sola. node guardado/prueba.js avisa si falta alguna.
var GDV=('UID VRPT U F RKI sup esup ai WIN STATS SURR DIF SBX SBXT sqn NOISE HEARD DRT DHN LRN LDZ CLK DOWN LAG BND SATJ SATCD EVT EVN EVQ CAN JTT JTM JTL LDTM LDM WX WXV WXH SQJC HEAL HWT HWN ENFC PADC PRKC MIS REB SQRB REBN BODY CPSEE '+
 'CPT CPM CPN CPC CPA CPQ CPG CASH CFS CFN CMP CMSV FALL HACD HMS BDR BDF SMK GREN GRN_N SMKT PPT HMVL MSH SHL HSN LMID LAU LMT HTT TRT TRNN TZT TZNT TRN KITN WIRE FTT WCT NVB UPG UCD DRPS UPCT AISH LOOTT IQC AMST AMSN CAST BCOL CASN GTR BCN '+
 'POLV TWR ANT FORT SUPP FAC AAS HOSP MORT MQE CSUP WALLS BLX DV FPV NET ATH PINGS ALT LOWSUP MNN MNSQ MNC MNT FXN DGT R2T CCN CCF MGO MBN HMGR HMC HMF HMT LDT LRT LD_ SQC SQCt CQN PIS TRA LTT LTV LTW LTB LTN LTC HACT SQT AMB ART RET FTM PSN RSN RSEN '+
 'FLR SQTT aT CT CMS SNN CONT ePlan INT INTS HIC AIS PRT NVK NVLT AFT NLOG NLOGV PLN LXS LXV MEC HBQ BHT FEX AHT CBT NVT AIC AIP SGL SGAT GFM grpKey GPT RID MGID MG BH THS thT OPR OPC ABT ABF GT DAY0 cam STC STT EWS DEC TRAN ARB ARBH ARQ FACX MINA MINQ MINT').split(' ');
// objetos fijos del mapa y tablas: no se copian; se guarda la ruta para volver a apuntar al mismo objeto
var GDA=()=>({HQ,DEP,VIL,HSL,MAPD,CMO,SLBC,K,WP,SQ,BASEP,WPMIN,REBW,PIST,NVP,HAW});
// lo que cambia dentro de esos objetos fijos
var GDP=()=>[...HQ.map((o,i)=>['HQ',i,o]),...DEP.map((o,i)=>['DEP',i,o])];
var GDN=new Set(['_fa','_nt','_ox','_oy','_cry','_vc','_sn','_mz','_s','_r','_tgC','_tgN','_m4']); // propias de esta sesión (reloj real, cachés)
var gdGet=n=>new Function('return '+n)(),gdSet=(n,v)=>new Function('v',n+'=v')(v);
var gdTry=n=>{try{return gdGet(n)}catch(e){return undefined}};
function gdAnclas(){const M=gdAnclas.m||new Map(),R_=GDA();if(gdAnclas.m)delete R_.MAPD;gdAnclas.m=M; // el mapa es fijo: se recorre una sola vez
 const w=(o,p,d)=>{if(!o||typeof o!='object'||M.has(o)&&p[0]!='HSL'||ArrayBuffer.isView(o)||o instanceof Map||o instanceof Set)return;M.set(o,p);if(d>0)for(const k in o)w(o[k],p.concat(k),d-1)};
 for(const n in R_)w(R_[n],[n],n=='HSL'?4:2);return M}
// huella del mapa: una partida o repetición solo sirve si el terreno y las casas son los mismos
function gdMapa(){if(gdMapa.v)return gdMapa.v;let h=2166136261;for(let i=0;i<TG.length;i++)h=Math.imul(h^TG[i],16777619);for(const H_ of HSL)h=Math.imul(h^Math.round(H_.h.x*8+H_.h.y*8192),16777619);return gdMapa.v=(h>>>0).toString(36)+'-'+HSL.length}
var gdB64={a(b){let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return btoa(s)},de(t){const s=atob(t),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b}};
var gdPlano=o=>{const p=Object.getPrototypeOf(o);return p===Object.prototype||p===null};
// lista de números: si casi todos son iguales solo se anotan los distintos
function gdNum(x){const b=x[0],D_=[];if(Number.isFinite(b))for(let i=1;i<x.length;i++)if(x[i]!==b){D_.push(i,x[i]);if(D_.length>x.length*.12+64)break}
 return Number.isFinite(b)&&D_.length<=x.length*.12+64&&D_.every(Number.isFinite)?['z',x.constructor.name,x.length,b,D_]:['t',x.constructor.name,gdB64.a(new Uint8Array(x.buffer,x.byteOffset,x.byteLength))]}
// grafo a texto. Valores: tal cual; [n] = objeto n; ['u'] undefined; ['x',t] número raro; ['@',ruta] objeto fijo
function gdSacar(){const A=gdAnclas(),ID=new Map(),N=[],Q=[],raros=[],base=new UNI(0,0,'inf',0,0,0);
 const v=(x,donde)=>{if(x===undefined)return['u'];if(typeof x=='number')return Number.isFinite(x)?x:['x',String(x)];if(x===null||typeof x!='object'){if(typeof x=='function'||typeof x=='symbol'||typeof x=='bigint'){raros.push(donde);return['u']}return x}
  const a=A.get(x);if(a)return['@',a];let i=ID.get(x);if(i==null){if(!(Array.isArray(x)||x instanceof Map||x instanceof Set||ArrayBuffer.isView(x)||x instanceof UNI||gdPlano(x))){raros.push(donde);return['u']}i=N.length;ID.set(x,i);N.push(null);Q.push(x,i,donde)}return[i]};
 const R_={};for(const n of GDV){const x=gdTry(n);if(x!==undefined)R_[n]=v(x,n)}
 const P=GDP().map(([n,i,o])=>{const q={};for(const k in o)if(o[k]===null||typeof o[k]!='object')q[k]=v(o[k],n);return[n,i,q]});
 // casas: ocupantes, puertas y marcas propias de la batalla
 const C=HSL.map((h,i)=>{const o={};let n=0;for(const k in h)if(k[0]=='_'){o[k]=v(h[k],'HSL.'+k);n++}const sl=h.slots.map(s=>s.id??0),dq=h.doors.map(d=>d.q||0);return n||sl.some(x=>x)||dq.some(x=>x)?[i,o,sl,dq]:0}).filter(Boolean);
 while(Q.length){const donde=Q.pop(),i=Q.pop(),x=Q.pop();let e;
  if(Array.isArray(x))e=['a',x.map(q=>v(q,donde+'[]'))];else if(x instanceof Map)e=['m',[...x].map(q=>[v(q[0],donde),v(q[1],donde+'{}')])];else if(x instanceof Set)e=['s',[...x].map(q=>v(q,donde))];
  else if(ArrayBuffer.isView(x))e=gdNum(x);
  else{const u=x instanceof UNI,o={};for(const k in x){if(GDN.has(k)&&u||k=='_m4'||k=='_rg'||k=='rg'&&donde.startsWith('BODY'))continue;const q=x[k];if(q===undefined&&!(u&&base[k]!==undefined))continue;o[k]=v(q,donde+'.'+k)}e=[u?'U':'o',o]}N[i]=e}
 return{R:R_,P,C,N,W:WEAR,raros}}
function gdMeter(S){const L=S.N,O=new Array(L.length),T={Uint8Array,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array,Uint8ClampedArray};
 // se deshacen los sellos de estructuras de la batalla recién creada antes de poner los de la guardada
 stReset();for(const w of WALLS)for(const c of w.ch)wlOff(c);const mio=new Map();
 for(const n in S.R){const r=S.R[n];if(!GDV.includes(n)||!Array.isArray(r)||typeof r[0]!='number')continue;const x=gdTry(n);if(x&&typeof x=='object')mio.set(r[0],x)}
 for(let i=0;i<L.length;i++){const e=L[i],m=mio.get(i),t=e[0];
  if(t=='a')O[i]=Array.isArray(m)?(m.length=0,m):[];else if(t=='m')O[i]=m instanceof Map?(m.clear(),m):new Map();else if(t=='s')O[i]=m instanceof Set?(m.clear(),m):new Set();
  else if(t=='t'||t=='z'){let a;if(t=='t')a=new T[e[1]](gdB64.de(e[2]).buffer);else{a=new T[e[1]](e[2]).fill(e[3]);for(let j=0;j<e[4].length;j+=2)a[e[4][j]]=e[4][j+1]}if(m&&m.length===a.length&&ArrayBuffer.isView(m)){m.set(a);O[i]=m}else O[i]=a}
  else if(t=='U')O[i]=mkU(e[1].id,e[1].s,e[1].k,0,0,0);else O[i]=m&&!Array.isArray(m)&&gdPlano(m)?(Object.keys(m).forEach(k=>delete m[k]),m):{}}
 const A=GDA(),v=x=>{if(!Array.isArray(x))return x;if(typeof x[0]=='number')return O[x[0]];if(x[0]=='x')return Number(x[1]);if(x[0]=='@'){let o=A;for(const k of x[1])o=o==null?o:o[k];return o??null}return undefined};
 for(let i=0;i<L.length;i++){const e=L[i],o=O[i],t=e[0];if(t=='a')for(const q of e[1])o.push(v(q));else if(t=='m')for(const q of e[1])o.set(v(q[0]),v(q[1]));else if(t=='s')for(const q of e[1])o.add(v(q));else if(t!='t'&&t!='z')for(const k in e[1])o[k]=v(e[1][k])}
 for(const n in S.R){if(!GDV.includes(n))continue;const x=v(S.R[n]);if(gdTry(n)!==x)try{gdSet(n,x)}catch(e){console.warn('guardado',n,e)}}
 for(const[n,i,q]of S.P){const o=A[n]&&A[n][i];if(o)for(const k in q)o[k]=v(q[k])}
 for(const h of HSL){for(const s of h.slots)s.id=null;for(const d of h.doors)d.q=0}
 for(const[i,o,sl,dq]of S.C){const h=HSL[i];if(!h)continue;for(const k in o)h[k]=v(o[k]);h.slots.forEach((s,j)=>s.id=sl[j]||null);h.doors.forEach((d,j)=>d.q=dq[j]||0)}
 for(const t of TRN)stampTr(t.pts);for(const e of STC.values())for(const[j]of e.C){nav[j]=1;cst[j]=0}
 for(const w of WALLS)for(const c of w.ch)if(c.on&&!c.dead)for(const[j]of c.cells||[]){WG[j]=1;nav[j]=1;cst[j]=0}
 NAVV++;WEAR.length=0;for(const m of S.W||[])wearAdd(m);arbSync(1);sel.clear();LASTU.clear();try{NVF=1;DNS=-1;dayTick()/* baseLay no: el suelo de las bases ya está hecho al abrir la página, y repetirlo añadía otra calle y otro estacionamiento */}catch(e){console.warn(e)}NLOGV++}
// ---------- compresión y almacén (IndexedDB)
var gdFlujo=async(b,F_)=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(F_)).arrayBuffer());
var gdZip=async t=>{const b=new TextEncoder().encode(t);try{return await gdFlujo(b,new CompressionStream('gzip'))}catch(e){return b}};
var gdUnz=async b=>new TextDecoder().decode(b[0]===31&&b[1]===139?await gdFlujo(b,new DecompressionStream('gzip')):b);
var GDB=null;
function gdBase(){return GDB||(GDB=new Promise((ok,no)=>{let r;try{r=indexedDB.open('frenteNorte',1)}catch(e){return no(e)}r.onupgradeneeded=()=>{const d=r.result;for(const n of['partidas','partidaD','reps','repD'])if(!d.objectStoreNames.contains(n))d.createObjectStore(n)};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error('bloqueado'))}),GDB.catch(()=>{GDB=null}),GDB)}
var gdTx=async(S,md,f)=>{const d=await gdBase();return new Promise((ok,no)=>{const t=d.transaction(S,md);let r;t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>no(t.error||new Error('sin espacio'));r=f(t)})};
var gdLista=async s=>{const L=await gdTx([s],'readonly',t=>t.objectStore(s).getAll());return(L||[]).sort((a,b)=>b.f-a.f)};
var gdLee=(s,k)=>gdTx([s],'readonly',t=>t.objectStore(s).get(k));
var gdBorraP=id=>gdTx(['partidas','partidaD'],'readwrite',t=>{t.objectStore('partidas').delete(id);t.objectStore('partidaD').delete(id)});
var gdBorraR=id=>gdTx(['reps','repD'],'readwrite',t=>{t.objectStore('reps').delete(id);t.objectStore('repD').delete(IDBKeyRange.bound(id+':',id+':~'))});
// ---------- guardar
var gdPuede=()=>started&&!over&&WIN==null&&!NETM&&!TEAMM&&!TUT&&!REP&&!(CMP&&CMP.wk); // el desafío semanal no se guarda: se podría repetir hasta que salga bien
var gdModo=()=>TUT?'Tutorial':CMP?`${CMP.free?'Misión':'Campaña'} · ${CMP.op.n}`:SBX?'Sandbox':NETM?'En línea':'Contra la IA · '+(['fácil','normal','difícil'][DIF]||'');
var GDT=0,GDO=0,GDW=[]; // GDW: esperan la próxima imagen ya dibujada
function gdFoto(w){return new Promise(ok=>{const t=setTimeout(()=>ok(''),600);GDW.push(()=>{clearTimeout(t);try{const c=document.createElement('canvas');c.width=w;c.height=Math.round(w*cv.height/cv.width);gdPinta(c);ok(c.toDataURL('image/jpeg',.72))}catch(e){ok('')}})})}
function gdPinta(c){const x=c.getContext('2d');x.imageSmoothingQuality='high';if(GLON&&GLC.width)x.drawImage(GLC,0,0,c.width,c.height);x.drawImage(cv,0,0,c.width,c.height)}
async function gdGuarda(auto){if(!gdPuede()||GDO)return false;GDO=1;try{simFin();/* termina el paso a medias del motor antes de copiar */const S=gdSacar(),raros=S.raros;delete S.raros;const txt=JSON.stringify(S),id=(auto?'auto':'p')+Date.now(),m={id,auto:auto?1:0,f:Date.now(),v:GAMEVER,map:gdMapa(),mdef:gdDef(),n:'',modo:gdModo(),gt:GT,tr:U.filter(u=>u.s==ME).length,en:STATS.lost[1-ME],cmp:CMP&&!CMP.free?JSON.stringify(CMSV):null};
  if(raros.length)console.warn('guardado: sin copiar',[...new Set(raros)].join(', '));m.img=await gdFoto(320);const z=await gdZip(txt);m.b=z.length;
  await gdTx(['partidas','partidaD'],'readwrite',t=>{t.objectStore('partidaD').put(z,id);t.objectStore('partidas').put(m,id)});GDT=GT;
  if(auto)for(const o of(await gdLista('partidas')).filter(o=>o.auto).slice(3))await gdBorraP(o.id);return true}finally{GDO=0}}
var gdError=e=>/quota|espacio/i.test(e&&(e.name+' '+e.message)||'')?'No queda espacio para guardar. Borra partidas o repeticiones viejas.':'No se pudo guardar: este navegador no deja guardar datos.';
// ---------- cargar: siempre con la página recién abierta, para no arrastrar nada de la batalla anterior
// mapa con el que se jugó: el id de uno del juego o la definición completa si es del editor
var gdDef=()=>Object.hasOwn(MAPAS,MDEF.id)&&MAPAS[MDEF.id]===MDEF?MDEF.id:JSON.stringify(MDEF),gdOtro=m=>(m.mdef||'norte')!==gdDef();
var gdRe=(m,o)=>{try{sessionStorage.setItem('fnMapa',m.mdef||'norte');sessionStorage.setItem('fnAbre',JSON.stringify(Object.assign(o,{re:1})))}catch(e){}location.reload();return new Promise(()=>{})};
var gdSirve=m=>!gdOtro(m)&&m.map!==gdMapa()?'El mapa cambió con una actualización y ya no se puede abrir.':'';
async function gdCarga(id,re){if(started){try{sessionStorage.setItem('fnAbre',JSON.stringify({p:id}))}catch(e){}backToMenu();return}
 const m=await gdLee('partidas',id),z=await gdLee('partidaD',id);if(!m||!z)throw new Error('Esa partida ya no está guardada.');if(gdOtro(m)){if(!re)return gdRe(m,{p:id});if(m.map!==gdMapa())throw new Error('No se pudo abrir el mapa de esta partida.')}const no=gdSirve(m);if(no)throw new Error(no);
 if(m.cmp){cmLoad();if(JSON.stringify(CMSV)!==m.cmp)throw new Error('Tu campaña avanzó después de guardar esta batalla. Para no perder ese avance, ya no se puede abrir.')}
 const S=JSON.parse(await gdUnz(z)),on=WX.on;gdAbre(S);WX.on=on;paused=1;$('p').textContent='Reanudar';GDT=GT;flash2('▶ Partida cargada y en pausa.'+(document.body.classList.contains('tch')?'':' Pulsa Espacio para seguir.'))}
var gdLetrero=t=>{const e=document.querySelector('#mload .bTit');if(e)e.textContent=t.toUpperCase()};
function gdAbre(S){ARN=0;CMPN=null;SBXN=S.R.SBX?1:0;DIF=S.R.DIF??DIF;U.length=0;startGame('ai');DAY0=0;/* las partidas viejas no traen DAY0 */gdLetrero('Abriendo la partida');gdMeter(S);sbUi();fcMenu();clampCam()}

// ---------- repeticiones: se graba lo mismo que se envía a un invitado en línea, 4 veces por segundo y solo lo que cambió, en trozos de 20 s
// que empiezan con un estado completo (así se puede saltar a cualquier momento). Se ven con el dibujo del invitado, sin simular nada.
var REP=null,GRA=null,GRCO=Promise.resolve(),GRON=(()=>{try{return localStorage.getItem('fnRep')!=='0'}catch(e){return true}})();
var GRP=.25,GRC=20,GRMAX=10,GRMB=200e6,GRMIN=30;
function grAbre(){GRA={id:'r'+Date.now(),t:0,ul:-1,clk:CLK,ch:[],t0:0,L:[],K:null,U:null,F:[],nl:NLOGV,b:0,img:'',net:null,f:Date.now(),n:0,modo:gdModo(),mdef:gdDef(),me:ME};gdLista('reps').then(async L=>{let b=0,n=0;for(const m of L){if(m.id===(GRA&&GRA.id))continue;if(m.dur<GRMIN){await gdBorraR(m.id);continue}if(m.keep)continue;b+=m.b;if(++n>=GRMAX||b>GRMB)await gdBorraR(m.id)}}).catch(()=>{})}
function grTick(){try{grTick_()}catch(e){console.warn('repetición',e);if(GRA)GRA.fin='x'}}
function grTick_(){if(REP||!started||TUT||self.FNW)return;if(!GRA){if(!GRON||over||WIN!=null&&!over)return;grAbre()}if(GRA.fin)return;const G=GRA,d=CLK-G.clk;G.clk=CLK;if(d>0&&d<2)G.t+=d;
 for(const f of F)if(!f._r){f._r=1;G.F.push([+G.t.toFixed(2),r1(f.x0),r1(f.y0),r1(f.x1),r1(f.y1),f.s,f.kind,+f.age.toFixed(2),+f.dur.toFixed(3),f.wk||0,f.mz||0])}
 if(over){grFoto1(true);grFin();return}if(G.t-G.ul<GRP||d<=0&&G.ul>=0)return;if(NETM=='guest'&&!G.net)return;grFoto1()}
function grFoto1(){const G=GRA,S=NETM=='guest'?Object.assign({},G.net):mkSnap(ME,null);if(!S||!S.U)return;G.net=null;for(const k of['t','F','TS','LQ','paused','WIN'])delete S[k];
 const full=!G.L.length,r=grDelta(G,S,full);r.t=+G.t.toFixed(2);G.ul=G.t;if(G.F.length){r.F=G.F;G.F=[]}const nn=Math.min(NLOGV-G.nl,NLOG.length,6);G.nl=NLOGV;if(nn>0)r.n=NLOG.slice(0,nn).reverse().map(e=>[e.t,e.ping||0]);
 const vw=cv.clientWidth/cam.z;r.c=[Math.round(cam.x+vw/2),Math.round(cam.y+cv.clientHeight/cam.z/2),Math.round(vw)];if(full){G.t0=r.t;r.bd=BODY.slice(-120).map(b=>[r1(b.x),r1(b.y),+(b.a||0).toFixed(2),b.s,b.k,b.rb?1:0])}G.L.push(r);if(G.t-G.t0>=GRC)grTrozo()}
// solo lo que cambió respecto al estado anterior (K = datos generales; U = unidades)
function grDelta(G,S,full){if(full){G.K={};G.U=new Map()}const k_={},L=[],nm=new Map();for(const k in S){if(k=='U')continue;const v=S[k];if(v===undefined)continue;const j=v!==null&&typeof v=='object'?JSON.stringify(v):v;if(G.K[k]!==j){k_[k]=v;G.K[k]=j}}
 for(const o of S.U){const pv=G.U.get(o.id),cur={};let d=null;for(const k in o){const v=o[k];if(v===undefined)continue;const j=v!==null&&typeof v=='object'?JSON.stringify(v):v;cur[k]=j;if(pv&&pv[k]!==j)(d||(d={id:o.id}))[k]=v}
  if(pv){for(const k in pv)if(!(k in cur)){d=d||{id:o.id};(d._r||(d._r=[])).push(k)}L.push(d||o.id)}else L.push(Object.assign({_n:1},o));nm.set(o.id,cur)}G.U=nm;return{K:k_,U:L}}
function grMezcla(P,r){const K=Object.assign({},P&&P.K,r.K),U_=new Map(),L=[];for(const e of r.U){let o;if(typeof e=='number')o=P&&P.U.get(e);else if(e._n){o=Object.assign({},e);delete o._n}else{const b=P&&P.U.get(e.id);if(b){o=Object.assign({},b,e);if(e._r)for(const k of e._r)delete o[k];delete o._r}}if(o){U_.set(o.id,o);L.push(o)}}return{K,U:U_,L,t:r.t,r}}
function grTrozo(){const G=GRA,L=G.L,n=G.ch.length;if(!L.length)return GRCO;G.L=[];G.ch.push(L[0].t);if(!G.img&&(L.some(r=>r.F&&r.F.length>8)||G.fin||n==8))gdFoto(320).then(i=>{G.img=G.img||i});
 return GRCO=GRCO.then(async()=>{const z=await gdZip(JSON.stringify(L));G.b+=z.length;const m={id:G.id,f:G.f,v:GAMEVER,map:gdMapa(),mdef:G.mdef,modo:G.modo,dur:L[L.length-1].t,ch:G.ch.slice(0,n+1),b:G.b,me:G.me,img:G.img,fin:G.fin||'',keep:0};await gdTx(['reps','repD'],'readwrite',t=>{t.objectStore('repD').put(z,G.id+':'+String(n).padStart(4,'0'));t.objectStore('reps').put(m,G.id)})}).catch(e=>{if(!G.err){G.err=1;console.warn('repetición',e);G.fin=G.fin||'x';flash2('⚠ La repetición dejó de grabarse: '+gdError(e))}})}
function grFin(){if(!GRA||GRA.fin)return GRCO;GRA.fin=over?(WIN===ME?'Victoria':'Derrota'):'Sin terminar';return grTrozo()}
{const f0=guestApply;guestApply=function(S){f0(S);if(GRA&&!REP)GRA.net=S}}

// ---------- ver una repetición
var grLlave=(id,n)=>id+':'+String(n).padStart(4,'0');
async function grLeeT(R_,n){if(n<0||n>=R_.m.ch.length)return null;let L=R_.C.get(n);if(L)return L;const z=await gdLee('repD',grLlave(R_.m.id,n));if(!z)throw new Error('Falta una parte de la repetición.');L=JSON.parse(await gdUnz(z));if(R_.C.size>4)for(const k of R_.C.keys())if(Math.abs(k-n)>2)R_.C.delete(k);R_.C.set(n,L);return L}
async function grVer(id,re){if(started){try{sessionStorage.setItem('fnAbre',JSON.stringify({r:id}))}catch(e){}backToMenu();return}
 const m=await gdLee('reps',id);if(!m)throw new Error('Esa repetición ya no existe.');if(gdOtro(m)){if(!re)return gdRe(m,{r:id});if(m.map!==gdMapa())throw new Error('No se pudo abrir el mapa de esta repetición.')}const no=gdSirve(m);if(no)throw new Error(no);const R_={m,C:new Map(),ci:0,i:0,A:null,B:null,t:0,v:1,all:1,seg:0,pausa:0,fin:0,F:[],esp:0,lm:null};await grLeeT(R_,0);
 REP=R_;NETM='guest';GSIDE=m.me||0;netSend=()=>{};U.length=0;document.body.classList.add('rep');startGame('guest');gdLetrero('Abriendo la repetición');repUI();await repIr(0)}
function repPon(X){const S=Object.assign({},X.K,{t:'s',F:[],U:X.L});guestApply(S);WIN=null;over='';paused=REP.pausa;for(const u of U)u.nx=u.ny=null}
// siguiente registro (puede estar en el trozo de al lado); undefined = todavía se está leyendo; null = no hay más
function repSig(R_){const L=R_.C.get(R_.ci);if(!L)return undefined;if(R_.i+1<L.length)return[R_.ci,R_.i+1,L[R_.i+1]];if(R_.ci+1>=R_.m.ch.length)return null;const N=R_.C.get(R_.ci+1);if(!N){grLeeT(R_,R_.ci+1).catch(e=>{R_.err=e});return undefined}return[R_.ci+1,0,N[0]]}
function repMira(R_){const n=repSig(R_);if(n===undefined){R_.B=undefined;return}R_.B=n?grMezcla(n[1]?R_.A:null,n[2]):null;R_.bn=n;if(n&&n[2].F)R_.F=n[2].F.slice()}
var repTiro=(f,t)=>F.push({x0:f[1],y0:f[2],x1:f[3],y1:f[4],s:f[5],kind:f[6],age:f[7]+Math.max(0,t-f[0]),dur:f[8],wk:f[9]||null,mz:MZD[f[10]]?f[10]:null});
function repTick(dt){const R_=REP;if(!R_||!R_.A)return;{const e=$('mload');if(R_.pausa||R_.esp||e&&!e.classList.contains('x')){repBar();return}}const d=dt*R_.v;if(R_.B===undefined)repMira(R_);
 if(R_.B===undefined){if(R_.err){flash2('⚠ '+R_.err.message);R_.pausa=paused=1;R_.err=null}repBar();return}
 let t=R_.t+d,ap=0,g=0;while(R_.B&&t>=R_.B.t&&g++<60){for(const f of R_.F)repTiro(f,t);R_.F=[];R_.A=R_.B;[R_.ci,R_.i]=R_.bn;ap=1;if(R_.A.r.n)for(const[x,p]of R_.A.r.n)flash2(x,p||undefined);repMira(R_);if(R_.B===undefined){t=R_.A.t;break}}
 if(R_.B===null){t=Math.min(t,R_.A.t);if(!R_.fin){R_.fin=1;R_.pausa=1}}R_.t=t;if(ap)repPon(R_.A);
 for(let i=0;i<R_.F.length;){if(R_.F[i][0]<=t){repTiro(R_.F[i],t);R_.F.splice(i,1)}else i++}
 guestTick(d);try{wearTick()}catch(e){}repMueve();repCam(dt);if(R_.fin)paused=1;repBar()}
// posición intermedia entre dos registros
function repMueve(){const R_=REP,A=R_.A,B=R_.B;if(!A)return;const k=B?Math.max(0,Math.min(1,(R_.t-A.t)/Math.max(.01,B.t-A.t))):0,l=(o,a,b,S_)=>{if(!a||a.x==null)return;if(!b||b.x==null||Math.abs(a.x-b.x)+Math.abs(a.y-b.y)>S_){o.x=a.x;o.y=a.y}else{o.x=a.x+(b.x-a.x)*k;o.y=a.y+(b.y-a.y)*k}};
 for(const u of U){const a=A.U.get(u.id),b=B&&B.U.get(u.id);l(u,a,b,140);if(u.dr&&a&&a.dr){if(u.dr===a.dr)u.dr=Object.assign({},a.dr);l(u.dr,a.dr,b&&b.dr,160)}}
 if(A.K.RB){const M=B&&B.K.RB!==A.K.RB?new Map((B.K.RB||[]).map(q=>[q.id,q])):null;if(M){const N=new Map(A.K.RB.map(q=>[q.id,q]));for(const q of REB)l(q,N.get(q.id),M.get(q.id),60)}}
 for(const[n,L]of[['FPV',FPV],['DOWN',DOWN]]){const a=A.K[n],b=B&&B.K[n];if(!a||!b||a===b||a.length!==b.length||L.length!==a.length)continue;for(let i=0;i<L.length;i++){if(L[i]===a[i])L[i]=Object.assign({},a[i]);l(L[i],a[i],b[i],90)}}}
function repCam(dt){const R_=REP;if(!R_.seg||!R_.A.r.c)return;const a=R_.A.r.c,b=R_.B&&R_.B.r.c||a,k=R_.B?Math.max(0,Math.min(1,(R_.t-R_.A.t)/Math.max(.01,R_.B.t-R_.A.t))):0,f=i=>a[i]+(b[i]-a[i])*k,w=Math.max(20,f(2)),z=Math.min(ZMX,cv.clientWidth/w);cam.z=z;cam.x=f(0)-cv.clientWidth/z/2;cam.y=f(1)-cv.clientHeight/z/2;clampCam()}
async function repIr(t){const R_=REP;if(!R_)return;const tk=R_.tk=(R_.tk||0)+1;t=Math.max(0,Math.min(R_.m.dur,t));R_.esp=1;let n=0;while(n+1<R_.m.ch.length&&R_.m.ch[n+1]<=t)n++;let L;try{L=await grLeeT(R_,n)}catch(e){R_.esp=0;flash2('⚠ '+e.message);return}if(REP!==R_||R_.tk!==tk)return;
 let X=grMezcla(null,L[0]),i=0;while(i+1<L.length&&L[i+1].t<=t)X=grMezcla(X,L[++i]);
 // se borra lo que quedó del momento anterior para que no aparezcan cuerpos ni explosiones falsas
 for(const w of WALLS)for(const c of w.ch)wlOff(c);WALLS=[];byId.clear();U.length=0;LASTU.clear();MINA=[];for(const Z of[REB,HMS,MIS,F,PT,DEC,RAG,GREN,PINGS,BLX,CFX,FPV,BODY,KILM])Z.length=0;CBTM.clear();for(const k in NLAST)delete NLAST[k];
 for(const b of L[0].bd||[])BODY.push({x:b[0],y:b[1],a:b[2],s:b[3],k:b[4],t:99,rb:b[5]});
 R_.A=X;R_.ci=n;R_.i=i;R_.t=Math.max(t,X.t);R_.fin=0;R_.F=[];repPon(X);repMira(R_);R_.F=R_.F.filter(f=>f[0]>R_.t);repMueve();if(R_.seg)repCam(0);else if(!R_.cam1){R_.cam1=1;R_.seg=1;repCam(0);R_.seg=0}R_.esp=0;repBar(1)}
function repUI(){const m=REP.m,b=document.createElement('div');b.id='repB';b.innerHTML=`<div class="rL"><button id="rpP" title="Espacio"></button><span id="rpT"></span><input id="rpS" type="range" min="0" max="${Math.max(1,m.dur)}" step=".1" value="0" aria-label="Momento de la repetición"><span id="rpD">${fmtT(m.dur)}</span></div><div class="rL"><span class="rG" id="rpV"></span><button id="rpA" title="Ver a todos o solo lo que tus tropas veían"></button><button id="rpC" title="Mover la cámara tú o seguir la que usaste en la partida"></button><button id="rpG"></button><button id="rpH" title="Tecla H">${document.body.classList.contains('tch')?'Ocultar panel':'Ocultar panel (H)'}</button><button id="rpX">Salir</button></div>`;document.body.appendChild(b);
 $('rpP').onclick=repPausa;$('rpV').innerHTML=[.5,1,2,4,8].map(v=>`<button data-v="${v}">${v==.5?'½':v}×</button>`).join('');$('rpV').onclick=e=>{const v=+(e.target.dataset||{}).v;if(v){REP.v=v;repBar(1)}};
 $('rpA').onclick=()=>{REP.all=REP.all?0:1;for(const u of U)u._vc=undefined;repBar(1)};$('rpC').onclick=()=>{REP.seg=REP.seg?0:1;if(REP.seg)repCam(0);repBar(1)};$('rpG').onclick=()=>GV?gvFin():gvIni();$('rpH').onclick=()=>repOcul();$('rpX').onclick=()=>repSale();
 const s=$('rpS');s.oninput=()=>{REP.lm=+s.value;$('rpT').textContent=fmtT(REP.lm)};s.onchange=()=>{const t=+s.value;REP.lm=null;s.blur();repIr(t)};if(typeof MediaRecorder=='undefined'||!cv.captureStream)$('rpG').hidden=true;b.addEventListener('mousedown',e=>e.stopPropagation());repBar(1)}
function repPausa(){const R_=REP;if(R_.fin){R_.pausa=paused=0;repIr(0);return}R_.pausa=paused=R_.pausa?0:1;repBar(1)}
var repOcul=()=>{if(document.body.classList.toggle('repH')){const d=document.createElement('div');d.id='repHint';d.textContent=document.body.classList.contains('tch')?'Toca la pantalla para mostrar el panel':'Pulsa H para mostrar el panel';document.body.appendChild(d);setTimeout(()=>d.remove(),2200)}};
async function repSale(){if(GV)await gvFin();backToMenu()}
function repBar(f){const R_=REP,e=$('rpS');if(!e||!f&&!((R_.nb=(R_.nb||0)+1)%8==0))return;if(R_.lm==null){e.value=R_.t;setT('rpT',fmtT(R_.t))}setT('rpP',R_.fin?'⟳ Desde el inicio':R_.pausa?'▶ Seguir':'❚❚ Pausa');if(f){for(const b of $('rpV').children)b.classList.toggle('on',+b.dataset.v===R_.v);$('rpA').textContent=R_.all?'Ves a todos':'Solo lo que viste';$('rpC').textContent=R_.seg?'Cámara de la partida':'Cámara libre'}setT('rpG',GV?`▣ Terminar video ${fmtT((performance.now()-GV.t)/1000)}`:'◎ Grabar video')}
// teclas propias de la repetición, antes que las del juego
if(!self.FNW)addEventListener('keydown',e=>{if(!REP||e.target&&e.target.id=='rpS'&&/^Arrow/.test(e.key))return;const k=e.key.toLowerCase();if(k==' '){repPausa()}else if(k=='h')repOcul();else if(k=='escape'){if(document.body.classList.contains('repH'))repOcul()}else if(/^[1-9]$/.test(k)||k=='t');else return;e.preventDefault();e.stopImmediatePropagation()},true);
if(!self.FNW)addEventListener('pointerdown',e=>{if(REP&&e.pointerType=='touch'&&document.body.classList.contains('repH')&&!$('repHint'))repOcul()},true);

// ---------- video para compartir: mapa y sonido de la batalla, sin el panel
var GV=null;
function gvIni(){try{const c=document.createElement('canvas'),k=Math.min(1,1920/cv.width,1080/cv.height);c.width=Math.round(cv.width*k/2)*2;c.height=Math.round(cv.height*k/2)*2;const st=c.captureStream(30);let a=null;try{if(SND.ctx&&SND.master){a=SND.ctx.createMediaStreamDestination();SND.master.connect(a);for(const t of a.stream.getAudioTracks())st.addTrack(t)}}catch(e){a=null}
 const ty=['video/mp4;codecs=avc1.42E028,mp4a.40.2','video/mp4;codecs=avc1.42E028','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t)),r=new MediaRecorder(st,{mimeType:ty,videoBitsPerSecond:8e6}),D_=[];r.ondataavailable=e=>{if(e.data&&e.data.size)D_.push(e.data)};GV={c,r,a,t:performance.now(),D:D_,ty,st};gvPinta();r.start(1000);repBar(1)}catch(e){console.warn(e);GV=null;flash2('⚠ Este navegador no deja grabar video.')}}
function gvPinta(){const c=GV.c;gdPinta(c);const x=c.getContext('2d'),h=Math.round(c.height*.028);x.font=`700 ${h}px 'Barlow Semi Condensed',Barlow,sans-serif`;x.textBaseline='bottom';x.fillStyle='rgba(0,0,0,.5)';x.fillText('FRENTE NORTE',h*.8+1,c.height-h*.6+1);x.fillStyle='rgba(233,243,227,.8)';x.fillText('FRENTE NORTE',h*.8,c.height-h*.6)}
function gvFin(){const G=GV;if(!G)return Promise.resolve();return new Promise(ok=>{G.r.onstop=()=>{const mp=/mp4/.test(G.ty);gdBaja(new Blob(G.D,{type:mp?'video/mp4':'video/webm'}),`frente-norte-${new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')}.${mp?'mp4':'webm'}`);flash2('✔ Video guardado en tus descargas.');ok()};GV=null;try{if(G.a)SND.master.disconnect(G.a)}catch(e){}G.r.stop();for(const t of G.st.getTracks())t.stop();repBar(1)})}
function gdBaja(b,n){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
// después de cada cuadro dibujado
function gdCuadro(){if(!GDW)return;if(GDW.length)for(const f of GDW.splice(0))f();if(GV)gvPinta();if(!REP&&GT-GDT>240&&gdPuede()&&!paused&&!GDO){GDT=GT;gdGuarda(1).catch(e=>{if(!gdCuadro.e){gdCuadro.e=1;flash2('⚠ Guardado automático: '+gdError(e))}})}}

// ---------- archivo de repetición para mandar a otra persona
async function grSaca(m){const D_=[];for(let i=0;i<m.ch.length;i++)D_.push(gdB64.a(await gdLee('repD',grLlave(m.id,i))));gdBaja(new Blob([JSON.stringify({fn:'rep1',m,D:D_})],{type:'application/octet-stream'}),`repeticion-${new Date(m.f).toISOString().slice(0,10)}-${m.id.slice(-5)}.fnrep`)}
async function grMete(file){let o;try{o=JSON.parse(await file.text())}catch(e){}const m=o&&o.fn==='rep1'&&o.m;if(!m||!Array.isArray(o.D)||!Array.isArray(m.ch)||o.D.length!==m.ch.length||!o.D.length)throw new Error('Ese archivo no es una repetición de Frente Norte.');
 const q={id:'r'+Date.now()+'x',f:+m.f||Date.now(),v:String(m.v).slice(0,12),map:String(m.map),mdef:String(m.mdef||'norte').slice(0,400000),modo:String(m.modo).slice(0,60),dur:+m.dur||0,ch:m.ch.map(Number),b:0,me:m.me?1:0,img:/^data:image\/jpeg;base64,[\w+/=]+$/.test(m.img)?m.img:'',fin:String(m.fin||'').slice(0,20),keep:1,de:1};const no=gdSirve(q);if(no)throw new Error('Esa repetición es de otra versión del mapa y no se puede ver aquí.');
 const D_=o.D.map(t=>gdB64.de(t));q.b=D_.reduce((a,d)=>a+d.length,0);await gdTx(['reps','repD'],'readwrite',t=>{D_.forEach((d,i)=>t.objectStore('repD').put(d,grLlave(q.id,i)));t.objectStore('reps').put(q,q.id)})}

// ---------- ventana de partidas y repeticiones
var gdEsc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
var gdHace=f=>{const d=new Date(f),h=new Date(),a=d.toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'}),D0=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(),n=Math.round((D0(h)-D0(d))/864e5);return n==0?'Hoy, '+a:n==1?'Ayer, '+a:d.toLocaleDateString('es',{day:'numeric',month:'short'})+', '+a};
var gdMB=b=>b<1e6?Math.max(1,Math.round(b/1e3))+' KB':(b/1e6).toFixed(1)+' MB';
var GDTB='p';
async function gdPinta2(){const L=$('gdL');if(!L)return;for(const b of $('gdTb').children)b.classList.toggle('on',b.dataset.t==GDTB);$('gdNew').hidden=GDTB!='p'||!gdPuede();$('gdImp').hidden=GDTB!='r'||started;let P;try{P=await gdLista(GDTB=='p'?'partidas':'reps')}catch(e){L.innerHTML='<p class="gdV">Este navegador no deja guardar datos. Prueba fuera del modo privado o con el programa para Windows.</p>';return}
 const act=GRA&&GRA.id;P=P.filter(m=>GDTB=='p'||m.id!==act||over).filter(m=>GDTB=='p'||m.dur>=GRMIN||m.keep);if(!P.length){L.innerHTML=`<p class="gdV">${GDTB=='p'?'No hay partidas guardadas. En una batalla contra la IA, abre el menú de pausa y pulsa «Guardar partida». También se guarda sola cada 4 minutos y al salir.':GRON?'Todavía no hay repeticiones. Cada batalla se graba sola y aparece aquí al terminar.':'La grabación está desactivada. Actívala en el menú de pausa.'}</p>`;return}
 L.innerHTML=P.map(m=>{const no=gdSirve(m),im=/^data:image\/jpeg;base64,[\w+/=]+$/.test(m.img||'')?`<img src="${m.img}" alt="">`:'<span class="gdN"></span>';
  return`<div class="gdF" data-id="${gdEsc(m.id)}">${im}<div class="gdI"><b>${gdEsc(m.n||m.modo)}</b><small>${gdHace(m.f)}${m.auto?' · automática':''}${m.de?' · importada':''}</small><small>${GDTB=='p'?`Minuto ${fmtT(m.gt)} · ${+m.tr||0} tropas · ${+m.en||0} abatidos`:`Dura ${fmtT(m.dur)}${m.fin&&m.fin!='x'?' · '+gdEsc(m.fin):''} · ${gdMB(m.b)}`}</small>${no?`<small class="gdM">${no}</small>`:''}</div><div class="gdA">${no?'':`<button data-a="ab" class="p">${GDTB=='p'?'Cargar':'▶ Ver'}</button>`}${GDTB=='r'?`<button data-a="kp">${m.keep?'★ Conservada':'Conservar'}</button><button data-a="sa">⬇ Archivo</button>`:''}<button data-a="bo" class="d">Borrar</button></div></div>`}).join('')}
function gdDi(t,mal){const e=$('gdS');e.textContent=t||'';e.classList.toggle('mal',!!mal)}
function gdMuestra(t){if(t)GDTB=t;$('gdBox').hidden=false;gdDi(GDTB=='r'?`Se conservan las últimas ${GRMAX}. Marca «Conservar» en las que no quieras perder.`:'');gdPinta2()}
async function gdClic(e){const b=e.target.closest('button[data-a]'),f=b&&b.closest('.gdF');if(!b||b.disabled)return;const id=f.dataset.id,a=b.dataset.a,p=GDTB=='p';try{
  if(a=='bo'){if(b.dataset.ok!='1'){b.dataset.ok='1';b.textContent='¿Seguro?';setTimeout(()=>{if(b.isConnected){b.dataset.ok='';b.textContent='Borrar'}},3500);return}await(p?gdBorraP:gdBorraR)(id);gdPinta2()}
  else if(a=='ab'){if(started&&!REP&&!over&&!p&&b.dataset.ok!='1'){b.dataset.ok='1';b.textContent='¿Salir de la batalla?';return}b.disabled=true;gdDi(p?'Abriendo la partida…':'Abriendo la repetición…');await(p?gdCarga:grVer)(id);$('gdBox').hidden=true;$('gm').hidden=true}
  else if(a=='kp'){const m=await gdLee('reps',id);m.keep=m.keep?0:1;await gdTx(['reps'],'readwrite',t=>t.objectStore('reps').put(m,id));gdPinta2()}
  else if(a=='sa'){gdDi('Preparando el archivo…');await grSaca(await gdLee('reps',id));gdDi('Archivo guardado en tus descargas. Quien lo reciba lo abre desde esta ventana con «Abrir archivo».')}}
 catch(x){console.warn(x);b.disabled=false;REP=started?REP:null;gdDi(x.message||'No se pudo abrir.',1)}}
function gdMenu(){const G=$('gmGd');if(!G)return;const p=gdPuede();G.hidden=!p;$('gmCg').hidden=!!NETM||!!TUT;$('gmGd').textContent='⬇ Guardar partida';$('gmRp').textContent='◎ Grabar repeticiones: '+(GRON?'activado':'desactivado');$('gmRp').hidden=!!TUT}
async function gdBoton(b){b.disabled=true;b.textContent='Guardando…';try{const ok=await gdGuarda(0);b.textContent=ok?'✔ Partida guardada':'No se pudo guardar'}catch(e){console.warn(e);b.textContent=gdError(e)}b.disabled=false;gdPinta2()}
async function gdResumen(){const e=$('lobGd');if(!e)return;let t='Las batallas contra la IA se guardan solas';try{const P=(await gdLista('partidas')).filter(m=>!gdSirve(m));if(P.length){t=`Última: ${gdHace(P[0].f).toLowerCase()} · minuto ${fmtT(P[0].gt)}`;const c=$('lobCont');if(c){c.hidden=false;c.querySelector('small').textContent=`${P[0].n||P[0].modo} · ${gdHace(P[0].f).toLowerCase()} · minuto ${fmtT(P[0].gt)}`;c.onclick=async()=>{if(c.disabled)return;c.disabled=true;lobbyMsg('Abriendo la partida…');try{await gdCarga(P[0].id);lobbyMsg('')}catch(x){console.warn(x);REP=null;lobbyMsg('⚠ '+(x.message||'No se pudo abrir la partida.'))}c.disabled=false}}}}catch(x){}e.lastChild.textContent=t}
function gdInicio(){const d=document.createElement('div');d.id='gdBox';d.hidden=true;d.innerHTML='<div id="gdCard"><div class="cmT"><div id="gdTb"><button data-t="p">Partidas guardadas</button><button data-t="r">Repeticiones</button></div><button id="gdX">Cerrar</button></div><div id="gdS" role="status"></div><div class="gdH"><button id="gdNew" class="p">Guardar esta partida</button><button id="gdImp">Abrir archivo de repetición</button><input id="gdFl" type="file" accept=".fnrep" hidden></div><div id="gdL"></div></div>';document.body.appendChild(d);
 $('gdTb').onclick=e=>{const t=e.target.dataset.t;if(t)gdMuestra(t)};$('gdX').onclick=()=>{d.hidden=true};d.addEventListener('mousedown',e=>{if(e.target===d)d.hidden=true});addEventListener('keydown',e=>{if(e.key=='Escape'&&!d.hidden){d.hidden=true;e.stopImmediatePropagation()}},true);$('gdL').onclick=gdClic;$('gdNew').onclick=async()=>{await gdBoton($('gdNew'));setTimeout(()=>$('gdNew').textContent='Guardar esta partida',2500)};
 $('gdImp').onclick=()=>$('gdFl').click();$('gdFl').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{await grMete(f);gdDi('Repetición añadida.');gdPinta2()}catch(x){gdDi(x.message,1)}};
 const nb=(id,t,p,cl)=>{const b=document.createElement('button');b.id=id;b.textContent=t;if(cl)b.className=cl;p.after(b);return b};
 nb('gmRp','',$('gmMente')).onclick=()=>{GRON=!GRON;try{localStorage.setItem('fnRep',GRON?'1':'0')}catch(e){}if(!GRON&&GRA&&!GRA.fin)grFin();gdMenu()};nb('gmCg','▶ Partidas guardadas y repeticiones',$('gmRes')).onclick=()=>gdMuestra('p');nb('gmGd','⬇ Guardar partida',$('gmRes')).onclick=()=>gdBoton($('gmGd'));
 const l=document.createElement('button');l.id='lobGd';l.className='mnC ancha';l.innerHTML='<svg class="mnI" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h13l3 3v13H4zM8 4v5h7V4M8 20v-6h8v6"/></svg><b>Partidas guardadas y repeticiones</b><small></small>';$('lobGdP').replaceWith(l);l.onclick=()=>gdMuestra('p');gdResumen();
 const er=document.createElement('button');er.id='endRep';er.className='sec';er.textContent='▶ Ver repetición';er.hidden=true;$('endView').after(er);er.onclick=async()=>{er.disabled=true;await GRCO;grVer(GRA.id).catch(()=>{})};
 {const f0=gmShow;gmShow=function(v){if(REP)return;f0(v);if(v)gdMenu()}}{const f0=endFill;endFill=function(){f0();er.hidden=!GRA||GRA.t<GRMIN||GRA.fin=='x'}}
 // al salir de una batalla se guarda sola y se cierra la grabación antes de cambiar de página
 {const f0=backToMenu;let ya=0;backToMenu=function(){if(ya)return;ya=1;const E=[];if(!REP){if(started&&gdPuede()&&GT>20)E.push(gdGuarda(1).catch(()=>{}));if(GRA)E.push(Promise.resolve(grFin()).catch(()=>{}))}if(!E.length)return f0();Promise.race([Promise.all(E),new Promise(r=>setTimeout(r,2500))]).then(f0)}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&gdPuede()&&GT-GDT>45)gdGuarda(1).catch(()=>{})});
 let a=null;try{a=JSON.parse(sessionStorage.getItem('fnAbre')||'null');sessionStorage.removeItem('fnAbre')}catch(e){}if(a)(a.p?gdCarga(a.p,a.re):grVer(a.r,a.re)).catch(e=>{REP=null;gdMuestra(a.p?'p':'r');gdDi(e.message,1)})}
if(!self.FNW)try{gdInicio()}catch(e){console.warn('guardado',e)}
