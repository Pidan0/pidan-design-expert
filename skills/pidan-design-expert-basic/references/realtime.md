# 网页实时三维 · 使用与改造

收到需求，先用一句话说清“访客动什么，画面哪里变，借此能判断什么”。如果只讨论，给出镜头和交互安排即可。如果用户已经要求制作，可在新工作目录直接生成、接入和检查。只问影响结果且无法从项目判断的缺口。

## 读懂需求

|用户常说的话|首选处理|关键动作|
|---|---|---|
|“网页里做一镜到底，滚动穿过山谷”“不用模型，纯代码生成山脉”“等高线、日夜切换”“像 VEYRA 那样飞”|使用 ridge，高程和镜头分开|先验证地形可穿越，再改种子、河谷走向、观察点、光照或地图|
|“给演出做个可以预演的官网”“灯光跟着时间轴走”“从侧看台看效果”“做成 LUMEN 那样”|使用 stage，场景几何和灯光参数共用|让时间、灯组、视角、遮挡结论读同一份状态|
|“双车过弯”“赛车追拍”“车漆反射”“车手简报的最后一屏”|使用 circuit，跟拍和转台选择相应相机|同进度核对轨迹、反射、光线和视图切换，单独验证小屏|
|“产品能不能旋转、拆开看”“有自己的模型”“必须用 Three.js”|保留既有引擎或显式技术要求|复用下方镜头、交互和验收方法。三类场景均不含通用模型加载和零件拆解，按物件补几何、材质、节点与相机|
|“做个软件官网，动效像产品发布会”|先做业务叙事和可操作的产品界面|空间、观察方位或光线改变会影响判断时才嵌入实时三维。图表数据联动、逐像素调色、按钮反馈各用适合的二维实现|
|“做个静态海报”“写一份镜头脚本”“只说方案”“审查一下”“只改表单”|按原范围做|不启动生成脚本，不增加影片、三维页面或交互|

缺素材时，先区分允许原创的虚构演示和必须忠实的真实产品。后者要保留用户提供的模型、尺寸和校核依据。不要把虚构地形当作地图、舞台样例当作实际场馆的安全评估，或把本地几何运算叫做在线 AI。

## 从包里直接起步

以下命令里的 `$SKILL` 是当前技能根目录的绝对路径。在技能外的项目目录运行，用 Python 3 的标准库生成结果。每条命令完全独立，选择本次需要的一条即可。

```sh
python3 "$SKILL/scripts/scene.py" ridge valley.html --seed 660 --title '暮色峡谷'
python3 "$SKILL/scripts/scene.py" stage rehearsal.html --lang en
python3 "$SKILL/scripts/scene.py" stage stage.js
python3 "$SKILL/scripts/scene.py" ridge landscape.js
```

`.html` 产物内嵌全部资源，可直接双击。拖曳转头，滚轮、键盘进度条或播放控制航程。两个按钮分别切换月光与等高线，或切换侧席与冷光。舞台还支持后移侧屏验证视线。播放中拖动即暂停。地形默认俯冲至河谷再爬升回望。用 `--start 0 --end 0.57` 从山顶飞到近水面即停。区间范围为 0 到 1，可在生成后验证取景。`--lite` 使用较低渲染预算，`--seed` 范围为 0 至 4294967295，`--lang en` 使用英文界面。默认不覆盖现有文件。确认是自己的生成结果才传 `--replace`。选择 `.js` 只导出引擎，参数在调用时传递。

## 追拍、转台与实景复查

```sh
python3 "$SKILL/scripts/scene.py" circuit race.html
python3 "$SKILL/scripts/scene.py" circuit race.js
python3 "$SKILL/scripts/motion.py" showroom turntable.html
```

`race.js` 提供以下两种独立的三维渲染方式，使用不同的画布。赛车根据车身截面构建，车体、玻璃、轮胎、尾翼和道路均为程序几何。默认使用原创耐力赛车和虚构弯道。可为车辆自定义颜色，为场地传入简短文字。代码中颜色分量使用 0 至 1 的数字。

```js
const race = PidanScene.circuit(canvas, {pixels:1400000,label:'TEST'})
race.draw({bend:1,metres:-55,view:0,trace:1,brake:.65})
const studio = PidanScene.showcase(secondCanvas,{paint:[.6,.02,.01]})
studio.draw({angle:-.9,height:2.1,radius:7.7,fov:28,sweep:.45})
```

- `bend` 取 0、1、2。`metres` 为相对弯心的米数，负数代表入弯前。`gap` 表示第二辆车的额外米数，同位置比较时设为零。`trace` 控制轨迹，`view` 的 0 至 3 依次为跟车、俯拍、前视和近地视角。横向旋转用 `yaw`。自定镜头可传 `shot:[横移,后移,高度,前看距离,目标高度,视场角,倾角]`。用完传入 `shot:null` 交还预设机位。几何路径可调用 `PidanScene.circuitPoint(metres,lane,bend)`。做数据复盘要额外绑定 [数据对齐模块](product-lab.md)，始终标明模拟信号或实测来源。画面中两辆车的视觉先后不能代替时间差。
- 展车角度为弧度，镜头视场角为度。`sweep` 控制棚灯，`shift` 控制屏幕中心偏移。使用 [开场与分镜](motion.md) 的 `PidanMotion.showroom` 计算镜头，传入画布宽高比，叠加用户拖动量。透明画布可覆盖在大字号弯号和深色背景上。车不压住数据，横屏需单独检查。两类视图共用车身定义，旋转视图支持重新布光。其他产品需换掉 `assets/realtime/circuit/mesh.js` 的几何并校对材质，当前没有一键导入任意三维资产的能力。
- 舞台预演额外提供 `const tier=PidanScene.seating()`。`tier.seats[tier.at(5,11)]` 取第六排第十二座，按 0 起算。`tier.test(fix)` 返回总数、受挡数量及每个座位的判断。绘制时用 `stage.draw({view:1,seatEye:seat.eye,fix})`，机位与遮挡使用同一坐标，先检查未后移的状态，再移动侧屏到同一百分比。可选 `haze` 默认 1，检查坐席时可调到 0.05，减弱光雾并为主唱补光，须明确标记辅助视图，提供原光雾对照。只调整光照，几何判断保持不变。示例检查的是虚拟侧屏与主唱指定点之间的视线。新场馆要导入实测几何和额外遮挡物。
- 交接时用 `stats()` 记录相机和画面状态。`dispose()` 释放不用的场景。多个页面模块按需创建，离屏时暂停。密集场景在窄屏降低像素预算，不要在每帧重建模型。

## 融入品牌官网

给画布的父容器确定尺寸。用正常网页排版处理标题、功能、交互入口、返回和键盘焦点。加载脚本后调用下面的一种。两种脚本可共存，每个画布只挂一个实例。离线单文件可以把生成的 JS 直接嵌到 script 标签，避免浏览器对本地模块的限制。

```html
<canvas id="view" style="width:100%;aspect-ratio:16/9;display:block" aria-label="现场预演"></canvas>
<p id="note" role="status"></p>
<script src="stage.js"></script>
<script>
const view = document.querySelector('#view')
const panel = PidanScene.stage(view, {
  pixels: 1600000,
  status(name) {
    document.querySelector('#note').textContent = name === 'ready' ? '' :
      name === 'lost' ? '正在恢复渲染' : '请使用支持 WebGL 2 的浏览器'
  }
})
panel.draw({time: 3, progress: 3/16, hue: 28, angle: 28, view: 1, fix: 0})
// 用户调整侧屏后，原机位重新计算并检查 panel.stats().clearance
panel.draw({fix: 1})
</script>
```

```js
// 换成 landscape.js 和独立画布。progress 控制位置，yaw/pitch 控制视线。
const trip = PidanScene.ridge(canvas, {seed: 660, quality: 'lite'})
trip.draw({progress: .43, night: .2, contour: 1, yaw: .12, pitch: -.06, time: 9})
```

- `draw(patch)` 合并变更。时间以秒表示，用同一个时间源同步播放头、图表、灯具和预览。推进航程或演出时传 `progress`（0 到 1）和 `time`，暂停时固定两者。每帧只画一次。让手动输入即时中断自动运镜。
- `ridge` 提供夜色 `night` 和测绘 `contour`（0 到 1）、弧度偏航 `yaw`、俯仰 `pitch` 与侧倾 `roll`。改变 `seed` 会重算地形细节和光照分布，主航线及基础山峰仍由代码定义。大改地貌后重新检查整条路径有没有穿山。
- `stage` 提供视点 `view`（0 正面、1 侧席、2 上方，可连续过渡），色相 `hue`（角度）、饱和度 `saturation`（0 到 1）、灯束角 `angle`（推荐 12 到 64）、亮度 `level`、三组光强 `led/floor/rig`（1 是基准）、侧屏位置 `fix`（0 到 1）、缩放 `zoom`。`PidanScene.blocked([x,y,z],fix)` 用座位到表演者的线段与侧屏求交。仅考虑样例中的一块同侧屏和单个目标点。自定义组件要同步修改几何和判断。
- `PidanScene.rail([[0,0,3,12],[1,4,6,10]],t)` 在关键帧之间平滑插值，首列严格递增。眼睛和观察点可各用一条路径。`PidanScene.camera(eye,target,垂直视角度数,宽高比,侧倾弧度)` 为向负 Z 看的右手镜头。`stage` 的 `pose(eye,target,fov,aspect,state)` 可以返回该结果。`ridge` 约定正 Z 前进，请通过 `pose(base,state,aspect)` 原样保留方向基或在其上改动。
- `.ready` 表示场景已建成，`.visible` 表示在观察范围，`.resize()` 主动刷新容器，`.dispose()` 卸载时释放缓冲与监听。默认观察容器和视口。动态面板从不可见到可见后先重新测量。若图形上下文丢失，保留进度和浏览入口，恢复后检查同一视点。下载截图应在 `draw` 返回成功的同一帧进行。离屏或不可用时禁止导出空图。
- 没有图形加速时展示明确说明及真实静态替代图（若有）。系统减少动态效果时跳过自动飞行，提供手动观测端点。退出页面停止渲染与计时。移动端优先缩减像素预算和树木数量，避免牺牲触控面积和正文。单个高精度地形会占用多张高程纹理，避免同时启动多份。

## 改造入口与验收

`assets/realtime/runtime.js` 管相机、刷新、可见性和资源寿命。`ridge/bake.frag` 定义地貌，`common.glsl` 与 `camera.js` 同步河道和航线，`basis.frag` 供坡面着色，`terrain.vert` 构成立体网格，`pines.js` 绘制树冠。`stage/geometry.js` 决定场馆、灯架和观众分布，`scene.vert` 驱动光束与侧屏，`scene.frag` 和 `finish.frag` 负责屏幕内容与后处理。需要大改时把资产和脚本复制到项目的独立工具目录，保留相对结构，避免污染技能原件。

至少实际比较两个时间位置和两个观察角度，核实远近遮挡、光照、复位与主操作引发的真实变化。用同一相机检查冷暖或日夜切换，侧席检查后移前后。验证窄屏、触控、键盘、减弱动态、无网、禁用 WebGL 及丢失后恢复。播放器、UI 和演示视频必须对应相同数据。注明实际浏览器、设备模拟、样例算法和未接入的真实能力。
