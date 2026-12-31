#version 300 es
precision highp float;
out vec2 pos;
void main(){
 vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 gl_Position=vec4(p,.99995,1.);
 pos=p;
}
