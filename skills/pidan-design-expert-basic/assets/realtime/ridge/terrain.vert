layout(location=0) in vec2 grid;
uniform vec2 layer; // grid spacing and half extent
out vec3 wp;
out float floorY;
out float glint;
void main(){
 float stepSize=layer.x;
 vec2 base=2.*floor(eye.xz/(2.*stepSize)+.5);
 vec2 worldGrid=grid+base;
 vec2 p=worldGrid*stepSize;
 float h=heightAt(p);
 float edge=max(abs(grid.x),abs(grid.y));
 float w=smoothstep(layer.y-14.,layer.y-1.,edge);
 if(w>.0){
  vec2 rem=mod(grid,vec2(2.));
  vec2 off=stepSize*rem;
  off.x*=-1.;
  float coarse=(heightAt(p+off)+heightAt(p-off))*.5;
  h=mix(h,coarse,w);
 }
 wp=vec3(p.x,max(h,0.),p.y);
 floorY=h;
 glint=1.;
 if(night>.0001&&wp.y>.0){
  float march=stepSize*1.27;
  for(int i=0;i<11;i++){
   float rise=heightAt(p+moonVector.xz*march);
   glint=min(glint,smoothstep(-.13,.145,(h+.018+march*moonVector.y-rise)/march));
   march=march*1.59+.018;
  }
 }
 gl_Position=projectWorld(wp);
}
