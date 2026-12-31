#version 300 es
precision highp float;
uniform sampler2D frame;
uniform vec2 stepUV;
in vec2 uv;
out vec4 color;
void main(){
 vec3 c=texture(frame,uv).rgb*4.;
 c+=texture(frame,uv+stepUV).rgb+texture(frame,uv-stepUV).rgb;
 c+=texture(frame,uv+vec2(stepUV.x,-stepUV.y)).rgb+texture(frame,uv+vec2(-stepUV.x,stepUV.y)).rgb;
 color=vec4(c*.125,1.);
}
