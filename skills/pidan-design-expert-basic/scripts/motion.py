#!/usr/bin/env python3
"""Export an offline motion library or an interactive exercise."""
import base64, json, re, importlib.util, os, tempfile
from html import escape
from pathlib import Path
from argparse import ArgumentParser
ROOT=Path(__file__).resolve().parent.parent
SOURCE=ROOT/'assets/motion'
DEMOS={'concert':'亮场与机位','chase':'双车追拍','showroom':'赛车转台','develop':'三镜显影','ui':'分析工作台'}
def motion_code():
    return '\n;\n'.join((SOURCE/f).read_text(encoding='utf-8') for f in ('director.js','launch.js','chapter.js'))
def scene_module(key):
    spec=importlib.util.spec_from_file_location('_pde_scene',ROOT/'scripts/scene.py')
    obj=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(obj)
    return obj.module(key)
def encode(f):
    if not f.is_file() or f.stat().st_size>8388608:raise ValueError('Use an image up to 8 MiB')
    b=f.read_bytes()
    kind=next((k for sig,k in ((b'\x89PNG\r\n\x1a\n','png'),(b'\xff\xd8\xff','jpeg')) if b.startswith(sig)),None)
    if b[:4]==b'RIFF' and b[8:12]==b'WEBP':kind='webp'
    if not kind:raise ValueError('Use PNG, JPEG or WebP')
    return 'data:image/'+kind+';base64,'+base64.b64encode(b).decode('ascii')
def example(key,title,images,msec):
    if key in ('chase','concert','showroom'):
        module=scene_module('stage' if key=='concert' else 'circuit')
    elif key=='develop':
        module=(ROOT/'assets/product/grade.js').read_text(encoding='utf-8')
    else:module=''
    config={'scene':key,'msec':msec,'pictures':[encode(f) for f in images]}
    fields=dict(TITLE=escape(title),CONFIG=json.dumps(config),MODE=key,SCRIPT=module+'\n;\n'+motion_code())
    return re.sub(r'@@([A-Z]+)@@',lambda m:fields[m[1]],(SOURCE/'demonstrator.html').read_text(encoding='utf-8'))
def main():
    p=ArgumentParser(description=__doc__)
    p.add_argument('effect',choices=['library',*DEMOS])
    p.add_argument('output',type=Path)
    p.add_argument('--title')
    p.add_argument('--ms',type=int,default=3460,help='Opening duration in milliseconds')
    p.add_argument('--image',type=Path,action='append',default=[],help='Use up to three local stills with develop')
    p.add_argument('--replace',action='store_true')
    a=p.parse_args()
    dst=a.output.expanduser()
    ext='.js' if a.effect=='library' else '.html'
    if dst.is_symlink() or dst.suffix.lower()!=ext or dst.is_dir() or ROOT in dst.resolve().parents:p.error('Use '+ext+' outside the skill')
    if dst.exists() and not a.replace:p.error('Existing output. Provide another destination or --replace')
    if len(a.image)>3 or (a.image and a.effect!='develop'):p.error('Use at most three --image options with develop')
    if not 800<=a.ms<=10000:p.error('Opening duration must be 800–10000 ms')
    if a.title is not None and (not a.title.strip() or len(a.title)>88):p.error('Use a short nonempty title')
    try:
        data=motion_code() if a.effect=='library' else example(a.effect,a.title or DEMOS[a.effect],a.image,a.ms)
    except (ValueError,OSError) as e:p.error(str(e))
    dst.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile('w',dir=dst.parent,encoding='utf-8',delete=False) as fp:
        tmp=Path(fp.name)
        fp.write(data)
    try:
        if a.replace:os.replace(tmp,dst)
        else:os.link(tmp,dst)
    finally:
        if tmp.exists():tmp.unlink()
    print(dst)
if __name__=='__main__':main()

