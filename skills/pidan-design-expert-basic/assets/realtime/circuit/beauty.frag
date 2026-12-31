#version 300 es
precision highp float;
uniform sampler2D signmap;
uniform vec3 eye,paint;
uniform float mirror,sweep;
in vec3 local,n;
in vec2 uv;
flat in vec3 id;
out vec4 color;
const vec3 overhead=vec3(.91,.938,1.),warm=vec3(1.,.258,.14);
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float strip(float x,float r){return 1.-smoothstep(.0,r,abs(x));}
float wing(float x,float r){return exp(-abs(x)/r);}
vec3 cyc(vec3 r,vec3 p){
 // Moving strip lights, two key softboxes, a long back kicker and a warm floor bounce.
 float side=r.x+p.x*.11+sin(p.z*1.35)*.028;
 float far=r.z+p.z*.12;
 float h=r.y+p.y*.18;
 float x=far+sweep*.7-.58;
 float key=strip(h-.2*side-.71,.088)*smoothstep(.19,1.1,side+.58);
 float sc=strip(r.x+.16*far+.32,.104)*smoothstep(.01,1.,h);
 float longKey=wing(h+far*.084-.32,.034)*smoothstep(-1.,-.23,side);
 float sun=strip(x+.22*r.y,.19)*smoothstep(.12,.6,h);
 float farSide=wing(h-.13*side+.05,.052)*smoothstep(.08,.68,side);
 float crest=pow(sat(far-.06*side),9.)*2.;
 return overhead*(.018+.26*sat(h)+2.4*key+.91*sc+4.12*longKey+1.56*sun+.33*crest)
     +warm*(farSide*2.3+.55*wing(side-.61,.078)*(.49+.51*h));
}
void main(){
 int m=int(round(id.x));
 float b=id.y;
 vec3 v=normalize(eye*vec3(1.,mirror,1.)-local),N=normalize(n+1e-7);
 if(dot(N,v)<0.)N=-N;
 vec3 R=reflect(-v,N);
 float facing=sat(dot(N,v)),F=pow(1.-facing,3.);
 float key=sat(dot(N,normalize(vec3(.4,.86,-.37))));
 float edge=sat(dot(N,normalize(vec3(-.74,.36,.47))));
 float limb=smoothstep(.18,.95,N.y);
 float side=sat(N.x);
 vec3 shell=paint;
 vec3 e=cyc(R,local),result;
 float rise=smoothstep(.03,.34,local.y);
 float ribbon=strip(local.z+local.x*.66+sweep*4.-2.,.96);
 float stripe=abs(local.x);
 vec3 lit=.13*vec3(.69,.78,1.)+.87*key*overhead+.78*edge*warm+.28*limb+.23*side+.51*ribbon;
 vec3 rim=vec3(.77,.82,.9)*(.44*F*sat(.09+N.y));
 if(m==10){
  if(b>.88&&local.y>.19&&stripe<.10)shell=vec3(.94,.94,.89);
  if(b>.88&&abs(stripe-.12)<.008)shell=vec3(.074);
  if(local.y<.24&&stripe>.39)shell*=.29;
  result=shell*(lit*vec3(1.02,.82,.81))*(.95-.18*F)*(.54+.46*rise)+e*(.078+.85*F)+rim*.36;
  result+=vec3(.058,.012,.009)*sat(N.y);
 }else if(m==11){
  result=vec3(.014,.019,.028)+e*mix(.25,.87,F)*vec3(.83,.91,1.)+rim*.26;
  result+=strip(local.x+.142,.017)*smoothstep(.75,1.1,local.y)*vec3(.31,.34,.38);
 }else if(m==12){
  float weave=.022*step(.5,fract(local.x*142.+local.z*110.));
  result=(.03+weave)*lit+e*(.068+.48*F)+rim*.27;
 }else if(m==13||m==15||m==16){
  float f=uv.y;
  vec3 rubber=vec3(.062,.066,.082);
  if(m==15){
    rubber=vec3(.19,.20,.23)+.2*smoothstep(.973,1.,f);
  }else if(m==16){
    float a=uv.x*6.28318;
    float spoke=abs(sin(a*7.+f*2.7));
    float vent=step(.3,sin(a*28.))*step(.54,f);
    rubber=vec3(.07,.076,.094)+vec3(.12,.13,.14)*(1.-vent*.6);
    if(cos(a)>.67&&f>.49&&f<.79)rubber=vec3(.63,.045,.005);
    rubber=mix(rubber,vec3(.019,.023,.027),1.-smoothstep(.19,.3,spoke));
    rubber+=vec3(.36)*strip(spoke-.19,.042);
    if(f<.32)rubber=vec3(.052)+.42*strip(f-.28,.016);
    if(f<.16)rubber=vec3(.61,.51,.38);
  }else if(b!=0.){
    rubber+=vec3(.64,.45,.27)*strip(f-.841,.014);
    if(f>.853&&f<.938&&abs(cos(uv.x*6.28318))>.87)rubber+=.29*step(.22,sin(uv.x*439.));
    rubber+=vec3(.061)*strip(f-.751,.03);
  }
  result=rubber*(.42+.83*rise)*(.16+.61*lit)+e*.084+rim*.44;
 }else if(m==17)result=vec3(.838,.941,1.1);
 else if(m==14)result=vec3(1.41,.012,.022);
 else if(m==18){
  vec2 t=vec2(b>0.?1.-uv.x:uv.x,uv.y);
  result=textureLod(signmap,vec2(t.x,(6.+t.y)/8.),.69).rgb*(.41+.74*lit);
 }else result=(.06+e*.24)*lit;
 float alpha=1.;
 if(mirror<0.){
   alpha=.36*exp(-4.6*max(0.,local.y));
   result=mix(result,vec3(.053,.045,.055),.47);
 }else{
   result*=.48+.52*smoothstep(-.03,.115,local.y);
   result+=.035*warm*pow(sat(1.-key),2.);
 }
 result=clamp(result,vec3(.002),vec3(1.));
 result=pow(result,vec3(1.16));
 color=vec4(result*alpha,alpha);
}
