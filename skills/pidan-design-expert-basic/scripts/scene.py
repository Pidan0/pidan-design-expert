#!/usr/bin/env python3
"""Build a single offline WebGL 2 scene or a reusable classic script. Standard library only."""
import argparse
from html import escape
import json
import os
from pathlib import Path
import re
import tempfile

ROOT = Path(__file__).resolve().parent.parent / 'assets' / 'realtime'
SHADERS = {
    'circuit':{'v':'scene.vert','f':'scene.frag','sv':'sky.vert','sf':'sky.frag','lens':'lens.frag','beautyV':'beauty.vert','beautyF':'beauty.frag','floor':'contact.frag'},
    'ridge': {'common':'common.glsl', 'sky':'sky.frag', 'terrain':'terrain.vert',
              'stone':'terrain.frag', 'bake':'bake.frag', 'basis':'basis.frag',
              'pine':'pines.vert','conifer':'pines.frag'},
    'stage': {'geometry':'scene.vert','surface':'scene.frag','screen':'screen.vert',
              'finish':'finish.frag','blur':'blur.frag'}
}
FILES = {'circuit':['mesh.js','world.js','render.js','mount.js'], 'ridge':['camera.js','pines.js','render.js','mount.js'], 'stage':['geometry.js','render.js','mount.js']}
def read(path):
    return (ROOT/path).read_text(encoding='utf-8')
def module(key):
    sources={k:read(key+'/'+v) for k,v in SHADERS[key].items()}
    js='(() => {\nconst SHADERS='+json.dumps(sources,ensure_ascii=False)+';\n'
    js+=';\n'.join(read(key+'/'+f) for f in FILES[key])
    return read('runtime.js').replace('/*__REGISTER__*/',js+'\n})();')
def web(key,title,seed,lite,lang,start=0,end=1):
    config=dict(start=start,end=end,key=key,seed=seed,quality='lite' if lite else 'auto',lang=lang)
    fields={'TITLE':escape(title),'LANG':lang,'CONFIG':json.dumps(config),'SCRIPT':module(key)}
    return re.sub(r'@@([A-Z]+)@@',lambda m: fields[m[1]],read('viewer.html'))
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('scene',choices=list(SHADERS))
    p.add_argument('output',type=Path,help='New .html or .js file')
    p.add_argument('--title',help='Viewer heading')
    p.add_argument('--seed',type=int,default=11382)
    p.add_argument('--start',type=float,default=0)
    p.add_argument('--end',type=float,default=1)
    p.add_argument('--lite',action='store_true',help='Use a smaller scene buffer in the viewer')
    p.add_argument('--lang',choices=['zh-CN','en'],default='zh-CN')
    p.add_argument('--replace',action='store_true',help='Replace an existing generated file')
    a=p.parse_args()
    if not 0<=a.start<a.end<=1:p.error('Require 0 <= start < end <= 1')
    dst=a.output.expanduser()
    ext=dst.suffix.lower()
    if ext not in ('.html','.js') or dst.is_symlink() or dst.is_dir():
        p.error('Use an ordinary .html or .js output file')
    if ROOT.parent.parent in dst.resolve().parents:
        p.error('Choose a project destination outside the skill')
    if dst.exists() and not a.replace:p.error('File already exists. Choose a new output or use --replace')
    if not 0<=a.seed<=4294967295:p.error('Use a 32-bit unsigned seed')
    names={'circuit':['弯道复盘','Circuit replay'],'ridge':['山谷航线','Ridge flight'],'stage':['舞台预演','Stage rehearsal']}
    title=a.title or names[a.scene][a.lang=='en']
    data=module(a.scene) if ext=='.js' else web(a.scene,title,a.seed,a.lite,a.lang,a.start,a.end)
    dst.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile('w',dir=dst.parent,encoding='utf-8',delete=False) as f:
        temp=Path(f.name)
        f.write(data)
    try:
        if a.replace:os.replace(temp,dst)
        else:os.link(temp,dst)
    finally:
        if temp.exists():temp.unlink()
    print(dst)
if __name__=='__main__':main()
