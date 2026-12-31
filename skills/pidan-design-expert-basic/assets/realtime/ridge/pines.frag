in vec2 leaf;
in vec3 pineTint;
in vec3 pinePosition;
in float tintStrength;
out vec4 frag;
void main(){
 vec4 t=texture(uPine,leaf);
 if(t.a*min(1.,3.*tintStrength)<.24)discard;
 vec3 dir=pinePosition-eye;
 vec3 rgb=pineTint*(.38+1.32*t.r);
 rgb=atmosphere(rgb,normalize(dir),length(dir),pinePosition.y);
 frag=vec4(rgb+grain(gl_FragCoord.xy),1.);
}
