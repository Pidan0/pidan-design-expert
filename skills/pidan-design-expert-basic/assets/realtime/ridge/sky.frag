in vec2 uv;
out vec4 frag;
float cirrus(vec2 q) {
 q=q*vec2(.54,1.75);
 float w=.011*clockTime;
 q+=vec2(w*.5,-w*.22);
 q+=noise4(q*.27).ag*.84;
 return .67*fbm(q)+.25*fbm(q*3.26)+.08*fbm(q*10.4);
}
void main(){
 vec3 rd=through(uv);
 float up=pow(sat(rd.y*1.52),.79);
 float halo=pow(sat(dot(rd,glowDir())),4.);
 float soft=pow(sat(dot(rd,glowDir())),15.);
 vec3 horizon=airColour(rd);
 vec3 mid=mix(vec3(.254,.422,.584),vec3(.105,.197,.346),night);
 vec3 high=mix(vec3(.105,.252,.387),vec3(.026,.048,.114),night);
 vec3 air=mix(horizon,mid,smoothstep(.0,.52,up));
 air=mix(air,high,smoothstep(.12,1.1,up));
 air+=halo*vec3(.213,.054,-.022)*(1.-night)*(.95-.62*up);
 air+=soft*vec3(.092,.065,.044)*(1.-night);
 vec2 q=rd.xz/(max(.018,rd.y)+.029);
 float clouds=cirrus(q*.89+vec2(-.24,1.)+eye.xz*.071);
 float steppe=smoothstep(.16,.27,up)*(1.-smoothstep(.26,.84,up));
 float filigree=smoothstep(.54,.735,clouds)*(.15+.42*steppe);
 air=mix(air,mix(mix(vec3(.984,.916,.844),vec3(1.07,.82,.615),halo),vec3(.268,.367,.482),night),filigree);
 vec2 pts=rd.xz/(abs(rd.y)+.25)*78.;
 float star=smoothstep(.996,1.,hash12(floor(pts)))*(1.-smoothstep(.02,.33,length(fract(pts)-.5)));
 air+=star*night*up*(.28+.45*hash12(floor(pts)*2.37));
 vec3 moon=normalize(vec3(.635,.285,.98));
 float rad=length(rd-moon);
 float disk=length(rd-glowDir());
 air+=vec3(.204,.198,.136)*(1.-night)*(exp(-disk*8.)+exp(-disk*18.));
 air=mix(air,vec3(1.,1.,.971),(1.-night)*(1.-smoothstep(.020,.022,disk)));
 air+=vec3(.116,.036,.004)*(1.-night)*exp(-disk*11.);
 air+=night*vec3(.86,.95,1.)*(.52*exp(-rad*6.)+.36*exp(-rad*20.));
 air=mix(air,vec3(1.,1.,.944),night*(1.-smoothstep(.026,.027,rad)));
 air=mix(horizon,air,smoothstep(-.04,.055,rd.y));
 frag=vec4(air+grain(gl_FragCoord.xy),1.);
}
