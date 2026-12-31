in vec3 wp;
in float floorY;
in float glint;
out vec4 frag;

vec3 lake(vec3 p,vec3 rd,float d,float h,vec4 field) {
 vec2 xz=p.xz;
 vec2 view=gl_FragCoord.xy/size;
 vec2 xy=vec2(view.x,1.-view.y);
 float a=(.00047*clockTime);
 vec2 wind=vec2(.006,.029)*clockTime;
 vec2 small=noise4(xz*vec2(44.,155.)+wind*10.).gb-.5;
 vec2 ripple=noise4(xz*vec2(97.,640.)-wind*12.).br-.5;
 vec2 wave=(small+noise4(xz*vec2(31.,32.)-wind*6.).ag-.5)*.004+ripple*.0035;
 vec3 reflection=texture(uMirror,xy+vec2(1.,2.)*wave*(1./max(.66,d*.32))).rgb;
 float fresnel=pow(1.-sat(-rd.y),3.25);
 vec3 shelf=mix(vec3(.127,.446,.462),vec3(.114,.313,.365),night);
 vec3 deep=mix(vec3(.027,.222,.251),vec3(.021,.159,.234),night);
 float edge=1.-smoothstep(-.006,.045,-h+.009*small.x);
 float shoal=fbm(xz*vec2(21.,24.)+small*.15);
 float shimmer=noise(xz*vec2(417.,269.)+vec2(.052,-.163)*clockTime);
 shelf*=.58+.55*shoal+.17*shimmer;
 vec3 body=mix(deep,shelf,edge*.85+small.y*.1);
 vec3 reflected=mix(reflection,body,.055);
 vec3 outRgb=mix(body,reflected,.08+.86*fresnel);
 outRgb+=vec3(.98,.82,.65)*pow(sat(1.-5.*abs(wave.y*9.+rd.y+.107)),12.)*pow(sat(-rd.x),4.)*(1.-night)*.52;
 outRgb+=vec3(.024,.072,.078)*(.55+shimmer*.45)*(1.-smoothstep(.1,1.85,d))*(1.-.72*night);
 outRgb+=pow(shimmer,5.)*smoothstep(.53,.91,ripple.x+.5)*vec3(.054,.088,.094)*(.84-.61*night);
 float riverLight=.032+.081*fresnel+.054*edge;
 outRgb+=night*(riverLight+.028*shimmer)*vec3(.43,.715,1.);
 return outRgb;
}
void main(){
 if(reflectPass>.5&&floorY<.0003)discard;
 vec3 ray=wp-eye;
 float dist=length(ray);vec3 rd=ray/dist;
 vec2 p=wp.xz;
 vec2 tc=coord(p);
 vec4 info=textureLod(uElevation,tc,0.);
 float h=readH(info);
 vec4 field=textureLod(uLand,tc,0.);
 vec3 n=normalAt(field);
 float north=field.w;
 float ao=field.b;
 float rock=h;
 vec3 colour;
 if(floorY<0.&&reflectPass<.5){
  colour=lake(wp,rd,dist,h,field);
 } else {
  // Directional strata and broken stone on the same surface at every distance.
  vec2 planar=vec2(p.x+p.y*.54,p.y*.46-p.x*.51+h*1.42);
  float slope=n.y;
  float climb=1.-slope;
  float patches=noise(p*11.2);
  vec4 g=noise4(planar*vec2(48.,18.));
  vec4 g1=noise4(planar*vec2(106.,74.));
  vec4 g2=noise4(planar*vec2(359.,296.));
  float talus=.54*g.x+.29*g1.r+.17*g2.b;
  float dark=abs(talus-.42);
  float crease=1.-sat(abs(noise(planar*vec2(134.,65.)+g.r*1.6)-.53)*7.);
  float rib=sin(h*312.+p.x*93.-p.y*28.+noise(p*17.)*5.);
  float nearCrack=noise(planar*vec2(295.,410.)+g2.xy*1.7);
  float fragments=fbm(planar*610.+g1.bg*2.);
  float grit=(.22*nearCrack+.24*fragments+.12*g.r-.285)*(1.-smoothstep(.35,2.35,dist));
  float variation=.50*patches+.24*info.z+.26*g.b;
  float frost=variation-.47+(.42*(g.r-.5)+.28*(g1.b-.5)+.20*(g2.g-.5));
  float snowline=1.45+(info.z-.5)*.72+.17*n.x;
  float snowDepth=h-snowline+frost*.52;
  float ice=smoothstep(.0,.32,snowDepth);
  float exposed=slope+.48*frost-.024*crease+.013*rib;
  float snow=ice*smoothstep(.445,.56,exposed+sat(snowDepth*.47)*.22);
  float vegetation=smoothstep(.0,.23,h)*(1.-smoothstep(.58,1.41,h+frost*.48))*smoothstep(.38,.84,slope);
  float treeLine=vegetation*smoothstep(.04,.28,h)*(1.-smoothstep(.48,.93,h+variation*.18));
  vec3 n2=normalize(n+vec3(g.g+g1.r-1.,g1.b+g2.g-1.,g1.g+g2.b-1.)*mix(.222,.11,snow));
  float diff=max(.0,dot(n2,sun));
  float shadow=smoothstep(.01,.99,north);
  float spec=mix(sat(dot(n2,normalize(sun-rd))),sat(dot(n2,normalize(moonVector-rd))),night);
  vec3 shale=mix(vec3(.165,.179,.204),vec3(.462,.427,.394),sat(.14+.66*variation+.19*rib*.15+.18*(slope-.5)));
  shale*=.62+.76*talus+(.06*rib-.155*crease)*climb;
  vec3 meadow=mix(vec3(.12,.192,.162),vec3(.438,.418,.235),sat(.04+.55*patches+.42*g.x));
  vec3 forest=mix(vec3(.068,.137,.122),vec3(.15,.224,.174),g1.r);
  vec3 stone=mix(shale,meadow,vegetation);
  stone*=.97+.095*(g.g+g2.r-.95);
  stone=mix(stone,forest,smoothstep(.34,.74,treeLine+.32*frost));
  float sand=(1.-smoothstep(.0,.065,h))*smoothstep(.34,.94,slope);
  stone=mix(stone,vec3(.4,.36,.304)*(.7+.49*g.r),sand);
  vec3 snowCol=mix(vec3(.664,.816,.909),vec3(1.0,.984,.92),sat(.2+.4*slope+.43*patches));
  vec3 albedo=mix(stone,snowCol,snow)*(1.+grit*2.28);
  float skyview=(.61+.37*slope)*(.63+.37*ao);
  vec3 sunLight=mix(vec3(1.51,.895,.512),vec3(.29,.455,.746),night);
  vec3 bounce=mix(vec3(.392,.563,.786),vec3(.084,.173,.322),night);
  vec3 fill=mix(vec3(.16,.102,.085),vec3(.058,.103,.142),night)*sat(dot(n2,vec3(.75,-.25,.324)));
  vec3 amb=(bounce*skyview+fill)*(.68+.32*ao);
  vec3 radiance=albedo*(amb+sunLight*mix(diff*shadow,max(.0,dot(n2,moonVector))*glint,night)*(.76+.24*ao));
  radiance+=pow(spec,22.)*mix(shadow,glint,night)*sunLight*(.07+.05*snow);
  // Smooth highlight roll-off preserves detail on lit snow.
  colour=mix(radiance,1.-exp(-radiance*1.68),smoothstep(.33,1.,radiance));
  colour+=vec3(.012,.023,.031)*(.60+.4*(1.-night));
  if(reflectPass>.5&&h<=0.)colour=mix(vec3(.27,.43,.46),vec3(.07,.13,.18),night);
 }
 colour=atmosphere(colour,rd,dist,wp.y);
 // Evaluate derivatives for every visible fragment before contour masking.
 float height=(wp.y+1.2)*10.;
 vec2 gradient=vec2(dFdx(height),dFdy(height));
 if(contour>.0001&&floorY>.0001&&reflectPass<.5){
  float thin=abs(fract(height+.5)-.5);
  float bold=abs(fract(height/5.+.5)-.5)*5.;
  float px=max(.00025,length(gradient));
  float width=clamp(size.y/990.,1.,1.74);
  float fine=1.-smoothstep(.12*px*width,1.20*px*width,thin);
  float key=1.-smoothstep(.31*px*width,1.61*px*width,bold);
  float k=1.-smoothstep(.27,.8,px*width);
  float w=smoothstep(.0,1.,contour*1.55+.42-.063*min(10.,dist)-.38);
  float relief=.39+.61*sat(dot(n,normalize(vec3(-.38,.72,-.54))))+.13*n.y;
  float facing=sat(-dot(n,rd));
  vec3 topo=mix(vec3(.068,.252,.279),vec3(.071,.191,.287),night)*relief*(.43+.57*ao);
  vec3 ink=mix(vec3(.794,.914,.88),vec3(1.,.777,.418),key);
  float u=sat(.806*fine*k+.97*key*(1.-smoothstep(.9,2.2,px)));
  vec3 base=colour*.33+topo*(.74+.38*facing);
  base+=vec3(.026,.039,.048)*sat(height*.032);
  vec3 map=mix(base,ink,u);
  colour=mix(colour,map,w*(1.-smoothstep(9.,18.,dist)));
 }
 frag=vec4(colour+grain(gl_FragCoord.xy),1.);
}
