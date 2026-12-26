// ===== MOTOR NORTE: motor gráfico propio (WebGL2). El mundo entero se dibuja en la tarjeta gráfica en una sola escena 3D:
// geometría -> sombras del sol -> luz -> luces puntuales -> partículas -> brillo, color y suavizado.
// La simulación, la IA, la red y los menús del juego siguen igual: el motor solo recibe qué hay que dibujar.
// Este archivo es la fuente: motor/armar.py lo mete en index.html. Sin tarjeta gráfica (o si algo falla) el juego usa el dibujo de siempre.
//
// Capas de cada cuadro:
//   MN.ug  lienzo 2D "de suelo": marcas, cuerpos, órbitas de selección... recibe luz y sombras y queda debajo de los modelos
//   mundo  mallas de m4Put, soldados con huesos, árboles, casas, pasto
//   g      lienzo 2D "de encima": barras, símbolos, órdenes, textos
const MNH0=-6,MNHS=76; // alturas que entran en la profundidad: de -6 a 70
{
const S=`#version 300 es
precision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;
uniform vec4 uC;uniform vec4 uO;uniform vec4 uS;uniform vec4 uT;uniform vec2 uZ;
// uC: centro x,y y escala kx,ky. uO: corrimiento, altura de la cámara, inclinación 3D. uS: sombra x,y por altura, medio ancho de la zona. uT: tiempo, luz de día, viento
float wOf(float h){return (uO.z-h*uO.w)/uO.z;}
float zOf(float h){return 1.-2.*(h+6.)/76.;}
float hOf(float d){return (1.-d)*76.-6.;}
vec4 proj(vec2 p,float h,float l){float w=wOf(h);return vec4((p-uC.xy)*uC.zw+uO.xy*w,w*zOf(h+l),w);}
vec2 posOf(vec2 ndc,float h){return uC.xy+(ndc-uO.xy)/uC.zw*wOf(h);}
vec4 sproj(vec2 p,float h,float l){vec2 q=uC.xy+(p-uC.xy)*wOf(h+l)/wOf(h)+uS.xy*(h+l);return vec4((q-uZ)/uS.zw,zOf(h+l),1.);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vno(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
const GOUT=`layout(location=0)out vec4 oA;layout(location=1)out vec4 oN;
void put(vec3 al,vec3 n,float mat,float id){oA=vec4(al,mat);oN=vec4(normalize(n).xy*.5+.5,1.,id/16.);}
`;
let gl=null,P={},FB={},TX={},cap={},W_=0,H_=0,scl=1,quad=null,lastLost=0;
const prog=(n,vs,fs,sh)=>{const mk=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,S+s);gl.compileShader(o);return o};const p=gl.createProgram();const a=mk(gl.VERTEX_SHADER,vs),b=mk(gl.FRAGMENT_SHADER,fs);gl.attachShader(p,a);gl.attachShader(p,b);for(let i=0;i<8;i++)gl.bindAttribLocation(p,i,'a'+i);gl.linkProgram(p);PRG.push([n,p,a,b])};
// se mandan a compilar todos juntos (la tarjeta los hace en paralelo) y recién después se revisan: revisar de a uno obliga a esperarlos en fila
const PRG=[],progFin=()=>{for(const[n,p,a,b]of PRG){if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(n+': '+(gl.getShaderInfoLog(a)||gl.getShaderInfoLog(b)||gl.getProgramInfoLog(p)));const u={},c=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<c;i++){const a=gl.getActiveUniform(p,i),k=a.name.replace('[0]','');u[k]=gl.getUniformLocation(p,a.name)}P[n]={p,u}}PRG.length=0};
const FSQ='out vec2 v;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;v=q;gl_Position=vec4(q*2.-1.,0.,1.);}';
const DEP='void main(){}';
function shaders(){
 // ---- suelo: los cuadros del mapa, con relieve fino sacado de la propia textura y agua animada
 prog('sue','layout(location=0)in vec4 a0;out vec2 v;out vec2 p;void main(){v=a0.zw;p=a0.xy;gl_Position=proj(a0.xy,0.,0.);gl_Position.z=.999*gl_Position.w;}',GOUT+`in vec2 v;in vec2 p;uniform sampler2D s;uniform sampler2D wm;uniform vec4 uM;
 void main(){vec3 c=texture(s,v).rgb;vec2 e=1./vec2(textureSize(s,0));float lod=max(1.,length(fwidth(v)/e));e*=lod;
  vec4 A=texture(s,v-vec2(e.x,0)),B=texture(s,v+vec2(e.x,0)),D=texture(s,v-vec2(0,e.y)),F=texture(s,v+vec2(0,e.y));const vec3 L=vec3(.3,.59,.11);vec2 g=clamp(vec2(dot(A.rgb-B.rgb,L),dot(D.rgb-F.rgb,L))*uM.z,-.8,.8);
  // la transparencia del cuadro guarda la altura de las calles (viMN): 0,3 por unidad; el cuadro mide 128
  g+=clamp(vec2(A.a-B.a,D.a-F.a)/(.3*256.*e),-1.4,1.4);
  float w=texture(wm,p/uM.xy).r;float n1=vno(p*.021),n2=vno(p*.09+7.);c*=.9+.2*mix(n1,n2,.45);
  c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.74)*vec3(1.,.97,.97);
  if(w>.5){float t=uT.x;vec2 q=p*.55;vec2 g1=vec2(vno(q+vec2(t*.55,t*.2))-vno(q+vec2(.35,0)+vec2(t*.55,t*.2)),vno(q+vec2(t*.55,t*.2))-vno(q+vec2(0,.35)+vec2(t*.55,t*.2)));q=p*1.7+11.;g1+=.6*vec2(vno(q-vec2(t*.8,t*.5))-vno(q+vec2(.35,0)-vec2(t*.8,t*.5)),vno(q-vec2(t*.8,t*.5))-vno(q+vec2(0,.35)-vec2(t*.8,t*.5)));
   put(mix(c,vec3(.13,.2,.2),.62),vec3(g1*.75,1.),.25,0.);return;}
  put(c,vec3(g,1.),1.,0.);}`);
 // ---- lienzo de suelo
 prog('cap','out vec2 v;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;v=q;gl_Position=vec4(q*2.-1.,.998,1.);}','in vec2 v;uniform sampler2D s;layout(location=0)out vec4 oA;void main(){oA=texture(s,vec2(v.x,1.-v.y));if(oA.a<.004)discard;}');
 // ---- mallas
 const MV=`layout(location=0)in vec3 a0;layout(location=1)in vec4 a1;layout(location=2)in vec4 a2;layout(location=3)in vec2 a3;
 layout(location=4)in vec4 a4;layout(location=5)in vec4 a5;layout(location=6)in vec4 a6;
 `;
 prog('mal',MV+`out vec3 n;out vec3 c;out vec2 uv;out vec2 lp;flat out float ti;flat out vec3 k;out float ao;
 void main(){float C=cos(a4.w),Z=sin(a4.w);vec3 q=a0*a5.x;vec2 p=vec2(C*q.x-Z*q.y,Z*q.x+C*q.y)+a4.xy;n=vec3(C*a1.x-Z*a1.y,Z*a1.x+C*a1.y,a1.z);c=a2.rgb;ti=floor(a2.a*255.+.5);uv=a3/64.;ao=a1.w;k=vec3(a5.z,a5.w,a6.x);lp=a0.xy*2.+a0.z;gl_Position=proj(p,q.z+a4.z,a5.y);}`,
 GOUT+`in vec3 n;in vec3 c;in vec2 uv;in vec2 lp;flat in float ti;flat in vec3 k;in float ao;uniform sampler2DArray tx;uniform float uX;
 void main(){if(uX>.5&&ign(gl_FragCoord.xy)>.55)discard;if(k.y<.99&&ign(gl_FragCoord.xy)>k.y)discard;vec3 al=c;if(ti<254.)al=texture(tx,vec3(uv,ti)).rgb;al*=.93+.14*vno(lp*3.);vec3 N=normalize(n);if(N.z<-.2)N=-N;put(al*k.x*(.45+.55*ao),N,.75,k.z);}`);
 prog('malS',MV+'void main(){float C=cos(a4.w),Z=sin(a4.w);vec3 q=a0*a5.x;vec2 p=vec2(C*q.x-Z*q.y,Z*q.x+C*q.y)+a4.xy;gl_Position=sproj(p,q.z+a4.z,a5.y);}',DEP);
 // ---- soldados: huesos en la tarjeta y mezcla continua entre poses
 const SV=`layout(location=0)in vec3 a0;layout(location=1)in vec4 a1;layout(location=2)in vec4 a2;layout(location=3)in vec4 a3;layout(location=4)in vec4 a4;layout(location=5)in vec4 a5;layout(location=6)in vec4 a6;layout(location=7)in vec3 a7;uniform sampler2D bn;
 // a0 pos, a1 normal, a2 color propio, a3 color enemigo, a7 huesos y peso
 vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.yzw,cross(q.yzw,v)+q.x*v);}
 void bone(int row,vec3 P_,vec3 N_,out vec3 p,out vec3 n,out float ok){int a=int(a7.x+.5)*2,b=int(a7.y+.5)*2;vec4 q=texelFetch(bn,ivec2(a,row),0),t=texelFetch(bn,ivec2(a+1,row),0);ok=dot(q,q)>.3?1.:0.;p=rot(q,P_)+t.xyz;n=rot(q,N_);
  if(a7.z<.99){vec4 q2=texelFetch(bn,ivec2(b,row),0),t2=texelFetch(bn,ivec2(b+1,row),0);p=mix(rot(q2,P_)+t2.xyz,p,a7.z);n=mix(rot(q2,N_),n,a7.z);}}
 void sk(out vec2 p,out float h,out vec3 n){vec3 A,B,NA,NB;float oa,ob;bone(int(a5.x+.5),a0,a1.xyz,A,NA,oa);float m=a5.z;if(m>.001&&m<.999){bone(int(a5.y+.5),a0,a1.xyz,B,NB,ob);if(ob<.5)m=0.;else if(oa<.5)m=1.;}else{B=A;NB=NA;ob=oa;if(m>=.999)bone(int(a5.y+.5),a0,a1.xyz,B,NB,ob);}
  vec3 q=mix(A,B,m)*a4.w*(max(oa,ob)<.5?0.:1.);vec3 N=mix(NA,NB,m);float C=cos(a4.z),Z=sin(a4.z);p=vec2(C*q.x-Z*q.z,Z*q.x+C*q.z)+a4.xy;h=max(0.,q.y)+a6.z;n=vec3(C*N.x-Z*N.z,Z*N.x+C*N.z,N.y);}
 `;
 prog('sol',SV+`out vec3 n;out vec3 c;flat out vec3 k;out float hh;void main(){vec2 p;float h;sk(p,h,n);hh=h-a6.z;c=a5.w>.5?a3.rgb:a2.rgb;k=vec3(a6.x,a6.y,a6.w);gl_Position=proj(p,h,0.);}`,
 GOUT+`in vec3 n;in vec3 c;flat in vec3 k;in float hh;uniform float uX;void main(){if(k.x<.99&&ign(gl_FragCoord.xy)>k.x)discard;vec3 al=c*k.z*(.62+.38*clamp(hh*.6,0.,1.));if(uX>.5){if(ign(gl_FragCoord.xy)>.8)discard;al*=1.25;}put(al,n,.9,k.y);}`);
 prog('solS',SV+'void main(){vec2 p;float h;vec3 n;sk(p,h,n);gl_Position=sproj(p,h,0.);}',DEP);
 // ---- casas y edificios: caras con su textura
 prog('cas','layout(location=0)in vec3 a0;layout(location=1)in vec3 a1;layout(location=2)in vec2 a2;out vec3 n;out vec2 v;void main(){n=a1;v=a2;gl_Position=proj(a0.xy,a0.z,0.);}',
 GOUT+`in vec3 n;in vec2 v;uniform sampler2D s;float lm(vec2 q){return dot(texture(s,q).rgb,vec3(.3,.59,.11));}
 void main(){vec4 t=texture(s,v);if(t.a<.35)discard;vec2 e=max(1./vec2(textureSize(s,0)),fwidth(v)*.7);float a=lm(v),b=lm(v+vec2(e.x,0)),d=lm(v+vec2(0,e.y));vec3 N=normalize(n);vec3 T=normalize(abs(N.z)>.99?vec3(1,0,0):cross(N,vec3(0,0,1))),B=cross(N,T);N=normalize(N+clamp((a-b)*2.2,-.4,.4)*T+clamp((a-d)*2.2,-.4,.4)*B);vec3 al=t.rgb/t.a;al=mix(vec3(dot(al,vec3(.3,.59,.11))),al,.72)*.94;put(al,N,1.,0.);}`);
 prog('casS','layout(location=0)in vec3 a0;void main(){gl_Position=sproj(a0.xy,a0.z,0.);}',DEP);
 // ---- árboles: hojas en racimos con recorte y viento
 const TV=`layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;layout(location=2)in vec2 a2;layout(location=4)in vec4 a4;layout(location=5)in vec4 a5;
 void tr(out vec2 p,out float h,out vec3 n){float C=cos(a4.w),Z=sin(a4.w);vec3 q=vec3(a0.xy*a4.z,a0.z*a5.x);p=vec2(C*q.x-Z*q.y,Z*q.x+C*q.y);n=vec3(C*a1.x-Z*a1.y,Z*a1.x+C*a1.y,a1.z);float k=q.z*.09;float w=sin(uT.x*1.3+a4.x*.11+a4.y*.07)*.35+sin(uT.x*3.1+a4.x+q.x*2.)*.1;p+=uT.zw*k*(.16+.14*w)+a4.xy;h=q.z;}
 `;
 prog('arb',TV+'out vec3 n;out vec2 v;out vec3 c;out float ao;void main(){vec2 p;float h;tr(p,h,n);v=a2;c=a5.yzw;ao=a1.w;gl_Position=proj(p,h,0.);}',
 GOUT+`in vec3 n;in vec2 v;in vec3 c;in float ao;uniform sampler2D s;uniform float uB;void main(){vec4 t=texture(s,v,uB);if(t.a<.3)discard;bool tk=v.y>.93;vec3 al=tk?vec3(.32,.25,.18):t.rgb/t.a*c;put(al*(.3+.7*ao),n,tk?1.:.5,0.);}`);
 prog('arbS',TV+'out vec2 v;void main(){vec2 p;float h;vec3 n;tr(p,h,n);v=a2;gl_Position=sproj(p,h,0.);}','in vec2 v;uniform sampler2D s;void main(){if(texture(s,v).a<.3)discard;}');
 // ---- pasto: matas de hojas que nacen donde el suelo es verde
 prog('pas',`uniform vec4 uG;uniform vec4 uM;uniform sampler2D bs;uniform sampler2D ug;out vec3 c;out vec3 n;void main(){int t=gl_VertexID/3,j=gl_VertexID%3;int nx=int(uG.w);vec2 cel=uG.xy+vec2(gl_InstanceID%nx,gl_InstanceID/nx)*uG.z;float r=hash(cel*1.37+.5),r2=hash(cel*2.11+9.);vec2 p=cel+vec2(r,r2)*uG.z;vec3 g=textureLod(bs,p/uM.xy,0.).rgb;float v=vno(p*.05)*.7+vno(p*.21)*.3;
  vec2 sv=proj(p,0.,0.).xy*.5+.5;float ok=step(textureLod(ug,vec2(sv.x,1.-sv.y),0.).a,.55)*step(g.r*1.03,g.g)*step(g.b*1.12,g.g)*step(.3,v)*step(.12,g.g);float a=r*6.28+float(t)*2.1,H_=(.55+.75*r2)*ok*uM.w;vec2 d=vec2(cos(a),sin(a));vec2 sd=vec2(-d.y,d.x)*.085*ok;float wv=sin(uT.x*2.1+p.x*.23+p.y*.17)*.5+.5;vec2 q=p+(j==0?-sd:j==1?sd:d*(.45+.3*r)*ok+uT.zw*(.04+.07*wv)*ok);float h=j==2?H_:.0;float gl=dot(g,vec3(.3,.59,.11));g=mix(vec3(gl),g,.74);c=g*(j==2?1.1+.2*r:.84)*vec3(1.,1.02,.94);n=vec3(d*.35,1.);gl_Position=proj(q,h,0.);}`,
 GOUT+'in vec3 c;in vec3 n;void main(){put(c,n,.6,0.);}');
 // ---- luz del sol y del cielo, sombras suaves y oclusión
 prog('luz',FSQ,`in vec2 v;uniform sampler2D gA;uniform sampler2D gN;uniform sampler2D gD;uniform sampler2DShadow sm;uniform sampler2D ng;uniform vec3 sC;uniform vec3 kC;uniform vec3 bC;uniform vec4 uQ;uniform vec4 uP;out vec4 o;
 // uQ: 1/ancho, 1/alto, muestras de sombra, muestras de oclusión. uP: noche, texel de sombra, nubes, brillo
 float H(vec2 u){return hOf(texture(gD,u).r);}
 void main(){vec4 A=texture(gA,v),N_=texture(gN,v);float z=texture(gD,v).r,h=hOf(z);if(z>.9975)h=0.;h=min(h,64.);vec2 p=posOf(v*2.-1.,h);vec3 n;n.xy=N_.xy*2.-1.;n.z=sqrt(max(.0,1.-dot(n.xy,n.xy)));
  vec3 al=pow(A.rgb,vec3(2.2));float mt=A.a;bool fol=mt>.4&&mt<.7,wat=mt<.3;vec3 L=normalize(vec3(-uS.xy,1.));float rn=ign(gl_FragCoord.xy)*6.283;
  // sombra: disco de muestras que se abre con la distancia
  float sh=0.;int ns=int(uQ.z);vec2 q=(p+uS.xy*(h+n.z*.1)+n.xy*.12-uZ)/uS.zw*.5+.5;float zr=(zOf(h+.32)*.5+.5);float R=max(uP.y*1.4,.0011*0.+uP.y*1.4);
  for(int i=0;i<ns;i++){float r=sqrt((float(i)+.5)/float(ns))*R*1.7,a=rn+float(i)*2.39996;sh+=texture(sm,vec3(q+vec2(cos(a),sin(a))*r*vec2(1.,uS.z/uS.w),zr));}sh/=float(ns);
  // nubes que pasan
  float cl=smoothstep(.38,.78,vno(p*.0035+vec2(uT.x*.011,uT.x*.006))*.65+vno(p*.009+vec2(uT.x*.02,0.))*.35);sh*=1.-cl*uP.z;
  // oclusión: qué tanto tapan el cielo los vecinos más altos
  float oc=0.;int na=int(uQ.w);float px=uC.z*.5/uQ.x;for(int i=0;i<na;i++){float f=(float(i)+.6)/float(na),a=rn+float(i)*2.39996,r=f*3.6;vec2 u=v+vec2(cos(a),sin(a))*r*px*uQ.xy;float hh=H(u);float dh=min(hh,64.)-h-.15;oc+=clamp(dh/(r+.6),0.,1.)*(1.-f*.55);}
  float ao=na>0?clamp(1.-1.55*oc/float(na),.12,1.):1.;
  bool so=mt>.85&&mt<.95;if(so)ao=max(ao,.65);float nl=dot(n,L);float df=fol?max(0.,nl*.72+.28):max(0.,nl);
  vec3 sky=kC*(.62+.38*n.z)*ao+bC*(1.-n.z)*ao;if(so)sky*=1.7;vec3 c=al*(sC*df*sh+sky);
  if(fol)c+=al*vec3(.9,1.,.35)*sC*max(0.,-nl)*.35*sh;
  vec3 V=normalize(vec3((uC.xy-p)*.9,uO.z));vec3 Hh=normalize(L+V);
  if(wat){float f=.035+.5*pow(1.-max(0.,dot(n,V)),4.);c=c*.75+kC*f*1.6+sC*pow(max(0.,dot(n,Hh)),150.)*.9*sh+kC*.05*smoothstep(.12,.3,length(n.xy));}
  else if(mt>.7&&mt<.8)c+=(sC*pow(max(0.,dot(n,Hh)),34.)*.17*sh+kC*.035*ao);
  // oscuridad de noche (lo que tus tropas no ven) que ya calcula el juego
  if(uP.x>0.){vec4 g_=texture(ng,vec2(v.x,1.-v.y));vec3 t=g_.a>0.?g_.rgb/g_.a:vec3(0.);c=mix(c,c*.16+pow(t,vec3(2.2))*.22,clamp(g_.a*uP.x,0.,1.));}
  o=vec4(c*uP.w,1.);}`);
 // ---- luces puntuales y focos
 prog('pun',`layout(location=4)in vec4 a4;layout(location=5)in vec4 a5;layout(location=6)in vec4 a6;flat out vec4 L;flat out vec4 K;flat out vec4 J;void main(){L=a4;K=a5;J=a6;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float w=wOf(a4.z+4.);vec2 p=a4.xy+q*a4.w*1.06;gl_Position=vec4((p-uC.xy)*uC.zw/min(1.,w)+uO.xy,0.,1.);}`,
 `flat in vec4 L;flat in vec4 K;flat in vec4 J;uniform sampler2D gA;uniform sampler2D gN;uniform sampler2D gD;uniform vec4 uQ;out vec4 o;
 void main(){vec2 v=gl_FragCoord.xy*uQ.xy;float z=texture(gD,v).r,h=z>.9975?0.:hOf(z);vec2 p=posOf(v*2.-1.,h);vec3 d=vec3(L.xy-p,L.z-h);float r=length(d);float a=1.-r/L.w;if(a<=0.)discard;d/=r;
  vec2 nx=texture(gN,v).xy*2.-1.;vec3 n=vec3(nx,sqrt(max(0.,1.-dot(nx,nx))));vec4 A=texture(gA,v);vec3 al=pow(A.rgb,vec3(2.2));bool fol=A.a>.4&&A.a<.7;
  float nl=dot(n,d);nl=fol?nl*.6+.4:nl*.85+.15;float at=a*a*(1.+3./(1.+r*r*.06));
  if(J.y>0.){vec2 e=-d.xy/max(1e-3,length(d.xy));float c=dot(e,vec2(cos(J.x),sin(J.x)));at*=smoothstep(cos(J.y),cos(J.y*.45),c)*smoothstep(0.,2.,r);}
  if(K.w>.5){float s=1.;float j=ign(gl_FragCoord.xy);int M=int(J.z);for(int i=0;i<M;i++){float t=(float(i)+j*.9+.12)/float(M);vec2 q=mix(p,L.xy,t);float hh=mix(h,L.z,t);vec2 u=((q-uC.xy)*uC.zw/wOf(hh)+uO.xy)*.5+.5;float hs=hOf(texture(gD,u).r);float dh=hs-hh;if(dh>.35&&dh<14.)s-=.45;}at*=max(0.,s);}
  o=vec4(al*K.rgb*max(0.,nl)*at,0.);}`);
 // ---- partículas: 0 humo, 1 fuego, 2 trazo de luz, 3 onda, 4 trozo, 5 resplandor
 prog('par',`layout(location=4)in vec4 a4;layout(location=5)in vec4 a5;layout(location=6)in vec4 a6;out vec2 q;flat out vec4 K;flat out vec4 J;out float hh;flat out float sd;flat out vec2 rt;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;K=a6;J=a5;hh=a4.z;sd=fract(a4.w*3.7+a5.w);float C=cos(a4.w),Z=sin(a4.w);rt=vec2(C,Z);vec2 e=q*a5.xy;gl_Position=proj(vec2(C*e.x-Z*e.y,Z*e.x+C*e.y)+a4.xy,a4.z,0.);}`,
 `in vec2 q;flat in vec4 K;flat in vec4 J;in float hh;flat in float sd;flat in vec2 rt;uniform sampler2D gD;uniform sampler2D pf;uniform vec4 uQ;uniform vec3 sC;uniform vec3 kC;uniform float uE;out vec4 o;
 void main(){int t=int(J.z+.5);float r=length(q);float hs=hOf(texture(gD,gl_FragCoord.xy*uQ.xy).r);float sf=smoothstep(-2.2,1.4,hh-hs);
  if(t==0||t==1){if(r>1.)discard;vec2 u=q*.5+.5;float k=floor(sd*4.);vec4 s=texture(pf,(u*.98+.01+vec2(mod(k,2.),floor(k/2.)))*.5);float d=s.r;float e=J.w;
   if(t==0){d=smoothstep(e*.55,e*.55+.6,d);vec2 n=(s.gb*2.-1.);n=vec2(rt.x*n.x-rt.y*n.y,rt.y*n.x+rt.x*n.y);vec3 N=normalize(vec3(n*1.1,.75));vec3 L=normalize(vec3(-uS.xy,1.));float l=max(0.,dot(N,L)*.7+.3);float a=d*K.a*sf;o=vec4(K.rgb*(sC*l*.75+kC*(.8+.3*N.z))*a*uE,a);}
   else{d=smoothstep(e*.8,e*.8+.35,d*(1.25-r*.35));float T_=d*(1.1-e*.7)*(smoothstep(.3,1.,s.r)*.75+.32*max(0.,1.-s.g*.6-s.b*.6+.35));vec3 c=mix(vec3(.7,.06,.008),vec3(2.1,.46,.045),smoothstep(.12,.5,T_));c=mix(c,vec3(3.4,1.5,.36),smoothstep(.6,1.,T_));float a=clamp(d*1.4,0.,1.)*K.a*sf;o=vec4(c*K.rgb*a,a*.85);}}
  else if(t==2){float a=pow(max(0.,1.-abs(q.y)),2.)*smoothstep(-1.,.7,q.x)*smoothstep(1.,.86,q.x);o=vec4(K.rgb*a*K.a,0.);}
  else if(t==3){float a=smoothstep(.12,0.,abs(r-.88))*K.a;o=vec4(K.rgb*a,0.);}
  else if(t==4){o=vec4(K.rgb*(sC*.6+kC)*K.a*uE,K.a);}
  else{if(r>1.)discard;float a=pow(1.-r,2.6);o=vec4(K.rgb*a*K.a*(.35+.65*sf),0.);}}`);
 // ---- brillo
 prog('baj',FSQ,'in vec2 v;uniform sampler2D s;uniform vec4 uQ;out vec4 o;void main(){vec2 e=uQ.xy;vec3 c=texture(s,v).rgb*4.+texture(s,v+e).rgb+texture(s,v-e).rgb+texture(s,v+vec2(e.x,-e.y)).rgb+texture(s,v+vec2(-e.x,e.y)).rgb;c/=8.;if(uQ.z>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uQ.z*.6,uQ.z*1.7,l);c=min(c,vec3(12.));}o=vec4(c,1.);}');
 prog('sub',FSQ,'in vec2 v;uniform sampler2D s;uniform vec4 uQ;out vec4 o;void main(){vec2 e=uQ.xy;o=vec4((texture(s,v+vec2(e.x,0)).rgb+texture(s,v-vec2(e.x,0)).rgb+texture(s,v+vec2(0,e.y)).rgb+texture(s,v-vec2(0,e.y)).rgb+2.*(texture(s,v+e*.7).rgb+texture(s,v-e*.7).rgb+texture(s,v+vec2(e.x,-e.y)*.7).rgb+texture(s,v+vec2(-e.x,e.y)*.7).rgb))/12.*uQ.z,1.);}');
 // ---- color final, contorno de tropas
 prog('fin',FSQ,`in vec2 v;uniform sampler2D s;uniform sampler2D bl;uniform sampler2D gN;uniform vec4 uQ;uniform vec4 uP;uniform vec3 pal[8];uniform vec3 tn;out vec4 o;
 vec3 tm(vec3 x){x*=.9;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 float id(vec2 d){return floor(texture(gN,v+d*uQ.xy).a*16.+.5);}
 void main(){vec3 c=texture(s,v).rgb+texture(bl,v).rgb*uP.x;c*=tn;c=tm(c*uP.y);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,uP.z);c=mix(c,c*c*(3.-2.*c),.22);vec2 q=v-.5;c*=1.-dot(q,q)*uP.w;
  float a=id(vec2(0));float m=0.;if(a<.5){float w=uQ.z;m=max(max(id(vec2(w,0)),id(vec2(-w,0))),max(id(vec2(0,w)),id(vec2(0,-w))));}if(m>.5&&m<8.)c=mix(c,pal[int(m)],.62);
  c+=(hash(gl_FragCoord.xy)-.5)/255.;o=vec4(c,dot(c,vec3(.3,.59,.11)));}`);
 // ---- suavizado de bordes y nitidez
 prog('faa',FSQ,`in vec2 v;uniform sampler2D s;uniform vec4 uQ;out vec4 o;void main(){vec2 e=uQ.xy;vec4 M=texture(s,v);float a=texture(s,v+vec2(-e.x,-e.y)).a,b=texture(s,v+vec2(e.x,-e.y)).a,c=texture(s,v+vec2(-e.x,e.y)).a,d=texture(s,v+e).a;float mn=min(M.a,min(min(a,b),min(c,d))),mx=max(M.a,max(max(a,b),max(c,d)));
  if(mx-mn<max(.03,mx*.09)){vec3 w=texture(s,v+vec2(e.x,0)).rgb+texture(s,v-vec2(e.x,0)).rgb+texture(s,v+vec2(0,e.y)).rgb+texture(s,v-vec2(0,e.y)).rgb;o=vec4(clamp(M.rgb+(M.rgb-w*.25)*uQ.z,0.,1.),1.);return;}
  vec2 D=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float rd=max((a+b+c+d)*.03,.0078);float k=1./(min(abs(D.x),abs(D.y))+rd);D=clamp(D*k,-8.,8.)*e;vec4 A=.5*(texture(s,v+D*(1./3.-.5))+texture(s,v+D*(2./3.-.5)));vec4 B=A*.5+.25*(texture(s,v-D*.5)+texture(s,v+D*.5));o=vec4(B.a<mn||B.a>mx?A.rgb:B.rgb,1.);}`);
}
const tex=(w,h,i,f,t,fl)=>{const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texImage2D(gl.TEXTURE_2D,0,i,w,h,0,f,t,null);for(const[k,q]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,fl||gl.NEAREST],[gl.TEXTURE_MAG_FILTER,fl||gl.NEAREST]])gl.texParameteri(gl.TEXTURE_2D,k,q);return x};
const fbo=(c,d,ds)=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);c.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0));if(d)gl.framebufferTexture2D(gl.FRAMEBUFFER,ds?gl.DEPTH_STENCIL_ATTACHMENT:gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0);gl.drawBuffers(c.length?c.map((_,i)=>gl.COLOR_ATTACHMENT0+i):[gl.NONE]);const s=gl.checkFramebufferStatus(gl.FRAMEBUFFER);if(s!=gl.FRAMEBUFFER_COMPLETE)throw new Error('fbo '+s);return f};
function size(w,h){if(w===W_&&h===H_)return;for(const k in FB)if(k!='sm'&&k!='s0')gl.deleteFramebuffer(FB[k]);for(const k of['A','N','D','H','F','Z',...Object.keys(TX).filter(k=>/^B\d/.test(k))])if(TX[k]){gl.deleteTexture(TX[k]);delete TX[k]}W_=w;H_=h;const L=gl.LINEAR,hf=cap.hdr?[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT]:[gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE],hb=cap.hdr?[gl.R11F_G11F_B10F,gl.RGB,gl.HALF_FLOAT]:hf;
 TX.A=tex(w,h,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE);TX.N=tex(w,h,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE);TX.D=tex(w,h,gl.DEPTH24_STENCIL8,gl.DEPTH_STENCIL,gl.UNSIGNED_INT_24_8);TX.H=tex(w,h,...hf,L);TX.F=tex(w,h,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,L);
 FB.g=fbo([TX.A,TX.N],TX.D,1);FB.a=fbo([TX.A],null);FB.h=fbo([TX.H]);FB.f=fbo([TX.F]);MN.nb=0;for(let i=0,a=w>>1,b=h>>1;i<6&&a>8&&b>8;i++,a>>=1,b>>=1){TX['B'+i]=tex(a,b,...hb,L);TX['B'+i].s=[a,b];FB['b'+i]=fbo([TX['B'+i]]);MN.nb=i+1}}
const smk=n=>{const t=tex(n,n,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,gl.LINEAR);t.n=n;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);return t};
function smap(n){if(TX.S&&TX.S.n===n)return;for(const k of['S','S0'])if(TX[k])gl.deleteTexture(TX[k]);for(const k of['sm','s0'])if(FB[k])gl.deleteFramebuffer(FB[k]);TX.S=smk(n);FB.sm=fbo([],TX.S);TX.S0=smk(n);FB.s0=fbo([],TX.S0);SF.k=''}
// zona de sombras guardada: sirve mientras la cámara no se salga del margen, el sol no se mueva y las casas a la vista sean las mismas
const SF={k:'',x:0,y:0,sx:9,sy:9,f:0};
const cvTex=(c,mip,re)=>{const x=re||gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);if(re&&x.w===c.width&&x.h===c.height)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,c);else{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);x.w=c.width;x.h=c.height}gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);if(!re||mip){gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)}if(mip){gl.generateMipmap(gl.TEXTURE_2D);if(cap.an)gl.texParameterf(gl.TEXTURE_2D,cap.an.TEXTURE_MAX_ANISOTROPY_EXT,4)}return x};
// ---- texturas propias: humo, hojas, agua
function mkPuff(n=256){const c=m3Cv(n*2,n*2),x=c.getContext('2d'),I=x.createImageData(n*2,n*2);const hs=(i,j,s)=>{let k=(i*374761393+j*668265263+s*1274126177)|0;k=Math.imul(k^k>>>13,1274126177);return((k^k>>>16)>>>0)/4294967295},vn=(X,Y,s)=>{const i=Math.floor(X),j=Math.floor(Y);let u=X-i,v=Y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);return(hs(i,j,s)*(1-u)+hs(i+1,j,s)*u)*(1-v)+(hs(i,j+1,s)*(1-u)+hs(i+1,j+1,s)*u)*v};
 for(let k=0;k<4;k++){const H=new Float32Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const X=i/n*2-1,Y=j/n*2-1,r=Math.hypot(X,Y);let f=0,a=.5,q=2.6;for(let o=0;o<5;o++){f+=(1-Math.abs(vn(X*q+9,Y*q+5,k*17+o)*2-1))*a;a*=.52;q*=2.05}const d=Math.max(0,Math.min(1,(1-r)*1.5))*(.35+f*.95);H[j*n+i]=Math.max(0,Math.min(1,d*(1-Math.pow(Math.min(1,r),6))))}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=H[j*n+i],dx=(H[j*n+Math.max(0,i-2)]-H[j*n+Math.min(n-1,i+2)])*3.4*n/256,dy=(H[Math.max(0,j-2)*n+i]-H[Math.min(n-1,j+2)*n+i])*3.4*n/256,X=i/n*2-1,Y=j/n*2-1,o=(((k>>1)*n+j)*n*2+(k&1)*n+i)*4;I.data[o]=a*255;I.data[o+1]=Math.max(0,Math.min(1,.5+(dx+X*.45)*.5))*255;I.data[o+2]=Math.max(0,Math.min(1,.5+(dy+Y*.45)*.5))*255;I.data[o+3]=255}}
 x.putImageData(I,0,0);return c}
function mkHoja(){const n=256,c=m3Cv(n,n),x=c.getContext('2d');let s=77;const r=()=>(s=s*16807%2147483647)/2147483647;const N=n*.92;for(let i=0;i<900;i++){const a=r()*6.283,d=Math.sqrt(r())*N*.44,X=n/2+Math.cos(a)*d,Y=N/2+Math.sin(a)*d,L=9+r()*10,v=.6+.4*(i/900)+(r()-.5)*.2;x.save();x.translate(X,Y);x.rotate(a+(r()-.5)*2.2);x.fillStyle=`rgb(${84*v|0},${104*v|0},${58*v|0})`;x.beginPath();x.moveTo(-L*.5,0);x.quadraticCurveTo(0,-L*.36,L*.5,0);x.quadraticCurveTo(0,L*.36,-L*.5,0);x.fill();x.strokeStyle='rgba(30,40,10,.28)';x.lineWidth=.8;x.beginPath();x.moveTo(-L*.4,0);x.lineTo(L*.45,0);x.stroke();x.restore()}x.fillStyle='#6b5238';x.fillRect(0,n*.95,n,n*.05);return c}
function mkAgua(){const c=m3Cv(Math.ceil(W/3),Math.ceil(H/3)),x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,c.width,c.height);x.scale(1/3,1/3);x.lineCap=x.lineJoin='round';x.strokeStyle='#fff';for(const r of MAPD.rivers)for(let i=0;i<r.length-1;i++){x.lineWidth=(r[i].w||8)*.9;x.beginPath();x.moveTo(r[i].x,r[i].y);x.lineTo(r[i+1].x,r[i+1].y);x.stroke()}
 for(const b of MAPD.bridges){const L=b.pts;if(!L||L.length<2)continue;x.strokeStyle='#000';x.lineCap='butt';x.lineWidth=(b.w||16)+3;x.beginPath();L.forEach((p,i)=>i?x.lineTo(p.x,p.y):x.moveTo(p.x,p.y));x.stroke()}return c}
// ---- memoria de geometría: se suelta lo que lleva rato sin usarse
const GEO=new Set();
function vao(set){const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);const n=set();gl.bindVertexArray(null);const o={v,b,n,f:MN.f};GEO.add(o);return o}
const drop=o=>{gl.deleteVertexArray(o.v);gl.deleteBuffer(o.b);if(o.t)gl.deleteTexture(o.t);GEO.delete(o);o.dead=1};
const IB={};function ibuf(k,arr,n){let b=IB[k];if(!b)b=IB[k]={b:gl.createBuffer(),n:0};gl.bindBuffer(gl.ARRAY_BUFFER,b.b);const by=n*4;if(b.n<by){b.n=by*1.5|0;gl.bufferData(gl.ARRAY_BUFFER,b.n,gl.DYNAMIC_DRAW)}gl.bufferSubData(gl.ARRAY_BUFFER,0,arr,0,n);return b.b}
const inst=(buf,off,loc,sizes,st)=>{gl.bindBuffer(gl.ARRAY_BUFFER,buf);let o=off;for(let i=0;i<sizes.length;i++){gl.enableVertexAttribArray(loc+i);gl.vertexAttribPointer(loc+i,sizes[i],gl.FLOAT,false,st,o);gl.vertexAttribDivisor(loc+i,1);o+=sizes[i]*4}};
class Bag{constructor(s){this.s=s;this.a=new Float32Array(s*256);this.n=0}push(...v){const o=this.n*this.s;if(o+this.s>this.a.length){const b=new Float32Array(this.a.length*2);b.set(this.a);this.a=b}for(let i=0;i<v.length;i++)this.a[o+i]=v[i];this.n++}}
// malla de un modelo de m4 (sin índices: cada cara lleva su color)
function meshOf(m){if(m._mn&&!m._mn.dead){m._mn.f=MN.f;return m._mn}const G=m.g,nv=G.nt*3,B=new ArrayBuffer(nv*24),F=new Float32Array(B),I=new Int8Array(B),U=new Uint8Array(B),H=new Uint16Array(B);for(let t=0;t<G.nt;t++){const g_=G.g[t],T=m.t[g_],c=m.c[g_];for(let j=0;j<3;j++){const i=G.i[t*3+j],k=t*3+j,o=k*24;F[k*6]=G.x[i];F[k*6+1]=G.y[i];F[k*6+2]=G.h[i];const l=Math.hypot(G.nx[i],G.ny[i],G.nh[i])||1;I[o+12]=G.nx[i]/l*127;I[o+13]=G.ny[i]/l*127;I[o+14]=G.nh[i]/l*127;I[o+15]=G.a[i]*127;U[o+16]=c>>16&255;U[o+17]=c>>8&255;U[o+18]=c&255;U[o+19]=T>=0?T:255;H[k*12+10]=T>=0?G.u[i]:0;H[k*12+11]=T>=0?G.v[i]:0}}
 const o=vao(()=>{gl.bufferData(gl.ARRAY_BUFFER,B,gl.STATIC_DRAW);const A=(l,n,t,z,of)=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,z,24,of)};A(0,3,gl.FLOAT,false,0);A(1,4,gl.BYTE,true,12);A(2,4,gl.UNSIGNED_BYTE,true,16);A(3,2,gl.UNSIGNED_SHORT,false,20);return nv});return m._mn=o}
// soldado de cada especialidad: cuerpo, arma y mochila en una sola malla con huesos
const SOLM=[];function solMesh(kd){if(SOLM[kd])return SOLM[kd];const q=M4SD,b=M4B.b,v=kd<4?kd:0,ar=M4B.ar[M4KD[v]],mo=M4B.mo[M4KD[kd]],L=[[b],[ar,q.nb-1],[mo,q.nb-2]];let n=0;for(const[g]of L)n+=g.nt*3;const st=36,B=new ArrayBuffer(n*st),F=new Float32Array(B),I=new Int8Array(B),U=new Uint8Array(B);let k=0;
 for(const[g,bn]of L){const m=g.nv,p0=bn===undefined?q.pal[0]:g.pal[0],p1=bn===undefined?q.pal[1]:g.pal[1];for(let t=0;t<g.nt;t++)for(let j=0;j<3;j++,k++){const i=g.t[t*3+j],o=k*st,f=k*9,a=p0[g.g[t]],c=p1[g.g[t]];F[f]=g.P[i]*q.E;F[f+1]=g.P[m+i]*q.E;F[f+2]=g.P[2*m+i]*q.E;I[o+12]=g.N[i];I[o+13]=g.N[m+i];I[o+14]=g.N[2*m+i];for(const[e,z]of[[16,a],[20,c]]){U[o+e]=z>>16&255;U[o+e+1]=z>>8&255;U[o+e+2]=z&255;U[o+e+3]=255}
   if(bn===undefined){U[o+24]=g.w[i];U[o+25]=g.w[m+i];F[f+7]=g.w[2*m+i]/255}else{U[o+24]=U[o+25]=bn;F[f+7]=1}}}
 const o=vao(()=>{gl.bufferData(gl.ARRAY_BUFFER,B,gl.STATIC_DRAW);const A=(l,n,t,z,of)=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,z,st,of)};A(0,3,gl.FLOAT,false,0);A(1,4,gl.BYTE,true,12);A(2,4,gl.UNSIGNED_BYTE,true,16);A(3,4,gl.UNSIGNED_BYTE,true,20);return n});
 // huesos y peso van juntos en un búfer aparte
 const J=new Float32Array(n*3);for(let i=0;i<n;i++){J[i*3]=U[i*st+24];J[i*3+1]=U[i*st+25];J[i*3+2]=F[i*9+7]}gl.bindVertexArray(o.v);const jb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,jb);gl.bufferData(gl.ARRAY_BUFFER,J,gl.STATIC_DRAW);gl.enableVertexAttribArray(7);gl.vertexAttribPointer(7,3,gl.FLOAT,false,12,0);gl.bindVertexArray(null);GEO.delete(o);return SOLM[kd]=o}
function bones(){const q=M4SD,n=q.nb,N=M4B.A.length/(n*7),D=new Float32Array(n*2*N*4);for(let r=0;r<N;r++)for(let j=0;j<n;j++){const a=(r*n+j)*7,o=(r*n*2+j*2)*4;for(let i=0;i<4;i++)D[o+i]=M4B.A[a+i];for(let i=0;i<3;i++)D[o+4+i]=M4B.A[a+4+i]*2.4}const t=tex(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,n*2,N+RGR_,0,gl.RGBA,gl.FLOAT,null);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,n*2,N,gl.RGBA,gl.FLOAT,D);RGL_.length=0;RG_N=N;return t}
// muñecos de trapo: cada cuerpo tiene su fila de huesos al final de la textura y solo se sube cuando se mueve
const RGR_=224,RGL_=[];let RG_N=0,RG_C=0,RG_D=null;
MN.rag=(r,x,y,al,h0,li)=>{const n=M4SD.nb;let i=r.fi;if(i===undefined||!RGL_[i]||RGL_[i].r!==r){for(let k=0;k<RGR_;k++){RG_C=(RG_C+1)%RGR_;if(!RGL_[RG_C]||RGL_[RG_C].f<MN.f-1)break}i=r.fi=RG_C;RGL_[i]={r,v:-1,f:MN.f}}const s=RGL_[i];s.f=MN.f;
 if(s.v!==r.ve){s.v=r.ve;const D=RG_D||(RG_D=new Float32Array(n*8)),A=r.bo;for(let j=0;j<n;j++){for(let k=0;k<4;k++)D[j*8+k]=A[j*7+k];for(let k=0;k<3;k++)D[j*8+4+k]=A[j*7+4+k]*2.4}gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,TX.bn);gl.texSubImage2D(gl.TEXTURE_2D,0,0,RG_N+i,n*2,1,gl.RGBA,gl.FLOAT,D)}
 QS.push(r.kd,x,y,0,M4U,RG_N+i,RG_N+i,0,r.tm,al,0,h0||0,li)};
// ---- árboles: tres copas distintas y una versión liviana de cada una para verlas de lejos
const ARB=[];function mkArb(){for(let lo=0;lo<2;lo++)for(let v=0;v<3;v++){const r=m4Rn(31+v*17),V=[],Q=(p,n,s,rot,ao)=>{let u=[-n[1],n[0],0],l=Math.hypot(u[0],u[1]);if(l<.05)u=[1,0,0];else u=[u[0]/l,u[1]/l,0];const w=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]],C=Math.cos(rot),Z=Math.sin(rot),q=[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]];for(const[a,b]of q){const A=(a*C-b*Z)*s,B=(a*Z+b*C)*s,d=(a*a+b*b)*-.1*s,P=[0,1,2].map(i=>p[i]+u[i]*A+w[i]*B+n[i]*d),L=Math.hypot(P[0],P[1],P[2]-.55)||1;let nn=[P[0]/L*.75+n[0]*.4,P[1]/L*.75+n[1]*.4,(P[2]-.5)/L*.75+.42];const m=Math.hypot(...nn);nn=nn.map(k=>k/m);V.push(...P,0,...nn,ao,(a*.5+.5)*.98+.01,(b*.5+.5)*.9+.01)}};
  // lóbulos: masas de hojas alrededor del centro
  const lob=[[0,0,.74,.52]];const nl=5+v;for(let i=0;i<nl;i++){const a=i/nl*6.283+r()*.7,d=.42+r()*.16;lob.push([Math.cos(a)*d,Math.sin(a)*d,.42+r()*.22,.36+r()*.12])}
  const K=lo?5:15;for(const[x,y,z,R]of lob)for(let i=0;i<K;i++){const f=(i+.5)/K,ph=i*2.39996+r(),ct=1-f*1.35,st=Math.sqrt(Math.max(0,1-ct*ct)),n=[Math.cos(ph)*st,Math.sin(ph)*st,ct],p=[x+n[0]*R*.86,y+n[1]*R*.86,z+n[2]*R*.62];const D=Math.hypot(p[0],p[1]),ao=Math.max(.25,Math.min(1,.42+.62*p[2]-.18*(1-D)*(p[2]<.7?1:0)));Q(p,n.map((k,j)=>k*.8+(j==2?.35:0)).map((k,_,a)=>k/Math.hypot(...a)),R*(lo?.62:.4)*(.85+r()*.35),r()*6.28,ao)}
  // tronco
  for(let i=0;i<5;i++){const a=i/5*6.283,b=(i+1)/5*6.283,q=.075,P=[[Math.cos(a)*q,Math.sin(a)*q,0],[Math.cos(b)*q,Math.sin(b)*q,0],[Math.cos(b)*q*.6,Math.sin(b)*q*.6,.6],[Math.cos(a)*q*.6,Math.sin(a)*q*.6,.6]];for(const j of[0,1,2,0,2,3])V.push(...P[j],0,P[j][0]*8,P[j][1]*8,.1,.7,.5,.985)}
  const A=new Float32Array(V);ARB[lo*3+v]=vao(()=>{gl.bufferData(gl.ARRAY_BUFFER,A,gl.STATIC_DRAW);for(const[l,n,o]of[[0,4,0],[1,4,16],[2,2,32]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}return A.length/10});GEO.delete(ARB[lo*3+v])}}
const CH=256,ACH=new Map();let ACN=-1;
MN.arbOff=(x,y)=>{const k=Math.floor(y/CH)*1000+Math.floor(x/CH),e=ACH.get(k);if(e){for(const p of e)if(p)gl.deleteBuffer(p.b);ACH.delete(k)}};
function arbVis(m){if(ACN!==MAPD.trees.length){for(const o of ACH.values())for(const p of o)if(p)gl.deleteBuffer(p.b);ACH.clear();ACN=MAPD.trees.length}const L=[],x0=Math.max(0,Math.floor((VW.x0+20-m)/CH)),x1=Math.min(Math.ceil(W/CH)-1,Math.floor((VW.x1-20+m)/CH)),y0=Math.max(0,Math.floor((VW.y0+20-m)/CH)),y1=Math.min(Math.ceil(H/CH)-1,Math.floor((VW.y1-20+m)/CH));
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const k=y*1000+x;let e=ACH.get(k);if(!e){const X=x*CH,Y=y*CH,g_=[[],[],[]];for(const t of treesIn({x0:X+10,y0:Y+10,x1:X+CH-10,y1:Y+CH-10})){if(t.x<X||t.x>=X+CH||t.y<Y||t.y>=Y+CH)continue;const r=m4Rn(t.x*3.1+t.y*1.7),f=r(),d=r(),b=.84+.24*r();g_[f*3|0].push(t.x,t.y,t.r*1.06,d*6.283,5.2+t.r*(.95+.5*r()),b*(.93+.16*d),b,b*(.88+.2*r()))}e=g_.map(a=>{if(!a.length)return null;const q=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,q);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);return{b:q,n:a.length/8}});ACH.set(k,e)}L.push(e)}return L}
// ---- edificios
const KH=new WeakMap();
function casa(h,tipo){let e=KH.get(h);if(e&&!e.dead){e.f=MN.f;return e}if(MN.casT>Math.max(2.5,Math.min(5,FHZ*.4)))return null;const t0=performance.now(),F=[];let extra=null;
 if(tipo){const m=m3Faces(h);for(const f of[...m.L,...m.C,...(m.T?m.T.f:[])])F.push({O:f.O,A:f.A,B:f.B,N:f.N,l:f.len,q:f.hgt,p:f.poly,d:x=>b3tex(x,f,h,b3par(h))});if(m.T)extra=m.T}
 else{const z=M3H[h.k];if(!z)return null;const c=Math.cos(h.a||0),s=Math.sin(h.a||0),w=h.w/2*(h.k=='torre'?.8:1),d=h.h/2*(h.k=='torre'?.8:1),R=(x,y)=>[h.x+c*x-s*y,h.y+s*x+c*y],Q=[R(-w,-d),R(w,-d),R(w,d),R(-w,d)],raw=h.k=='hangar'?'#8b9095':h.k=='torre'?'#6d6a62':h.k=='ruina'?'#8a8272':(h.c&&h.c[0])||'#77736a',col=raw.startsWith('#')?raw:'#77736a';
  for(let i=0;i<4;i++){const a=Q[i],b=Q[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=[(b[0]-a[0])/l,(b[1]-a[1])/l,0];F.push({O:[a[0],a[1],0],A:u,B:[0,0,1],N:[u[1],-u[0],0],l,q:z,d:x=>{x.fillStyle=b3tn(col);x.fillRect(0,0,l,z);if(h.k!='muro'){const n=Math.max(2,Math.round(l/(h.k=='torre'?3.6:1.3)));for(let k=0;k<n;k++){x.fillStyle=k%2?'rgba(0,0,0,.24)':'rgba(255,255,255,.07)';x.fillRect(l*k/n,0,l/n*.5,z)}}}})}
  F.push({O:[Q[0][0],Q[0][1],z],A:[c,s,0],B:[-s,c,0],N:[0,0,1],l:2*w,q:2*d,d:x=>{x.fillStyle=b3tn(col);x.fillRect(0,0,2*w,2*d);x.translate(w,d);x.rotate(-(h.a||0));x.translate(-h.x,-h.y);if(!s3bld(x,h))drawRoof(x,h)}})}
 // todas las caras en un solo lienzo
 const SC=QL>1?9:6,MXW=1020;let cx=2,cy=2,rh=0,TW=8;for(const f of F){f.w=Math.ceil(f.l*SC);f.h=Math.ceil(f.q*SC);if(cx+f.w+3>MXW){cx=2;cy+=rh+3;rh=0}f.x=cx;f.y=cy;cx+=f.w+3;rh=Math.max(rh,f.h);TW=Math.max(TW,cx)}const TH=cy+rh+8,c=m3Cv(TW,TH),x=c.getContext('2d'),V=[];
 for(const f of F){for(const g_ of[1,0]){x.save();x.setTransform(SC,0,0,SC,f.x,f.y);if(g_){x.setTransform((f.w+3)/f.l,0,0,(f.h+3)/f.q,f.x-1.5,f.y-1.5)}else{x.beginPath();x.rect(0,0,f.l,f.q);x.clip()}try{f.d(x)}catch(e){}x.restore()}
  const P_=f.p||[[0,0],[f.l,0],[f.l,f.q],[0,f.q]],pt=([u,v])=>[f.O[0]+f.A[0]*u+f.B[0]*v,f.O[1]+f.A[1]*u+f.B[1]*v,f.O[2]+f.A[2]*u+f.B[2]*v,...f.N,(f.x+u*SC)/TW,(f.y+v*SC)/TH];for(let i=1;i<P_.length-1;i++)V.push(...pt(P_[0]),...pt(P_[i]),...pt(P_[i+1]))}
 if(extra){x.fillStyle=b3tn('#78828a');x.fillRect(0,TH-5,TW,5);const T=extra,u=.5,v=(TH-2.5)/TH;for(let i=0;i<4;i++){const a=T.cs[i],b=T.cs[(i+1)%4],n=[b[1]-a[1],a[0]-b[0]],l=Math.hypot(...n)||1,N=[n[0]/l*.75,n[1]/l*.75,.6];V.push(a[0],a[1],T.z,...N,u,v,b[0],b[1],T.z,...N,u,v,T.x,T.y,T.z+5,...N,u,v)}}
 const A=new Float32Array(V);e=vao(()=>{gl.bufferData(gl.ARRAY_BUFFER,A,gl.STATIC_DRAW);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,2,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,32,o)}return A.length/8});e.t=cvTex(c,1);KH.set(h,e);MN.casT+=performance.now()-t0;return e}
// ---- cola de dibujo del cuadro
let QM=new Map(),QS=[],QC=[],LZ=new Bag(12),PA=new Bag(12),PB=new Bag(12);const PAL=['#000000'];const ANI=new WeakMap();
const palId=c=>{if(!c||c=='#000')return 0;let i=PAL.indexOf(c);if(i<0)i=PAL.length<8?PAL.push(c)-1:0;return i};
MN.put=(L,x,y,ang,o)=>{const sc=o&&o.sc||1,al=o&&o.al!==undefined?o.al:1,vu=!!(o&&o.dx),li=vu?Math.max(0,(sc-1)/.28*26)+(o.dx==7?8:0):0,c=Math.cos(ang),s=Math.sin(ang),so=o&&o.f==1?2:o&&o.s===0||al<.7?1:0;for(const p of L){let e=QM.get(p.m);if(!e)QM.set(p.m,e=[new Bag(12),new Bag(12)]);const px=(p.x||0)*sc,py=(p.y||0)*sc,b=[x+c*px-s*py,y+s*px+c*py,(p.h||0)*sc,ang+(p.a||0),(p.s||1)*sc,li,M4.li*.92,al,0,0,0,0];if(so!=2)e[0].push(...b);if(so!=1)e[1].push(...b)}return true};
// deja a un soldado en una pose sin mezclarla con la anterior (al terminar de levantarse del muñeco de trapo)
MN.sol0=(o,f)=>{ANI.set(o,{a:f,b:f,t:0})};
MN.sol=(o,kd,tm,f,x,y,A,col,al,h0)=>{const now=ANIMT;let a=f,b=f,m=1;if(o&&typeof o=='object'){let s=ANI.get(o);if(!s)ANI.set(o,s={a:f,b:f,t:0});if(s.b!==f){const d=o._bd||(Math.abs(f-s.b)<2?.075:.13);s.a=now-s.t<s.d*.4?s.a:s.b;s.b=f;s.t=now;s.d=d}m=Math.min(1,(now-s.t)/(s.d||.1));a=s.a;b=s.b}const v=kd<4?kd:0,N=M4SD.n;QS.push(kd,x,y,A,M4U,v*N+a,v*N+b,m,tm,al,palId(col),h0||0,1.08)};
MN.casa=(h,t)=>{const e=casa(h,t);if(e)QC.push(e);return!!e};
MN.luz=(x,y,h,r,R,G,B,som,an,ab)=>{if(LZ.n<220&&inV(x,y,r))LZ.push(x,y,h,r,R,G,B,som?1:0,an||0,ab||0,MN.lv>2?14:9,0)};
MN.par=(ad,x,y,h,rot,rx,ry,t,e,r,g_,b,a)=>(ad?PB:PA).push(x,y,h,rot,rx,ry,t,e,r,g_,b,a);
// ---- encendido
MN.puf=mkPuff;
MN.init=()=>{if(MN.ok)return true;try{gl=GL;if(typeof WebGL2RenderingContext=='undefined'||!(gl instanceof WebGL2RenderingContext))throw new Error('sin WebGL2');cap.hdr=!!gl.getExtension('EXT_color_buffer_float');gl.getExtension('OES_texture_float_linear');cap.tq=gl.getExtension('EXT_disjoint_timer_query_webgl2');cap.an=gl.getExtension('EXT_texture_filter_anisotropic');shaders();TX.pf=cvTex(mkPuff(),1);TX.ho=cvTex(mkHoja(),1);TX.wm=cvTex(mkAgua());mkArb();progFin();MN.uc=m3Cv(4,4);MN.ug=MN.uc.getContext('2d');MN.nada=gl.createVertexArray();
 const n=M4.tx.length/4096;TX.ti=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,TX.ti);gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,64,64,n,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(M4.tx.buffer,M4.tx.byteOffset,n*16384));gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);TX.bn=bones();MN.ok=1;return true}catch(e){console.warn('Motor Norte',e);MN.err=String(e.message||e);return false}};
// se enciende cuando los modelos ya cargaron. localStorage fnMotor: 0 apagado, 1 encendido, nada = automático (solo con tarjeta gráfica dedicada)
MN.slow=0;MN.auto=()=>QL>0&&!MN.slow&&/nvidia|geforce|rtx|gtx|radeon (rx|pro|\(tm\) rx)|\brx \d|arc\b/i.test(GLC._rn||'');
MN.cfg=(()=>{try{return localStorage.getItem('fnMotor')}catch(e){return null}})();
MN.want=()=>GLON&&(MN.cfg==='1'||MN.cfg!=='0'&&MN.auto())&&!MN.err&&S3R&&M3ON&&M4.ok&&M4B.ok&&M4B.pal;
MN.check=()=>{const w=!!MN.want()&&MN.init()?1:0;if(w!==MN.on){MN.on=w;try{TCACHE.clear();DMV++;BG=null}catch(e){}if(!w){GLX.tx.clear();gl&&gl.bindVertexArray(null)}}return w};
MN.set=v=>{MN.cfg=v?'1':'0';MN.err='';MN.slow=0;MN.esq(QL>1?1:QL>0?2:4);try{localStorage.setItem('fnMotor',MN.cfg)}catch(e){}};
MN.txt=()=>'◈ Motor gráfico: '+(!GL?'clásico (sin tarjeta gráfica)':MN.err?'clásico (tu tarjeta no pudo con el nuevo)':MN.want()?'Motor Norte':MN.cfg==='1'&&GLON?'Motor Norte (cargando)':'clásico');
// calidad sola, por escalones [muestras, resolución interna]: baja solo cuando el freno es la tarjeta gráfica (bajarla no ayuda si lo que tarda es el cálculo) y sube cuando sobra.
// Las barras, textos y menús van aparte y siempre quedan nítidos.
const ESC=[[3,1],[2,1],[1,1],[1,.85],[0,.85],[0,.7]];MN.esc=1;MN.q=1;MN.gpu=0;MN.ids=0;MN.cpu=0;
MN.esq=q=>{MN.q=Math.max(0,Math.min(ESC.length-1,q));[MN.lv,MN.esc]=ESC[MN.q];MN.gpu=0};
let qt=0,qn=0,qw=0,qc=0,qp=30000,qr=0;MN.tick=(ms,cpu,hz)=>{const mn=QL>1?0:QL>0?1:4;if(MN.q<mn)MN.esq(mn);MN.cpu+=(cpu-MN.cpu)*.05;qt+=ms;qn++;if(qt<1500)return true;const a=qt/qn,now=performance.now(),G=MN.gpu;qt=qn=0;
 const mal=G?G>hz*.82:a>hz*1.3&&MN.cpu<a*.55;if(mal){qw=0;if(qr&&now-qr<20000)qp=Math.min(6e5,qp*3);qr=0;qc=now+qp;if(MN.q<ESC.length-1)MN.esq(MN.q+1);else if(a>30&&MN.cfg!=='1'){MN.slow=1;try{flash('Gráficos clásicos: el Motor Norte iba lento en este equipo. Puedes encenderlo en el menú de pausa.')}catch(e){}}return true}
 if((G?G<hz*.42:a<hz*1.08)&&MN.q>mn&&now>qc){if(++qw>=3){qw=0;qr=now;qc=now+qp;MN.esq(MN.q-1)}}else qw=0;return true};
MN.info=()=>MN.on?` · tarjeta ${MN.gpu?MN.gpu.toFixed(1)+' ms':'sin medir'} · cálculo ${MN.cpu.toFixed(1)} ms · calidad ${ESC.length-MN.q} de ${ESC.length}`:'';
MN.g=null;MN.cal=0;
MN.start=()=>{MN.g=MN.g||g;g=MN.g;if(!MN.check())return;const c=MN.uc,o=MN.g;if(c.width!==cv.width||c.height!==cv.height){c.width=cv.width;c.height=cv.height}o.setTransform(1,0,0,1,0,0);o.clearRect(0,0,cv.width,cv.height);g=MN.ug;QM.clear();QS.length=0;QC.length=0;LZ.n=PA.n=PB.n=0;MN.casT=0;MN.night=null;MN.f++};
MN.over=()=>{if(MN.on&&g!==MN.g){g=G3=MN.g;g.globalAlpha=1;g.globalCompositeOperation='source-over';g.imageSmoothingEnabled=true;m3Base()}};
// dibuja fn encima de los modelos aunque estemos en la capa de suelo
MN.sup=fn=>{if(!MN.on||g===MN.g)return fn();const u=g,t=u.getTransform();g=G3=MN.g;g.save();g.setTransform(t);g.globalAlpha=u.globalAlpha;try{return fn()}finally{g.restore();g=G3=u}};
// ---- efectos del juego -> partículas y luces
const POL=[[.3,.23,.15],[.46,.44,.39],[.72,.8,.84]],PT0=[.27,.2,.13],PT1=[.085,.062,.042];
const PTs=()=>{const z=cam.z,nt=1-LIGHT,far=Math.max(1,Math.sqrt(1.6/Math.max(.4,z)));let nl=0;for(const q of PT){if(!inV(q.x,q.y,(q.r||2)*3.5+4))continue;const e=q.l/q.L,I=1-e;
 switch(q.t){case'sm':{if(q.rot==null)q.rot=R(0,6.283);const r=q.r*(1+e*2.2)*1.5,fa=Math.min(1,e*(q.L>1.5?6:3)),k=Math.pow(q.g,2.2)*.95;MN.par(0,q.x,q.y,2+q.r*.7+e*7,q.rot+e*.6,r,r,0,e,k,k*.985,k*.95,Math.min(1,q.al*fa*Math.pow(I,.8)*1.7));break}
 case'dst2':{if(q.rot==null)q.rot=R(0,6.283);const r=q.r*(1+e*1.6)*1.5;MN.par(0,q.x,q.y,1+q.r*.4+e*2,q.rot||0,r,r,0,q.d?.2+e*.75:e*.8,(q.d?PT1:PT0)[0],(q.d?PT1:PT0)[1],(q.d?PT1:PT0)[2],(q.d?.82:.66)*Math.min(1,q.l/(q.d?.06:.35))*Math.pow(I,1.2));break}
 case'dust':{const r=q.r*(1+e*1.5)*1.45;if(q._h==null)q._h=Math.random();const c=POL[q.c||0];MN.par(0,q.x,q.y,.6+e,q._h*6.28,r,r,0,e*.8,c[0],c[1],c[2],.6*I);break}
 case'mzs':{const D=MZD[q.w]||MZD.fus,L=q.len*far*(1+e*.25),i=Math.pow(I,1.3),v=q.v||0;let n=0;for(const[a,l,w,b]of D.l)for(const sg of a?[-1,1]:[1]){const j=Math.sin(v*97+n*2.3),A=q.a+sg*a+j*.09,Z=L*l*(1+j*.16),c=Math.cos(A),s=Math.sin(A),k=i*b*Math.min(1,6/D.L)**.45;n++;MN.par(1,q.x+c*Z*.45,q.y+s*Z*.45,3,A+Math.PI,Z*.62,L*w*.62,2,0,6.4*k,2.35*k,.5*k,1)}
  if(q.w!='sil'){const w=L*Math.max(.16,D.l[0][2]),k=i*Math.min(1,6/D.L)**.45;MN.par(1,q.x+Math.cos(q.a)*w*.4,q.y+Math.sin(q.a)*w*.4,3,q.a,w*1.5,w*1.15,5,0,6*k,3.5*k,1.35*k,1)}break}
 case'flash':{const r=q.r*(1.2+e);MN.par(1,q.x,q.y,3,0,r*1.1,r*1.1,5,0,4.2*I,2.7*I,1.3*I,1);break}
 case'fire':{const r=q.r*(.75+e*.85);if(q.rot==null)q.rot=R(0,6.283);MN.par(1,q.x,q.y,2+e*3,q.rot,r,r,1,e,1,1,1,1);MN.par(1,q.x+Math.cos(q.rot)*r*.35,q.y+Math.sin(q.rot)*r*.35,3+e*4,q.rot+2,r*.75,r*.75,1,Math.min(1,e*1.15),1,1,1,1);break}
 case'ring':{const r=q.r*e/.88;MN.par(1,q.x,q.y,.5,0,r,r,3,0,.5*sunL()*I,.45*sunL()*I,.36*sunL()*I,q.c?.5:.16*(1-e));break}
 case'frag':{const v=Math.hypot(q.vx,q.vy)*.014;MN.par(1,q.x,q.y,2+Math.sin(e*3.14)*3,Math.atan2(q.vy,q.vx),v,.32,2,0,12*I,5*I,1.2*I,1);break}
 case'spk':MN.par(1,q.x,q.y,1+Math.sin(e*3.14)*2,Math.atan2(q.vy||0,q.vx||1),Math.min(1.7,.3+Math.hypot(q.vx||0,q.vy||0)*.016),.16,2,0,11*I,5.5*I,1.4*I,1);break;
 case'deb':{const c=[[.055,.042,.03],[.27,.25,.22],[.7,.8,.86],[.085,.13,.04]][q.c||0];MN.par(0,q.x,q.y,.4+Math.sin(Math.min(1,e*1.1)*3.14)*Math.min(7,q.L*7),q.l*9+q.x,q.r*.5,q.r*.32,4,0,c[0],c[1],c[2],Math.min(1,I*4));break}
 case'bld':MN.par(0,q.x,q.y,.6+Math.sin(e*3.14)*1.5,q.x,q.r*.42,q.r*.42,4,0,.12,.008,.006,I*.9);break;
 case'lt':if(nl++<90){const b=(q.r>20?2:.85)*I,r=q.r*(q.r>20?1.9:1.8);MN.luz(q.x,q.y,q.r>20?6:3.2,r,b*2.3,b*1.15,b*.42,q.r>20||nt>.5&&nl<12)}}}
 for(const k of SMK){if(k.dust){continue}if(!inV(k.x,k.y,k.r*2))continue;const T=k.T||32,age=T-k.t;if(age<(k.del||0))continue;const a=Math.min(1,k.t/9)*Math.min(1,(age-(k.del||0))/4);for(let i=0;i<9;i++){const an=i*2.4+k.x*.01,rr=k.r*(i?.3+.5*(i/9):0),x=k.x+Math.cos(an+k.t*.05)*rr,y=k.y+Math.sin(an+k.t*.05)*rr,c=.27+.045*(i%3);MN.par(0,x,y,9+i*.6,an+k.t*.06*(i&1?1:-1),k.r*.78,k.r*.78,0,.3,c,c*1.01,c*.97,a*.36)}}};
// trazadoras y motores de cohete: trazo de luz y su resplandor en el suelo
MN.tr=(x,y,ux,uy,len,wd,s,en,a)=>{const c=s?[14,8,3]:en?[2.4,13,3.2]:[15,6.4,1.4];MN.par(1,x-ux*len*.5,y-uy*len*.5,3,Math.atan2(uy,ux),len*.62,wd*.5,2,0,c[0]*a,c[1]*a,c[2]*a,1);MN.luz(x,y,2.4,s?26:11,c[0]*.09*a,c[1]*.09*a,c[2]*.09*a,0)};
MN.llama=(x,y,ux,uy,len)=>{MN.par(1,x-ux*len*.55,y-uy*len*.55,3,Math.atan2(uy,ux),len*.7,len*.26,2,0,15,6.5,1.7,1);MN.par(1,x-ux*len*.2,y-uy*len*.2,3,0,len*.8,len*.8,5,0,5,2.1,.6,1);MN.luz(x,y,4,34,2.6,1.3,.5,1)};
const sunL=()=>.12+.88*LIGHT;
function luces(){const nt=1-LIGHT;if(nt<.35)return;const k=Math.min(1,(nt-.35)*2.2);
 for(const[X,Y,a]of linList())MN.luz(X+Math.cos(a)*1.4,Y+Math.sin(a)*1.4,3.4,LINR*1.15,1.5*k,1.4*k,1.12*k,LZ.n<14,a,LINA*1.15);
 for(const f of FLR){const j=Math.min(1,f.t/8,(f.T-f.t)/2+.2),fl=f.luz?1:.88+.12*Math.sin(ANIMT*23+f.x);if(f.luz)MN.luz(f.x,f.y,12,f.r*1.1,1.5*k,1.42*k,1.15*k,1);else MN.luz(f.x,f.y,26,f.r*1.25,2.6*j*fl*k,2.1*j*fl*k,1.2*j*fl*k,1)}
 for(const u of U){if(!isV(u)||isH(u)||u.inside||u.hp<=0||!inV(u.x,u.y,60)||(u.s!=ME&&!vis(ME,u)))continue;if(!((u._wbs||0)>.03)&&u.s!=ME)continue;const a=u.ang||0,c=Math.cos(a),s=Math.sin(a),w=(VDIM[u.k]||[5,2]);for(const e of[-.6,.6]){const x=u.x+c*w[0]-s*w[1]*e,y=u.y+s*w[0]+c*w[1]*e;MN.par(1,x,y,2,0,1,1,5,0,1.5*k,1.35*k,1*k,1)}MN.luz(u.x+c*(w[0]+.4),u.y+s*(w[0]+.4),3.2,46,1.25*k,1.15*k,.9*k,1,a,.62)}
 for(const h of HQ)if(h.hp>0&&inV(h.x,h.y,60)&&(h===HQ[ME]||vis(ME,h)))for(let i=0;i<4;i++){const a=i*1.571+.6;MN.luz(h.x+Math.cos(a)*19,h.y+Math.sin(a)*19,8,30,1.5*k,1.02*k,.5*k,0)}}
// ---- dibujo del cuadro
const bindT=(u,t,un,ar)=>{gl.activeTexture(gl.TEXTURE0+un);gl.bindTexture(ar?gl.TEXTURE_2D_ARRAY:gl.TEXTURE_2D,t);gl.uniform1i(u,un)};
let CU=null;const use=n=>{const q=P[n];gl.useProgram(q.p);const u=q.u;if(u.uC)gl.uniform4fv(u.uC,CU.C);if(u.uO)gl.uniform4fv(u.uO,CU.O);if(u.uS)gl.uniform4fv(u.uS,CU.S);if(u.uT)gl.uniform4fv(u.uT,CU.T);if(u.uZ)gl.uniform2fv(u.uZ,CU.B);return u};
const fsq=()=>{gl.bindVertexArray(MN.nada);gl.drawArrays(gl.TRIANGLES,0,3)};
function mallas(k){const B=[];let n=0;for(const[m,e]of QM){const b=e[k];if(!b.n)continue;B.push([m,b,n]);n+=b.n*12}if(!n)return;if(!MN.ta||MN.ta.length<n)MN.ta=new Float32Array(n*1.5|0);for(const[,b,o]of B)MN.ta.set(b.a.subarray(0,b.n*12),o);const buf=ibuf('m'+k,MN.ta,n);for(const[m,b,o]of B){const M=meshOf(m);gl.bindVertexArray(M.v);inst(buf,o*4,4,[4,4,4],48);gl.drawArraysInstanced(gl.TRIANGLES,0,M.n,b.n);MN.tri+=M.n/3*b.n}}
let SI=null;function solPrep(){SI=null;const n=QS.length/13;if(!n)return;const A=new Float32Array(n*12),L=[];let o=0;for(let kd=0;kd<6;kd++){const s=o;for(let i=0;i<n;i++){const q=i*13;if(QS[q]!==kd)continue;for(let j=0;j<12;j++)A[o*12+j]=QS[q+1+j];o++}if(o>s)L.push([kd,s,o-s])}SI={b:ibuf('s',A,A.length),L}}
function soldados(n){if(!SI)return;const u=use(n);bindT(u.bn,TX.bn,1);if(u.uX)gl.uniform1f(u.uX,0);for(const[kd,s,c]of SI.L){const M=solMesh(kd);gl.bindVertexArray(M.v);inst(SI.b,s*48,4,[4,4,4],48);gl.drawArraysInstanced(gl.TRIANGLES,0,M.n,c);MN.tri+=M.n/3*c}return u}
function arboles(n,m){if(cam.z<.6)return;const u=use(n);bindT(u.s,TX.ho,1);if(u.uB)gl.uniform1f(u.uB,cam.z<2?-1:-.4);const lo=cam.z*dpr<(MN.lv>1?2.6:4)?3:0,V=arbVis(m);for(let v=0;v<3;v++){const M=ARB[lo+v];gl.bindVertexArray(M.v);for(const e of V){const q=e[v];if(!q)continue;inst(q.b,0,4,[4,4],32);gl.drawArraysInstanced(gl.TRIANGLES,0,M.n,q.n);MN.tri+=M.n/3*q.n}}}
function casas(n){if(!QC.length)return;const u=use(n);for(const e of QC){if(u.s)bindT(u.s,e.t,1);gl.bindVertexArray(e.v);gl.drawArrays(gl.TRIANGLES,0,e.n);MN.tri+=e.n/3}}
function bolsa(k,b,m){if(!b.n)return;const buf=ibuf(k,b.a,b.n*12);if(!MN.vq)MN.vq=gl.createVertexArray();gl.bindVertexArray(MN.vq);inst(buf,0,4,[4,4,4],48);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,b.n)}
// tiempo real de la tarjeta gráfica por cuadro (uno de cada 4 cuadros)
let TQ=null,TQP=[];const tqIni=()=>{const X=cap.tq;while(TQP.length&&gl.getQueryParameter(TQP[0],gl.QUERY_RESULT_AVAILABLE)){const q=TQP.shift();if(!gl.getParameter(X.GPU_DISJOINT_EXT)){const v=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;if(v>0&&v<500)MN.gpu=MN.gpu?MN.gpu+(v-MN.gpu)*.15:v}gl.deleteQuery(q)}if(MN.f%4==0&&TQP.length<4){TQ=gl.createQuery();gl.beginQuery(X.TIME_ELAPSED_EXT,TQ)}},tqFin=()=>{if(TQ){gl.endQuery(cap.tq.TIME_ELAPSED_EXT);TQP.push(TQ);TQ=null}};
const mz=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
MN.flush=()=>{if(!MN.on)return;const t0=performance.now();MN.tri=0;try{
 const w=cv.width,h=cv.height,z=WTZ,rw=Math.max(16,Math.round(w*MN.esc)),rh=Math.max(16,Math.round(h*MN.esc));glSize();size(rw,rh);if(cap.tq)tqIni();const lv=MN.lv;smap(lv>2?3072:lv>1?2048:1024);PTs();luces();
 // primeros cuadros: se usa una vez cada programa y cuerpo de soldado (invisibles), para que la primera explosión no dé un tirón
 if(MN.cal<8){if(MN.cal<6)solMesh(MN.cal);MN.par(0,M3.x,M3.y,2,0,.01,.01,0,0,0,0,0,0);MN.par(1,M3.x,M3.y,2,0,.01,.01,5,0,0,0,0,0);LZ.push(M3.x,M3.y,3,2,0,0,0,1,0,0,9,0);MN.cal++}
 const vw=w/z,vh=h/z,L=LIGHT,hot=warmth();
 // sol: el mismo del juego; de noche, la luna
 let sx=SUN.x*.78,sy=SUN.y*.78;const l=Math.hypot(sx,sy);if(l>1.7){sx*=1.7/l;sy*=1.7/l}sx+=(.62-sx)*(1-L);sy+=(.55-sy)*(1-L);
 const mx=vw*.12,my=vh*.12,ex=vw/2+16+mx,ey=vh/2+16+my;let qh=0;for(const e of QC)qh=(qh*31+(e.i||(e.i=++MN.ids)))|0;
 const sk=vw.toFixed(2)+'|'+vh.toFixed(2)+'|'+QC.length+'|'+qh+'|'+MAPD.trees.length+'.'+ARBV+'|'+(cam.z*dpr<(MN.lv>1?2.6:4)),fix=SF.k===sk&&Math.abs(M3.x-SF.x)<mx&&Math.abs(M3.y-SF.y)<my&&Math.abs(sx-SF.sx)+Math.abs(sy-SF.sy)<.006&&MN.f-SF.f<900;
 if(!fix){SF.k=sk;SF.x=M3.x;SF.y=M3.y;SF.sx=sx;SF.sy=sy;SF.f=MN.f}sx=SF.sx;sy=SF.sy;
 CU={C:[M3.x,M3.y,2*z/w,-2*z/h],O:[2*M3.X/w-1,1-2*M3.Y/h,M3.D,Math.max(1e-4,M3.s)],S:[sx,sy,ex,ey],T:[ANIMT%3600,L,WIND.x,WIND.y],B:[SF.x,SF.y]};
 const wx=WX.k?WX.v:0,OSC=1-.34*L/* día más oscuro; la noche queda igual */,sC=mz([.11,.15,.27],mz([1.92,1.76,1.5],[2.3,1.34,.72],hot),L).map(v=>v*(1-.42*wx)*OSC),kC=mz([.055,.08,.15],mz([.3,.36,.46],[.3,.27,.34],hot),L).map(v=>v*(1+.12*wx)*OSC),bC=mz([.02,.02,.03],[.1,.09,.06],L);
 gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);gl.colorMask(true,true,true,true);
 solPrep();
 // 1. sombras
 gl.viewport(0,0,TX.S.n,TX.S.n);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.clearDepth(1);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,2);
 if(!fix){const T=CU.T;CU.T=[0,L,WIND.x,WIND.y];gl.bindFramebuffer(gl.FRAMEBUFFER,FB.s0);gl.clear(gl.DEPTH_BUFFER_BIT);casas('casS');arboles('arbS',26+Math.max(mx,my));CU.T=T;MN.sfn=(MN.sfn||0)+1}
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,FB.s0);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,FB.sm);gl.blitFramebuffer(0,0,TX.S.n,TX.S.n,0,0,TX.S.n,TX.S.n,gl.DEPTH_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,FB.sm);use('malS');mallas(1);soldados('solS');gl.disable(gl.POLYGON_OFFSET_FILL);
 // 2. geometría
 gl.bindFramebuffer(gl.FRAMEBUFFER,FB.g);gl.viewport(0,0,rw,rh);gl.clearColor(.1,.12,.1,1);gl.clearStencil(0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);gl.clearBufferfv(gl.COLOR,1,[.5,.5,1,0]);gl.disable(gl.DEPTH_TEST);
 {const u=use('sue');bindT(u.wm,TX.wm,2);gl.uniform4f(u.uM,W,H,1.5,1);gl.uniform1i(u.s,0);gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);glBG(z,0,0)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,FB.a);{const u=use('cap');if(!TX.u)TX.u=cvTex(MN.uc);gl.activeTexture(gl.TEXTURE1);cvTex(MN.uc,0,TX.u);bindT(u.s,TX.u,1);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);fsq();gl.disable(gl.BLEND)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,FB.g);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
 {const u=use('mal');bindT(u.tx,TX.ti,2,1);mallas(0)}soldados('sol');casas('cas');
 if(cam.z*dpr>3.2&&lv>0){const u=use('pas'),B=baseLvl(1),e=GLX.tx.get(B),sp=(lv>2?.62:lv>1?.8:1.1)*Math.max(1,6/(cam.z*dpr)),x0=Math.floor(cam.x/sp-1)*sp,y0=Math.floor(cam.y/sp-1)*sp,nx=Math.ceil(vw/sp)+3,ny=Math.ceil(vh/sp)+3;if(!e){glTex(B,BASEV*1e6+WEARV)}const t=GLX.tx.get(B);t.f=GLX.f;bindT(u.bs,t.t,1);bindT(u.ug,TX.u,2);gl.uniform4f(u.uG,x0,y0,sp,nx);gl.uniform4f(u.uM,W,H,0,Math.min(1,(cam.z*dpr-3.2)/1.2));gl.bindVertexArray(MN.nada);gl.drawArraysInstanced(gl.TRIANGLES,0,12,nx*ny);MN.tri+=nx*ny*4}
 gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.ALWAYS,1,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);arboles('arb',14);
 // soldados bajo los árboles: se ven a través de la copa
 {gl.stencilFunc(gl.EQUAL,1,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);gl.depthFunc(gl.GREATER);gl.depthMask(false);{const u=use('mal');bindT(u.tx,TX.ti,2,1);gl.uniform1f(u.uX,1);mallas(0);gl.uniform1f(u.uX,0)}if(SI){const u=use('sol');bindT(u.bn,TX.bn,1);gl.uniform1f(u.uX,1);for(const[kd,s,c]of SI.L){const M=solMesh(kd);gl.bindVertexArray(M.v);inst(SI.b,s*48,4,[4,4,4],48);gl.drawArraysInstanced(gl.TRIANGLES,0,M.n,c)}}gl.depthMask(true);gl.depthFunc(gl.LEQUAL)}
 gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);
 // 3. luz
 const Q=[1/rw,1/rh];gl.bindFramebuffer(gl.FRAMEBUFFER,FB.h);{const u=use('luz');bindT(u.gA,TX.A,0);bindT(u.gN,TX.N,1);bindT(u.gD,TX.D,2);bindT(u.sm,TX.S,3);let nn=0;if(MN.night){gl.activeTexture(gl.TEXTURE4);TX.ng=cvTex(MN.night,0,TX.ng);nn=1}bindT(u.ng,TX.ng||TX.u,4);gl.uniform4f(u.uQ,...Q,lv>2?16:lv>1?10:5,lv>2?14:lv>1?9:lv>0?5:0);gl.uniform4f(u.uP,nn,1/TX.S.n,.5*L+.25*wx,1);gl.uniform3fv(u.sC,sC);gl.uniform3fv(u.kC,kC);gl.uniform3fv(u.bC,bC);fsq()}
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);if(LZ.n){const u=use('pun');bindT(u.gA,TX.A,0);bindT(u.gN,TX.N,1);bindT(u.gD,TX.D,2);gl.uniform4f(u.uQ,...Q,0,0);bolsa('l',LZ)}
 // 4. partículas
 if(PA.n||PB.n){gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);const u=use('par');bindT(u.gD,TX.D,0);bindT(u.pf,TX.pf,1);gl.uniform4f(u.uQ,...Q,0,0);gl.uniform3fv(u.sC,sC);gl.uniform3fv(u.kC,kC);gl.uniform1f(u.uE,1);bolsa('p',PA);bolsa('q',PB)}
 gl.disable(gl.BLEND);
 // 5. brillo
 for(let i=0;i<MN.nb;i++){const s=i?TX['B'+(i-1)]:TX.H,d=TX['B'+i].s;gl.bindFramebuffer(gl.FRAMEBUFFER,FB['b'+i]);gl.viewport(0,0,...d);const u=use('baj');bindT(u.s,s,0);gl.uniform4f(u.uQ,.5/d[0],.5/d[1],i?0:1.25,0);fsq()}
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);for(let i=MN.nb-1;i>0;i--){const s=TX['B'+i],d=TX['B'+(i-1)].s;gl.bindFramebuffer(gl.FRAMEBUFFER,FB['b'+(i-1)]);gl.viewport(0,0,...d);const u=use('sub');bindT(u.s,s,0);gl.uniform4f(u.uQ,1/s.s[0],1/s.s[1],.8,0);fsq()}gl.disable(gl.BLEND);
 // 6. color final
 gl.bindFramebuffer(gl.FRAMEBUFFER,FB.f);gl.viewport(0,0,rw,rh);{const u=use('fin');bindT(u.s,TX.H,0);bindT(u.bl,TX.B0,1);bindT(u.gN,TX.N,2);gl.uniform4f(u.uQ,...Q,Math.max(1,Math.round(dpr*.9)),0);gl.uniform4f(u.uP,.2,1.02+.1*wx+.35*(1-L),1.02-.16*(1-L)-.2*wx,.5);gl.uniform3f(u.tn,1+.05*hot,1,1-.05*hot+.06*(1-L));const c=new Float32Array(24);PAL.forEach((s,i)=>{const n=parseInt(m4Hex(s).slice(1),16);c[i*3]=(n>>16&255)/255;c[i*3+1]=(n>>8&255)/255;c[i*3+2]=(n&255)/255});gl.uniform3fv(u.pal,c);fsq()}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);{const u=use('faa');bindT(u.s,TX.F,0);gl.uniform4f(u.uQ,...Q,.22,0);fsq()}
 gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);if(cap.tq)tqFin();
 if(MN.f%240==0)for(const o of GEO)if(MN.f-o.f>900)drop(o);
 const e=MN.f%1800==5?gl.getError():0;if(e)throw new Error('GL '+e)
 }catch(e){console.error('Motor Norte',e);MN.err=String(e.message||e);try{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindVertexArray(null);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.STENCIL_TEST)}catch(_){}}
 MN.ms=performance.now()-t0};
}
