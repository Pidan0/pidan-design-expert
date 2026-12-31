# 让开场、滚动与操作说同一件事

先确定潜在顾客的一个决定。开场直接演示结果，例如看到挡住主唱的侧屏、两圈车的出弯差或调色前后的脸。滚动展示怎样得到这个结果。用户拖动或选择后保留其选择，直到用户主动切换。对于只要求评审、解释、方案或静态内容的任务，停在那一层。

## 从哪里开工

`$SKILL` 为当前技能绝对目录。在项目目录选一条命令，用 Python 3 标准库生成独立 HTML 或 JS。无需安装依赖或访问网络。示例页面提供验证起点，网站本身仍要结合委托设计。

| 听到的需求 | 验证入口 | 可复用的关键动作 |
| --- | --- | --- |
| 舞台炸场、灯光从屏幕里冲出来、收进预演台 | `python3 "$SKILL/scripts/motion.py" concert cue.html` | `concert` 用真实镜头拉开舞台，`dock` 按界面中的实际窗口位置归位，`lighting` 跟随滚动换光与机位 |
| 两辆赛车追拍切过弯、俯拍、双圈 | `python3 "$SKILL/scripts/motion.py" chase chase.html` | `chase` 生成前视、俯冲和跟车，`follow` 把进度映射为米，`circuit` 绘制双车 |
| 最后一屏像展车发布会，能转动检查细节 | `python3 "$SKILL/scripts/motion.py" showroom turn.html` | `showcase` 给赛车独立布光和镜面地板，`showroom` 从近景退到整车，接管横向拖动和键盘 |
| 胶片走片、黑白到彩色、多个镜头连续对照 | `python3 "$SKILL/scripts/motion.py" develop film.html` | `develop` 做连续走片、扫描、入框。`stripPose` 让三个平面按透视切换。可重复传入 1 至 3 个 `--image 本地文件`。缺图时用程序绘制示意场景 |
| 首屏太弱，只做产品 UI，不要三维 | `python3 "$SKILL/scripts/motion.py" ui work.html` | `assemble` 让标题、图表和操作条分批归位，`dock` 让示例图表落进操作区。按新业务设计关键控件 |
| 已经有页面，想把现有组件串起来 | `python3 "$SKILL/scripts/motion.py" library motion.js` | 将导出的普通脚本作为项目资产加载，已有站点按原技术栈接入。三维场景和像素处理按需单独引入 |

可设置 `--title` 和 `--ms 3600`。不会默认覆盖。更新自己生成的输出时可加 `--replace`。用于显影的每张图片限 PNG、JPEG 或 WebP，单张不超过 8 MiB，会作为数据写进演示文件，分享前需要核实使用权。不要打包私人资料。素材异常时改用获准素材或移除图片参数验证内置示例。

### 组合示例

有人说“先两辆车入弯，开头夸张点，往下滚能换角度，最后放到摄影棚里旋转”。分别参考 `chase` 和 `showroom`，在同一个页面里只装载一次赛车和动效代码。第一段给 `chase`，第二段由 `follow` 和路程控制换机位，结尾单独申请 `showcase` 转台并映射 `showroom`。在同一个 `book` 里注册两段，让它们共用滚动和减弱动态偏好。只给当前附近的画面绘制，避免后台持续计算。转台允许横向拖转，同时用 `touch-action: pan-y` 让访客能正常上滑。不要把两个各自带完整入场的示例网页直接拼接。

指定“下个项目想换成手表”时，先完成本次委托。下一件可复用进度、转动和镜头控制。手表几何、材质、尺寸、灯光和镜头构图需另行适配。技能没有通用模型导入器。

## 在自己的页面上接入

加载 `motion.js` 后可用 `PidanMotion`。`assets/motion/demonstrator.html` 是离线生成器模板，按占位字段注入依赖，交付时打开生成后的页面。选择项目中已有的元素，用直观的业务名替换以下示例。滚动的锚点保持稳定，只移动其子元素。实际控件层置于正常文档中，覆盖画面只用于演示，设置 `aria-hidden="true"` 和 `pointer-events:none`。

```js
const M = PidanMotion
const chapter = document.querySelector('#feature')
const pin = chapter.querySelector('.pin')
const buttons = [...pin.querySelectorAll('button')]
const rig = [...pin.querySelectorAll('[data-panel]')]
const header = document.querySelector('header')
const book = M.book({top: () => header?.offsetHeight || 0})
const path = M.track(chapter,{
  book, pin, frames:buttons,
  select(i) {
    buttons.forEach((el,j) => el.setAttribute('aria-pressed', String(j===i)))
  },
  draw(t,selected,meta) {
    // 绑定同一份进度到产品画面与读数。滚动只预览，不提交用户数据。
    pin.style.setProperty('--read',String(t))
    M.assemble(meta.quiet || meta.manual ? 1 : t,
      rig.map((el,i) => [el,i%2 ? 55 : -55,36,i%2 ? 7 : -7,1.18]))
  }
})
book.sample(false,true)
```

- `#feature` 为常规页面内的滚动区。`.pin` 用 `position:sticky` 和顶部导航实际高度，滚动区通常比固定内容高 90 至 160 个视口百分比。上级用 `overflow:clip`，避免祖先滚动容器改变固定区域。至少两个真实按钮，鼠标、触摸、键盘都能切换，无需截获滚轮。手动选择时停在所选项，继续滚动超过 10 像素才交回。切换页面时先 `path.dispose()` 再 `book.dispose()`。
- `book.add(node,{sticky:pin,leadIn:.58,quietAt:1,draw})` 在固定前提前 0.58 屏起镜，适合页面收尾。一般分组用 `book.enter(node, children, {style:'fan'})` 和 `book.add(node,{from:.96,to:.32,once:true,draw})`。样式可选 `rise`、`lens`、`fan`、`cut` 与 `side`。一次展示多于四个静态淡入时应重做叙事。
- `M.opening({root,button,render,duration:3400,action,autoplay:true})`。`render(t,active)` 处理 0 至 1 的连续进度，必须能直接从任意位置进到 1。`action(active)` 同步重播与跳过文案。接入 `M.chase(t,parts)`、`M.concert(t,parts)` 或 `M.develop(t,parts)` 的传参见生成页面 `prologue`。动效主体在前三分之二完成，收尾把注意力交给可操作的结果。标题不遮挡操作，不锁页面。组件卸载时对返回值执行 `dispose()`。
- `opening` 支持 `seek(0.4)`、`finish()`、`replay()`。`book.sample(true,true)` 可用于逐帧录制，回到交互前恢复 `book.sample(false,true)`。设置减弱动态时跳过自动播放、取消固定行程、直接显示可操作状态。保留用户主动点播。对短屏、触摸竖屏优先验证收尾读数、操作与主要物件同时可见。
- 图形部分使用 [三维场景手册](realtime.md)。涉及曲线或像素时读 [产品交互手册](product-lab.md)。模块是构建工具。案例的文案、图像、数据、品牌样式与影片录制单独交付。本包没有通用照片建模、自动上传或整站录制服务。

## 宣传前要查

1. 关网，分别看首帧、动作峰值、交接点与最后一帧。确认零黑屏、无拉伸、数字方向正确、入口能点击。非三维机器需要可读的替代图或明确降级提示。
2. 至少用一个竖屏、一个宽屏、一个短屏。前后滚动、点选章节、键盘退出与重播都要实际操作。手动操作时不得让自动镜头盖住结果。按结尾停点检查进度条走满。
3. 可以把内置模块与定制界面分开说明。对演示轨迹、灯光遮挡和预标记影像分别披露数据条件。视频来自本地画面采集时注明是否逐帧控制以及哪些操作由脚本驱动。
