// Космос галактики: программы для видеокарты.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2D;
float sat(float x){return clamp(x,0.,1.);}
float ss(float a,float b,float x){x=sat((x-a)/(b-a));return x*x*(3.-2.*x);}
`;
const NOISE = `
uniform sampler3D uNoise;                                   // r: облака, g: гребни
float F(vec3 p){return texture(uNoise,(p*32.+.5)/160.).r;}
float R(vec3 p){return texture(uNoise,(p*32.+.5)/160.).g;}
`;
const S = {};

S.quad = `#version 300 es
out vec2 uv;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;

// куб шума 160³, повторяется без шва
S.cube = HEAD + `
in vec2 uv;out vec4 o;uniform int uLayer;
uint hs(ivec3 q,int s){uint h=uint(q.x)*374761393u+uint(q.y)*668265263u+uint(q.z)*2147483647u*3u+uint(s)*1274126177u+uint(q.z)*1103515245u;h=(h^(h>>13))*1274126177u;h^=h>>16;h*=2246822519u;return h^(h>>13);}
float gr(ivec3 q,int p,int s,vec3 a){q=((q%p)+p)%p;uint h=hs(q,s)&15u;float u=h<8u?a.x:a.y,w=h<4u?a.y:(h==12u||h==14u)?a.x:a.z;return ((h&1u)!=0u?-u:u)+((h&2u)!=0u?-w:w);}
float pn(vec3 x,int p,int s){ivec3 i=ivec3(floor(x));x-=vec3(i);vec3 u=x*x*x*(x*(x*6.-15.)+10.);
#define G(a,b,c) gr(i+ivec3(a,b,c),p,s,x-vec3(a,b,c))
return mix(mix(mix(G(0,0,0),G(1,0,0),u.x),mix(G(0,1,0),G(1,1,0),u.x),u.y),mix(mix(G(0,0,1),G(1,0,1),u.x),mix(G(0,1,1),G(1,1,1),u.x),u.y),u.z);}
void main(){vec3 c=vec3(floor(gl_FragCoord.xy),uLayer);float f=0.,r=0.,a=.5,A=0.;int p=5;
for(int k=0;k<4;k++){vec3 q=c*float(p)/160.;f+=a*pn(q,p,k+3);float e=1.-abs(pn(q,p,k+31))*1.7;r+=a*(e>0.?e*e:0.);A+=a;p*=2;a*=.55;}
o=vec4(sat(.5+f/A*1.05),sat(r/A),0,1);}`;

// карта диска сверху: r рукава, g пыль, b оттенок
S.disc = HEAD + NOISE + `
in vec2 uv;out vec4 o;uniform vec4 uArmA[8];uniform vec2 uArmB[8];uniform int uArms;uniform float uSeed,uVeins,uScraps;
float tw(float k,float f,float ox,vec2 P,float r,int ch){float A=-k*log((r+.03)/.16)/tan(uArmA[0].y),c=cos(A),s=sin(A);vec3 q=vec3((P.x*c-P.y*s)*f+ox,uSeed+ox,(P.x*s+P.y*c)*f-ox);return ch==0?F(q):R(q);}
void main(){vec2 p=(uv*2.-1.)*1.4;float sd=uSeed,x=p.x,z=p.y;
vec2 w0=vec2((F(vec3(x*2.1+sd,.3,z*2.1))-.5)*.11+(F(vec3(x*6.5,1.7+sd,z*6.5))-.5)*.045,(F(vec3(x*2.1,2.9,z*2.1+sd))-.5)*.11+(F(vec3(x*6.5+sd,4.1,z*6.5))-.5)*.045);
vec2 P=p+w0;float r=length(P)+1e-4,t=atan(P.y,P.x),arm=0.,lane=0.,wide=0.;
float along=F(vec3(x*3.7+2.,sd+1.1,z*3.7+5.)),fl=tw(.8,4.6,1.3,P,r,0)*.62+tw(.72,11.,2.9,P,r,0)*.38,fil=tw(.8,4.6,.7,P,r,1)*.6+tw(.86,8.5,3.3,P,r,1)*.4,spur=tw(.7,4.8,4.1,P,r,1);
for(int k=0;k<uArms;k++){vec4 a=uArmA[k];vec2 b2=uArmB[k];float si=sin(a.y),d=t-(a.x+log(r/.16)/tan(a.y));d-=6.2831853*floor(d/6.2831853+.5);d*=r*si;
 float w=a.z*(.42+.85*r)*(.62+.8*along),f=a.w*ss(b2.x*.7,b2.x*1.35,r)*(1.-ss(b2.y*.62,b2.y*1.12,r));
 for(int h=0;h<2;h++){                                      // ветвь и её же соседний виток, иначе у ядра виден шов
  float e=d/(d>0.?w*.55:w*.95),b=d/(d>0.?w*1.1:w*2.5);
  arm=max(arm,f*(.62*exp(-e*e)*(.45+1.1*along)+.46*exp(-b*b)));wide=max(wide,f*exp(-b*b*.7));
  float q=(d-w*.42)/(w*.24);lane=max(lane,f*exp(-q*q)*(.35+along));d-=sign(d)*6.2831853*r*abs(si);}}
float disk=ss(.05,.17,r)*(1.-ss(.6,1.12,r)),fc=ss(.47,.72,fl)*disk*uScraps;arm=fc>arm?fc+.25*arm:arm+.25*fc;
float vein=pow(ss(.4,.92,fil),1.3)*1.25*(.25*disk+.75*wide)*uVeins+ss(.6,.95,spur)*wide*wide*.32*uVeins;
float cz=tw(.8,13.,5.1,P,r,1)*.6+tw(.75,27.,2.2,P,r,1)*.4;lane+=ss(.3,.74,cz)*.95*exp(-r*r/.034)*ss(.012,.045,r);
lane+=vein*(1.-.5*sat(lane))*ss(.06,.34,arm+.35*exp(-r/.3));
float rr=length(p);o=vec4(arm,lane+.1*ss(.12,.35,rr)*(1.-ss(.65,1.05,rr)),F(vec3(x*1.9+7.,sd,z*1.9+3.)),1);}`;

// туманности: по одному мягкому пятну на строку в galaxy.json
S.nebV = `#version 300 es
layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec2 q;flat out vec4 c;
void main(){q=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*4.5;vec2 p=a.xy+q*a.z;c=vec4(b.yzw*a.w,b.x);gl_Position=vec4(p/1.4,0,1);}`;
S.nebF = HEAD + `in vec2 q;flat in vec4 c;out vec4 o;void main(){float s=sin(c.w),k=cos(c.w);vec2 u=vec2((q.x*k+q.y*s)/1.7,(-q.x*s+q.y*k)/.85);o=vec4(c.rgb*exp(-dot(u,u)),0);}`;

// сам космос в объёме: rgb свет, a толща пыли. За кадр считается один пиксель из каждой клетки k×k
S.march = HEAD + NOISE + `
in vec2 uv;out vec4 o;uniform sampler2D uMap,uNeb;
uniform vec3 uEye,uX,uY,uZ;uniform vec2 uTan,uJit,uCell,uSize;uniform float uTurn,uPix,uK;uniform int uSteps;
uniform vec3 cCore,cOld,cGas,cBright,cDeep,cDust;uniform float pCoreR,pCore,pOld,pGas,pDust,pErode,pNeb;
vec2 at(vec2 p){return p/1.4*.5+.5;}
void main(){
 vec2 px0=(floor(gl_FragCoord.xy)-1.)*uK+uCell,n0=(px0+.5+uJit)/uSize*2.-1.;vec3 d=normalize(uZ+uX*n0.x*uTan.x+uY*n0.y*uTan.y),E=vec3(0);float tau=0.;
 uvec2 hp=uvec2(px0+64.);uint hh=hp.x*1597334677u^hp.y*3812015801u;hh=(hh^(hh>>15))*2246822519u;hh^=hh>>13;float jit=fract(float(hh&65535u)/65536.+uTurn);   // своё смещение у каждого пикселя, без узора
 const float H=.17;float st=float(uSteps);
 for(int s=0;s<uSteps;s++){float m=1.-2.*(float(s)+jit)/st,y=H*(.16*m+.84*m*m*m),dl=H*(.16+2.52*m*m)*2./st/abs(d.y),t=(y-uEye.y)/d.y;
  if(t<.004)continue;vec3 p=uEye+d*t;float r=length(p.xz);if(r>1.32)continue;
  float br=sqrt(r*r+y*y*2.4),ed=1.-ss(.85,1.32,r),dt=0.;
  vec3 e=cCore*pCore*ed*(exp(-br/pCoreR*3.6)*9.+exp(-br/pCoreR*1.45)*1.25+exp(-br/pCoreR*.62)*.105);
  e+=cOld*pOld*ed*(exp(-r/.17)*1.15+.3*exp(-r/.42))*exp(-y*y/.002025)*1.6;
  if(abs(y)<.068){vec3 q=texture(uMap,at(p.xz)).rgb,nb=texture(uNeb,at(p.xz)).rgb;
   if(q.r+q.g+nb.r+nb.g>.02){
    float n1=F(vec3(p.x*5.5+1.,y*9.+2.,p.z*5.5)),wq=(n1-.5)*.35,n2=F(vec3(p.x*15.+wq*3.,y*20.,p.z*15.+4.)),n3=R(vec3(p.x*31.+wq*4.,y*36.+n2,p.z*31.)),n4=F(vec3(p.x*74.,y*74.,p.z*74.+n2));
    float px=t*uPix,k1=ss(.00085,.0003,px),k2=ss(.0004,.00013,px),x1=.5,x2=.5,x3=.5;      // вблизи проступает мелкая структура
    if(k1>0.){x1=R(vec3(p.x*83.+n1,y*83.+n2*2.,p.z*83.));x2=F(vec3(p.x*190.+n3,y*170.,p.z*190.));n4+=k1*((x1-.45)*.85+(x2-.5)*.7);n3+=k1*(x1-.45)*.42;}
    if(k2>0.){x3=F(vec3(p.x*430.,y*390.+n2*3.,p.z*430.+n3));n4+=k2*(x3-.5)*.9;}
    float n=n1*.4+n2*.27+n3*.21+n4*.12;vec2 dr=-p.xz/(r+.05)*.022;
    float m1=F(vec3((p.x+dr.x)*5.5+1.,y*9.+2.,(p.z+dr.y)*5.5)),m2=F(vec3((p.x+dr.x)*15.+wq*3.,y*20.,(p.z+dr.y)*15.+4.));
    float lit=clamp(1.+4.6*((n1-m1)*.55+(n2-m2)*.6),.22,2.3),hg=(.02+.022*n1)*(.45+.55*ss(.02,.22,r)),vg=exp(-y*y/(hg*hg));
    float cl=sat(q.r*1.05*vg-(1.-n)*pErode*(.55+.2*r)+.1*q.r),hz=q.r*vg*(.35+.65*n)*.16,kn=ss(.5,.8,n2*.4+n3*.4+n4*.2),wi=ss(.55,.92,n3*.6+n4*.4);
    cl=cl*cl*(.55+3.7*kn*kn)+cl*(.2+.28*wi)+hz*(.65+1.1*wi);
    vec3 gc=mix(mix(cGas,cDeep,ss(.42,.66,q.b)),cBright,ss(.12,.75,cl));gc=mix(gc,cOld,(1.-ss(.1,.42,r))*.8);
    e+=gc*pGas*4.2*cl*lit*(.44+.62*exp(-r/.4));
    vec3 q0=texture(uNeb,at(p.xz+vec2((n1-.5)*.1+(n2-.5)*.05,(n2-.5)*.07-(n1-.5)*.08))).rgb;float nn=ss(.38,.76,n2*.42+n3*.4+n4*.18);
    e+=q0*pNeb*2.6*(.05+2.3*nn*nn)*(.18+.82*ss(.04,.4,q.r))*lit*exp(-y*y/.0004);
    float th=.62*(.22+.78*ss(.02,.24,r)),hd=(.01+.016*n2)*th,rd=R(vec3(p.x*12.+n1*1.6,y*18.+3.,p.z*12.+n2*.5)),rf=R(vec3(p.x*38.+n2,y*40.,p.z*38.))+k1*((x1-.45)*.5+(x2-.5)*.3)+k2*(x3-.5)*.3;
    float lg=mix(q.g,texture(uMap,at(p.xz+vec2(n2-.5,n3-.45)*.03)).g,.7),dq=lg*1.2-(1.-(rd*.58+rf*.42))*.92+.1;dq=dq>0.?dq*dq/(dq+.16):0.;
    float du=min(dq,1.)*exp(-y*y/(hd*hd))/th*pDust*ss(.018,.085,r)*1.12;
    e+=cOld*vec3(1,.8,.62)*du*.01*lit*exp(-r/.5);dt=du*dl*3.;}}
  E+=e*exp(-(tau+dt*.6)*cDust)*dl;tau+=dt;}
 o=vec4(E,tau);}`;

// где точка диска была на прошлом кадре
const PAST = `
uniform sampler2D uPast;uniform vec3 uEye,uX,uY,uZ,uEye0,uX0,uY0,uZ0;uniform vec2 uTan,uCell,uSize;uniform float uK;uniform int uMode;   // 0 с нуля, 1 камера стоит, 2 едет
vec4 sharp(vec2 u){vec2 z=uSize,p=u*z,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(1.5*f-2.5),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(.5*f-.5),w=w1+w2,m=(c+w2/w)/z,a=(c-1.)/z,b=(c+2.)/z;
 vec4 t=texture(uPast,vec2(m.x,a.y))*w.x*w0.y+texture(uPast,vec2(a.x,m.y))*w0.x*w.y+texture(uPast,m)*w.x*w.y+texture(uPast,vec2(b.x,m.y))*w3.x*w.y+texture(uPast,vec2(m.x,b.y))*w.x*w3.y;
 return max(t/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y),0.);}
bool past(vec2 p,out vec4 was){was=vec4(0);if(uMode==0)return false;if(uMode==1){was=texelFetch(uPast,ivec2(p),0);return true;}
 vec2 n0=(p+.5)/uSize*2.-1.;vec3 d=uZ+uX*n0.x*uTan.x+uY*n0.y*uTan.y,w=uEye-d*uEye.y/d.y-uEye0;float z=dot(w,uZ0);vec2 h=vec2(dot(w,uX0)/uTan.x,dot(w,uY0)/uTan.y)/z;
 if(z<=0.||abs(h.x)>=1.||abs(h.y)>=1.)return false;was=sharp(h*.5+.5);return true;}
`;
// насколько свежие пиксели разошлись с прошлым кадром
S.drift = HEAD + PAST + `
out vec4 o;uniform sampler2D uNew;void main(){vec2 c=floor(gl_FragCoord.xy),p=(c-1.)*uK+uCell;vec4 was;o=vec4(0);if(all(greaterThanEqual(p,vec2(0)))&&all(lessThan(p,uSize))&&past(p,was))o=texelFetch(uNew,ivec2(c),0)-was;}`;
// от расхождения нужна только общая яркость: мелочь, попавшая в редкую сетку, иначе рисует квадраты
S.calm = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uD;void main(){vec4 s=texture(uT,uv)*.1964;s+=(texture(uT,uv+uD*1.4116)+texture(uT,uv-uD*1.4116))*.2969;s+=(texture(uT,uv+uD*3.2941)+texture(uT,uv-uD*3.2941))*.0945;s+=(texture(uT,uv+uD*5.1765)+texture(uT,uv-uD*5.1765))*.0104;o=s;}`;
// полный кадр: старое едет вместе с диском, поправка плавно раздаётся всем, свежие пиксели встают на свои места
S.join = HEAD + PAST + `
out vec4 o;uniform sampler2D uNew,uDrift;uniform float uAlpha,uShare;
void main(){vec2 p=floor(gl_FragCoord.xy),c=floor(p/uK),z=vec2(textureSize(uNew,0)),u=((p-uCell)/uK+1.5)/z;vec4 was;bool mine=all(lessThan(abs(p-c*uK-uCell),vec2(.5)));
 if(!past(p,was)){o=texture(uNew,u);return;}
 if(uShare>0.)was=max(was+uShare*texture(uDrift,u),0.);
 o=mine?mix(was,texelFetch(uNew,ivec2(c)+1,0),uAlpha):was;}`;

// дальняя дымка зависит только от направления взгляда, поэтому считается один раз
S.haze = HEAD + NOISE + `
in vec2 uv;out vec4 o;uniform float uSeed11;
void main(){vec2 a=uv*2.-1.,q=vec2(a.x+a.y,a.x-a.y)*.5;vec3 d=normalize(vec3(q.x,abs(q.x)+abs(q.y)-1.,q.y)),k=vec3(dot(d,vec3(.61,.53,-.59)),dot(d,vec3(-.72,.66,-.21)),dot(d,vec3(.28,.55,.79)));float S1=uSeed11;
 float w1=F(vec3(k.x*4.3+S1,k.y*4.3+1.,k.z*4.3)),w2=F(vec3(k.x*4.3+3.,k.y*4.3,k.z*4.3+S1)),f1=F(vec3(k.x*2.6+w1*1.1+S1*.7,k.y*2.6+w2*1.1,k.z*2.6)),f2=F(vec3(k.x*8.+w2,k.y*8.+S1*.3,k.z*8.+w1)),fr=R(vec3(k.x*6.+w1*1.4,k.y*6.+w2*1.4,k.z*6.)),f3=R(vec3(k.x*15.+f2*1.2,k.y*15.+f1*1.5,k.z*15.)),f4=F(vec3(k.x*34.+f3,k.y*34.,k.z*34.+f2));
 o=vec4(pow(ss(.3,.86,f1*.5+f2*.2+fr*.14+f3*.1+f4*.06),1.7)*(.3+1.5*ss(.3,.8,f3*.55+f4*.45))*1.35);}`;
S.scene = HEAD + `
in vec2 uv;out vec4 o;uniform sampler2D uVol,uHaze;uniform vec3 uX,uY,uZ,cDust,cHaze;uniform vec2 uTan;uniform float pHaze;
void main(){vec2 n0=uv*2.-1.;vec3 d=uZ+uX*n0.x*uTan.x+uY*n0.y*uTan.y;d.y=min(d.y,0.);vec2 q=d.xz/(abs(d.x)+abs(d.y)+abs(d.z));float bg=texture(uHaze,vec2(q.x+q.y,q.x-q.y)*.5+.5).r;
 vec4 v=texture(uVol,uv);o=vec4(v.rgb+exp(-v.a*cDust)*(cHaze*.05*bg*pHaze+vec3(.0016,.0018,.003)),1);}`;

// звёзды: настоящие точки в объёме, пыль перед ними их гасит
S.starV = HEAD + `
precision highp usampler2D;uniform usampler2D uStars;
uniform vec3 uEye,uX,uY,uZ,cDust,cYoung,cOld;uniform vec2 uTan,uSize;uniform float uFar,uQ,uGain,uD0,uFlow,uPath;uniform sampler2D uVol;flat out vec3 col;out vec2 q;
void main(){int id=gl_VertexID/3,n=gl_VertexID-id*3;uvec4 e=texelFetch(uStars,ivec2(id&1023,id>>10),0);gl_Position=vec4(9);
 vec4 a=vec4(unpackSnorm2x16(e.x),unpackSnorm2x16(e.y));vec3 p=a.xyz*1.4,c=mix(cOld,cYoung,float(e.w&255u)/255.);vec2 b=vec2(uintBitsToFloat(e.z),a.w*8.);
 // звезда проплывает короткую дугу по орбите: в начале дуги медленно разгорается, в конце гаснет и начинает заново. Рукава поэтому не размываются
 if(uPath>0.&&(e.w>>8&1u)==0u){float t=fract(uFlow+float(uint(id)*2654435769u>>8)/16777216.),k=-(t-.5)*uPath/(length(p.xz)+.05),s=sin(k),n=cos(k);p.xz=vec2(p.x*n-p.z*s,p.x*s+p.z*n);b.x*=ss(0.,.25,t)*(1.-ss(.75,1.,t))/.75;}
 vec3 w=uFar>0.?p*40.:p-uEye;float z=dot(w,uZ);if(z<.01)return;vec2 h=vec2(dot(w,uX)/uTan.x,dot(w,uY)/uTan.y)/z;if(abs(h.x)>1.02||abs(h.y)>1.02)return;
 float f=uFar>0.?1.:sat(.5-p.y/.05),zf=uFar>0.?1.:clamp(pow(uD0/z,1.35),.4,26.);vec3 T=mix(vec3(1),exp(-textureLod(uVol,h*.5+.5,0.).a*cDust),f);
 float R=b.y*max(uQ,.8)*.6*pow(max(zf,1.),.22);col=c*T*b.x*zf*mix(uQ*uQ,max(uQ,.45*uQ+.3),sat((b.y-1.06)*6.)*.8)*uGain/(3.14159*R*R);
 float top=max(col.r,max(col.g,col.b));if(top<.00012)return;float cut=clamp(sqrt(max(log(top/.0005),0.)),1.1,2.5);
 vec2 k=n==0?vec2(0,2):n==1?vec2(-1.7320508,-1):vec2(1.7320508,-1);k*=cut+.35/R;q=k;gl_Position=vec4(h+k*R*2./uSize,0,1);}`;
S.starF = HEAD + `flat in vec3 col;in vec2 q;out vec4 o;void main(){o=vec4(col*exp(-dot(q,q)),0);}`;
// далёкие галактики
S.farV = HEAD + `layout(location=0) in vec3 p;layout(location=1) in vec3 c;layout(location=2) in vec4 b;uniform vec3 uX,uY,uZ,cDust;uniform vec2 uTan;uniform float uQ;uniform sampler2D uVol;out vec3 col;flat out vec4 k;
void main(){float z=dot(p,uZ);if(z<.01){gl_Position=vec4(9);gl_PointSize=1.;return;}vec2 h=vec2(dot(p,uX)/uTan.x,dot(p,uY)/uTan.y)/z;gl_Position=vec4(h,0,1);k=b;gl_PointSize=b.x*uQ*8.;col=c*b.w*exp(-textureLod(uVol,h*.5+.5,0.).a*cDust);}`;
S.farF = HEAD + `in vec3 col;flat in vec4 k;out vec4 o;void main(){vec2 q=(gl_PointCoord-.5)*8.;float s=sin(k.y),c=cos(k.y);vec2 u=vec2(q.x*c+q.y*s,(-q.x*s+q.y*c)/k.z);float l=length(u);o=vec4(col*(exp(-l*1.7)-exp(-6.8))*step(l,4.),0);}`;

// свечение
S.down = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uD;void main(){vec3 s=vec3(0);for(int j=0;j<4;j++)for(int i=0;i<4;i++)s+=min(texture(uT,uv+(vec2(i,j)-1.5)*uD).rgb,6.);o=vec4(s/16.,1);}`;
S.blur = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uD;void main(){vec3 s=texture(uT,uv).rgb;float w=1.;for(int i=1;i<8;i++){float g=exp(-float(i*i)/11.);s+=(texture(uT,uv+uD*float(i)).rgb+texture(uT,uv-uD*float(i)).rgb)*g;w+=2.*g;}o=vec4(s/w,1);}`;
S.glow = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uB1,uB2,uB3;
vec3 cub(sampler2D t,vec2 u){vec2 z=vec2(textureSize(t,0)),p=u*z-.5,f=fract(p);p-=f;vec2 a=f*f*(3.-2.*f);vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w3=f*f*f/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,h0=p-.5+w1/g0+0.,h1=p+1.5+w3/g1;return (texture(t,(h0+0.)/z).rgb*g0.x+texture(t,vec2(h1.x,h0.y)/z).rgb*g1.x)*g0.y+(texture(t,vec2(h0.x,h1.y)/z).rgb*g0.x+texture(t,h1/z).rgb*g1.x)*g1.y;}
void main(){o=vec4(texture(uB1,uv).rgb*.05+cub(uB2,uv)*.045+cub(uB3,uv)*.035,1);}`;
S.final = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uT,uGlow;uniform float uExp,uSat,uFade;
void main(){vec3 a=(texture(uT,uv).rgb*.92+texture(uGlow,uv).rgb)*uExp;
 float g=dot(a,vec3(1./3.));a=max(g+(a-g)*uSat,0.);float m=max(a.r,max(a.g,a.b))+1e-6,t=1.-exp(-m*1.25);vec3 c=a/m;float w=sat((t-.72)/.28);c+=(1.-c)*w*w*.55;
 c=pow(clamp(c*t,0.,1.),vec3(1./2.2));c=c*c*(3.-2.*c)*.55+c*.45;
 float n=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);o=vec4(c*uFade+(n-.5)/255.,1);}`;
