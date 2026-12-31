in vec2 uv;
out vec4 frag;
// Curved, intersecting hogbacks. A single field supplies water, land, trees and isohypses.
float summit(vec2 q,vec2 origin,float tip,vec2 k,float rake){
 vec2 p=q-origin;
 vec2 r=vec2(p.x+p.y*rake,p.y-p.x*rake)*k;
 float m=max(max(abs(r.x)*.87+abs(r.y)*.42,abs(r.y)),length(r)*.8);
 return tip-m;
}
float spine(vec2 p){
 float a=0.,w=.56;
 float gain=1.;
 for(int i=0;i<7;i++){
  float n=1.-abs(2.*noise(p)-1.);
  float v=n*n*gain;
  a+=v*w;
  gain=clamp(.42+1.28*v,0.,1.);
  w*=.46;
  p=spin*p*2.086+vec2(2.92,1.05);
 }
 return a;
}
void main(){
 vec2 p=uv*mapScale+mapMin;
 float z=p.y;
 vec2 warp=noise4(p*.64+12.).gb-.5;
 vec2 q=p+.37*warp+.105*(noise4(p*2.5).ab-.5)+.034*(noise4(p*8.3).gb-.5);
 float rid=spine(q*.92+23.72);
 float slope=fbm(q*.57+3.71);
 float distant=.68+1.69*spine(q*.30+6.3)+1.14*slope;
 float cap=summit(q,vec2(2.17,4.05),3.39,vec2(1.06,.62),-.38);
 cap=max(cap,summit(q,vec2(2.90,3.44),3.05,vec2(1.24,.66),-.02));
 cap=max(cap,summit(q,vec2(4.36,3.28),2.65,vec2(.72,.89),.50));
 cap=max(cap,summit(q,vec2(1.76,1.35),2.15,vec2(1.26,.67),.25));
 cap=max(cap,summit(q,vec2(-2.27,3.25),2.67,vec2(.88,.66),.39));
 cap=max(cap,summit(q,vec2(-3.17,5.63),2.91,vec2(.74,.88),-.13));
 cap=max(cap,summit(q,vec2(-2.29,7.56),3.11,vec2(.88,.7),-.43));
 cap=max(cap,summit(q,vec2(2.54,7.98),2.32,vec2(1.12,.74),-.53));
 cap=max(cap,summit(q,vec2(-3.99,9.94),3.61,vec2(.88,.62),-.37));
 cap=max(cap,summit(q,vec2(3.82,12.72),2.43,vec2(.69,.76),.56));
 cap=max(cap,summit(q,vec2(-3.28,17.82),3.42,vec2(.84,.59),-.56));
 cap=max(cap,summit(q,vec2(-2.16,17.16),2.76,vec2(.94,.97),.77));
 cap=max(cap,summit(q,vec2(.75,20.33),3.59,vec2(.96,.6),-.14));
 cap=max(cap,summit(q,vec2(1.64,19.43),3.17,vec2(.72,.57),.3));
 cap=max(cap,summit(q,vec2(3.32,18.08),3.66,vec2(.81,.85),-.18));
 float sharp=spine(q*3.46+p*1.16+5.61);
 float spineBase=max(.22,max(cap,distant*(.67+.55*smoothstep(2.1,6.5,abs(p.x))+.42*smoothstep(12.,17.,z))));
 float bend=abs(p.x-lineX(z));
 float canyon=smoothstep(2.0,4.7,z)*(1.-smoothstep(7.2,9.5,z));
 float lake=exp(-sq((z-10.87)/1.67));
 float lower=.10+.035*sin(z*1.65)+.04*sin(z*2.9);
 float waterWidth=.13+lower*.79+.87*lake-.076*canyon;
 float edge=bend-waterWidth+(fbm(p*5.8)-.5)*(.083+.14*sat(bend))+.062*warp.x;
 float bank=max(0.,edge);
 float cliffs=(.5+.5*sin(z*2.4+2.4*p.x+1.2*slope));
 float shelf=(1.-smoothstep(.26,1.65,bank))*(1.-.58*cliffs);
 float rise=(1.-exp(-bank*(.70+.46*canyon)))*(.77+.26*slope);
 float relief=mix(rise,1.,smoothstep(.62,2.54,bank))*(1.-.75*shelf);
 float erosion=((rid-.45)*.58+(slope-.5)*.54+(sharp-.43)*.118)*(.55+.22*spineBase);
 float mountain=(spineBase+erosion)*relief;
 float detail=(sharp-.46)*.046+(noise(p*72.)-.5)*.005;
 float ledge=cliffs*canyon*(1.-smoothstep(.37,.97,bank))*(.14+.24*rid)*smoothstep(.03,.27,bank);
 float ground=mountain+ledge+detail*smoothstep(-.016,.1,edge);
 ground+=min(0.,edge)*.61-.012;
 // A high basin and a chain of peaks close the view beyond the outlet.
 ground=mix(ground,spineBase+erosion,smoothstep(12.8,16.7,z));
 float start=1.-smoothstep(-1.85,2.0,z);
 ground*=1.-start*.24;
 frag=encodeElev(ground,slope,rid);
}
