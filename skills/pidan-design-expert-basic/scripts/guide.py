#!/usr/bin/env python3
"""Suggest a design route. Does not open files, write output or start a build."""
from argparse import ArgumentParser
from json import dumps
from unicodedata import normalize
import re

OPTIONS = {
    "ridge": ("山地与运镜", "scripts/scene.py ridge", "确定起止位置和停留点。核对镜头穿模、复位、窄屏和图形降级。"),
    "stage": ("舞台与视线", "scripts/scene.py stage", "固定同一时刻换机位，移动侧屏并复查画面和遮挡数量。"),
    "circuit": ("双车过弯与三维机位", "scripts/scene.py circuit", "先选弯道与跟拍方向，再接两圈数据。说明路线和信号是否为示意。"),
    "showroom": ("赛车棚拍与转台", "scripts/motion.py showroom", "检查反光、指针旋转、键盘复位和小屏取景，内置模型为原创赛车。"),
    "opening": ("可跳过的强开场", "scripts/motion.py ui", "从主操作结果起镜，约三秒回到产品。支持重播、跳过、接管和减弱动态。"),
    "scroll": ("随滚动推进的分镜", "references/motion.md", "按关键帧绑定视角、读数或对照。回滚复原，可点选，不拦滚轮。"),
    "series": ("数据联动", "assets/product/series.js", "明确比较基准和单位，检查端点、同位置差值、暂停和导出。"),
    "grade": ("逐像素调色", "assets/product/grade.js", "明确素材和取样位置，检查参考帧、保护范围、区外像素与保存。"),
    "custom": ("自有模型或指定引擎", "references/realtime.md", "保留指定引擎和模型，核实尺寸、节点、相机与材质。模型接入需单独实现。"),
    "product": ("产品官网与界面动效", "references/product-lab.md", "先定产品主张和可操作的结果。关闭动画仍能读懂，用键盘或手机能完成主要任务。"),
    "original": ("保持原任务", "SKILL.md", "按原任务的载体与范围处理，不启动额外的交互制作。"),
}
def recommend(brief):
    text=normalize('NFKC',brief).strip().lower()
    if not text:raise ValueError('请输入真实需求')
    def hit(words):
        return any(w in text for w in words.split('|'))
    mode='按委托范围'
    if hit('先讨论|只讨论|只说方案|只要方案|先说说|先出方案|只出方案|先给方案|先不做|先别做|不制作|别动代码|不要生成|先规划|先聊|只规划|先定方案|先给方向|不要动手|只聊|先别生成|plan only|do not build|讨论方案|不开发|先别写'):
        mode='仅方案'
    elif hit('只审|评审|只评估|审查一下|只看问题|只看现状|review only'):
        mode='仅评审'
    elif hit('能做什么|怎么做的|怎么实现的|是什么|是否支持|是不是|如何使用|有没有内置') and not hit('帮我补|没有就补|补充好|直接实现|就做|请制作|就开工'):
        mode='仅说明'
    # Keep an explicitly future model request out of the current demo.
    parts=[]
    pending=[]
    future=re.search(r'(下个项目|下一个项目|下次想|下次能|以后想|后续项目|另一个项目|稍后想).{0,38}(模型|手表|glb|gltf|three\.?js)',text)
    if future and future.start()>6 and re.search(r'赛车|网页|页面|官网|ui|演示|展示|开场|开头|追拍|动效|舞台|调色',text[:future.start()]):
        text=text[:future.start()]
        pending=['custom']
    static=hit('静态海报|静态封面|只要海报|先定文案|只改文案|仅改文字|只改表单|纯文案|只要截图|只要一张图|只写脚本|只写分镜|宣传片脚本|只做静态|只做海报|只要文案|只做静态图|只要一张海报|仅润色文案|先定好文案')
    web=hit('网页|官网|页面|前端|交互|app|浏览器|门户|落地页|展示站|产品页|web|landing page|ui|软件')
    video=hit('视频|短片|分镜|电影预告|广告片|宣传片|运镜脚本') and not web and not hit('调色台|对比控件|调色工具|时序对照')
    avoid=bool(re.search(r'(不要|不用|无需|不需要|不做|别用|不加|去掉|取消)\s*(三维|3d)',text)) or hit('纯二维|只要二维')
    anim_off=hit('不要动画|纯静态|无任何动效|别加动画|不做动画|无动画|不要动效|免动画|禁用动效|不要任何动画|no motion|without motion')
    opening=hit('进场|入场动画|开场动画|夸张的开场|首屏动画|强开场|开场大秀|登场|走片|显影开场|追拍开场|灯光开场|亮场开场|开场太普通|开场太平|开场不够|开场太轻|入场效果|开头太弱|开头夸张|开头要|开头震撼|开头来个|入场要|开场更强|大幅亮相|镜头冲出来|镜头冲进|开头强|开场太弱|加强开场|大开场|开场要|过弯开场|镜头开场|舞台亮相|首屏动效|片头|开场运镜|重播开场|开场太弱|开场效果|强入场|电影式开场|镜头收进|开场转场|开场像|hero animation|hero reveal|entrance|opening animation|intro animation') or (web and hit('夸张的效果|发布会开场|让产品亮相|灯光开场|追拍开场|开场'))
    chapters=hit('滚动联动|滚动控制|下滑分镜|滚动进度|滚动运镜|滚动叙事|滚动下|滚动动效|滚动交互|反向滚动|滑动分镜|固定一屏|吸顶分镜|scroll driven|scroll-driven|scrollytelling|sticky story|滚动切换|滚轮驱动|随滚轮|随滚动|随着滚动|边滚边|滚动时|往下滚|滚轮带动|下滑时|滚动镜头|滚动动画|可以倒着滚|滚动推进|滚动改变')
    if not (static or video):
        if not avoid:
            engine=re.sub(r'(不用|不要|无需|不需要|别用)\s*(three\.?js|babylon\.?js)','',text)
            if re.search(r'three\.?js|babylon\.?js|自带模型|已有模型|自有模型|我有模型|我有一个模型|导入模型|glb|gltf|拆解|爆炸图|产品建模|手表模型|换成我的模型|我的产品模型|自己的模型|接入模型|旋转产品|工业产品3d|模型文件',engine):
                parts.append('custom')
            else:
                if hit('山谷|维拉山脊|veyra|山地航拍|山脉|穿谷|山脊|等高线|程序化地形|程序地形|生成地形|峡谷|河谷|实时地形|雪峰|terrain|ridge flight'):
                    parts.append('ridge')
                if hit('舞台|舞美|预演演出|演出预演|演唱会|lumen|灯阵|灯光编排|侧席|侧看台|观众视线|侧屏|灯光跟|stage lighting|sightline'):
                    parts.append('stage')
                vehicle=hit('赛车|过弯|跑车|赛道|双车|两辆车|两台车|红蓝两车|弯道|race car|racecar|motorsport|apex|圈速')
                if vehicle and (hit('双车|赛车追拍|过弯|入弯|两辆车|两台车|两车|追拍|前视|对照线|行车线|赛车模型|三维赛道|双圈追踪|转弯|赛道演示|立体赛道|赛车镜头|apex 官网|apex官网|chase cam|race track|弯道实景|赛车官网|赛车案例|赛车网页|3d赛车|三维赛车|3d 赛车') or opening or chapters):
                    parts.append('circuit')
                if vehicle and not hit('不要棚拍|不用棚拍|不要摄影棚|不要转台|不加转台|去掉转台|取消棚拍') and hit('车漆|展车|转台|汽车展厅|车手简报|摄影棚|影棚|棚里旋转|棚内旋转|棚拍|旋转赛车|终章|赛车收尾|赛车落版|产品特写|最后一屏|赛车展示台|showroom|turntable'):
                    parts.append('showroom')
        if hit('apex|两圈|圈速|遥测|弯道复盘|驾驶复盘|赛车复盘|赛车数据|刹车点|曲线联动|联动图表|图表联动|数据联动|双曲线|对比曲线|时间序列|时序对照|telemetry|lap comparison'):
            parts.append('series')
        if hit('chroma|调色|肤色保护|保护肤色|匹配肤色|镜头匹配|色彩匹配|跨镜头|原片对照|影像处理|色轮|color grading|colour grading|shot match'):
            if 'stage' not in parts or hit('电影调色|匹配肤色|对比原片|影像处理|chroma'):
                parts.append('grade')
        if opening and not anim_off and not hit('不要进场|不要开场|开头不要|不要片头|去掉开场|去掉片头|别做开场|取消进场|跳过进场|不做进场|不需要开场'):
            parts.append('opening')
        if chapters and not anim_off and not hit('不要滚动|别做滚动|不需要滚动|不要随滚动|禁止滚动|取消滚动|不做滚动|去掉滚动|不用滚动'):
            parts.append('scroll')
        if not parts and (web or hit('界面|一镜到底|三维|3d|纯代码建模|滚动运镜')):parts.append('product')
    if not parts:parts.append('original')
    demo=next((v for k,v in [('stage','concert'),('circuit','chase'),('showroom','showroom'),('grade','develop')] if k in parts),'ui')
    if 'custom' in parts:demo='ui'
    preset='scripts/motion.py '+demo
    return dict(mode=mode,routes=parts,later_routes=pending,motion_example=preset if any(k in parts for k in ['opening','scroll']) else None,guidance=[
        dict(id=k,title=OPTIONS[k][0],entry=preset if k=="opening" else OPTIONS[k][1],check=OPTIONS[k][2]) for k in parts
    ])
def main():
    p=ArgumentParser(description=__doc__)
    p.add_argument('brief',help='一句已脱敏的网页需求')
    p.add_argument('--json',action='store_true')
    a=p.parse_args()
    try:result=recommend(a.brief)
    except ValueError as e:p.error(str(e))
    if a.json:print(dumps(result,ensure_ascii=False,indent=2));return
    print('参考路线 · '+result['mode']+'。仅供选择，以用户要求为准。')
    if result['motion_example']:print('动效参考入口 · '+result['motion_example']+'，说明见 references/motion.md')
    for row in result['guidance']:
        print(row['title']+'  ·  '+row['entry'])
        print(row['check'])
    for key in result['later_routes']:
        name,path,check=OPTIONS[key]
        print('后续项目另看 · '+name+' · '+path)
        print(check)
if __name__=='__main__':main()

