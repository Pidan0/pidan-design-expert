in vec2 uv;
out vec4 frag;
void main(){
 vec2 p=uv*mapScale+mapMin;
 float H=heightAt(p);
 vec2 d=vec2(texel,0.);
 vec2 s=vec2(heightAt(p-d.xy)-heightAt(p+d.xy),heightAt(p-d.yx)-heightAt(p+d.yx));
 vec3 n=normalize(vec3(s.x,texel*2.,s.y));
 vec2 stereo=n.xz/(1.+n.y);
 float shade=1.;
 float march=texel*1.4;
 for(int j=0;j<29;j++){
  float h=heightAt(p+sun.xz*march);
  float margin=(H+.008+march*sun.y-h)/march;
  shade=min(shade,smoothstep(-.076,.128,margin));
  march=march*1.212+.004;
 }
 float ao=0.;
 float dist=.035;
 vec2 e=vec2(1.,0.);
 for(int i=0;i<3;i++){
  float sum=0.;
  for(int j=0;j<5;j++){
   float h=heightAt(p+e*dist);
   sum+=max(0.,(h-H)/dist);
   e=mat2(.30901699,-.95105652,.95105652,.30901699)*e;
  }
  ao+=sum/15.;
  e=spin*e;dist*=3.22;
 }
 frag=vec4(stereo*.5+.5,1.-sat(ao*.67),shade);
}
