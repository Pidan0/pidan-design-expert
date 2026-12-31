#version 300 es
precision highp float;
uniform sampler2D frame,localHalo,midHalo,haze,noiseMap;
uniform vec2 stepUV;
uniform float time;
in vec2 uv;
out vec4 color;
vec3 film(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
float n(vec2 p){
 vec2 f=fract(p);return texture(noiseMap,(floor(p)+f*f*(3.-2.*f)+.5)/256.).x;
}
void main(){
 vec3 a=texture(frame,uv).rgb;
 vec3 b=texture(localHalo,uv).rgb;
 vec3 c=texture(midHalo,uv).rgb;
 vec3 d=texture(haze,uv).rgb;
 vec2 p=uv*vec2(10.5,6.)+vec2(time*.16,time*.08);
 float smoke=n(p)*.51+n(p*2.25-time*.2)*.30+n(p*4.6)*.15+n(p*9.8)*.04;
 // Thin the aerial light near the crowd in the foreground.
 vec3 source=a+b*.18+c*.17+d*(.11+.23*smoothstep(.12,.42,uv.y))*(.28+1.27*smoke);
 float vignette=1.-.68*dot(uv-.5,uv-.5);
 source=film(max(vec3(.0),.94*source*vignette-vec3(.002)));
 source=pow(source,vec3(.48))*.99+vec3(.009,.012,.021);
 float grain=texture(noiseMap,gl_FragCoord.xy/256.).y-.5;
 color=vec4(source+grain*.024,1.);
}
