[← 皮蛋设计专家](./README.md)　 [English](./GUIDE.en.md)

# 从一句需求或一份旧稿开始

想先感受成品，可以[直接打开案例](https://pidan0.github.io/pidan-design-expert/)。如果你希望设计自己的项目，请[下载 1.2.0 基础版](https://github.com/Pidan0/pidan-design-expert/releases/download/v1.2.0/pidan-design-expert-basic-1.2.0.zip)。

## 第一次使用

1. 解压，找到 `pidan-design-expert-basic` 文件夹。它的第一层应当能看到 `SKILL.md`、`assets`、`references` 和 `scripts`。保留整个文件夹。
2. 将它放进你所用 AI 助手的技能目录，刷新列表或重启。具体位置取决于助手。已有同名旧版时，先备份本地修改，避免两个版本同时生效。
3. 选择「皮蛋设计专家 · 基础版」，或者在支持名称调用的助手中输入 `$pidan-design-expert-basic`。如果同一环境有完整版，请只选一个入口。

试着给它这份需求。

> 我有一款手机上的照片整理工具。别人最关心能不能放心删除相似照片。先想想哪一步值得放在官网让他亲手试，不要上传照片，也先别写代码。

选定方向后可以继续。

> 用模拟照片做一个能操作的首屏。让我比较两张相似的照片，选出想保留的一张，并且能撤销刚才的选择。交付能在本地打开的网页。先告诉我哪些地方是模拟的。

能否生成文件、运行脚本、打开浏览器，取决于你使用的助手及其权限。请使用自己有权公开的素材，给助手的需求里不需要带账号、密钥或真实客户资料。

## 从现有设计开始

**只评审**　“这是我的手机端报名页。请模拟第一次参加工作坊的人，指出最可能让他中途退出的两处，解释原因，告诉我怎么验证。先别改页面。”

**只改一处**　“保留现有配色和字号。报名失败时，别让用户重新填表。改出失败、重试和成功三种状态，用手机宽度检查。”

**做一组发布物料**　“周六开第一次手冲课，零基础，器具全包。给我一张招募海报、一篇三屏图文和一份 15 秒短片分镜。先用现有照片，不确定的时间地点留空。”

**整理演示文稿**　“把我贴的访谈记录整理成 5 页提案。向团队说明哪些人担心误删、已有证据是什么、下一步该验证什么。不要补造数据。”

[看看不同形式的样例](https://pidan0.github.io/pidan-design-expert/#brief) 或 [查看基础版的交付指引](./skills/pidan-design-expert-basic/references/formats.md)。需要可编辑文件、绘图或视频渲染时，要看 AI 助手已接入哪些工具。做分镜提案本身不会生成影片。

## 怎么复现演示

你可以直接请助手「用自带的舞台亮场生成一个离线网页，保存到新的文件，告诉我怎么换光」。也可以用下面的方式单独验证。

将技能包解压到一个空目录。在 `pidan-design-expert-basic` 文件夹中，用 Python 3 逐条执行下列命令。输出放在它的上一级目录，双击对应的网页即可体验。已存在的同名文件会受到保护。生成小样只用 Python 标准库。

```sh
python3 scripts/motion.py concert ../concert.html
python3 scripts/motion.py chase ../chase.html
python3 scripts/motion.py showroom ../showroom.html
python3 scripts/motion.py develop ../develop.html
python3 scripts/motion.py ui ../ui.html
```

- **舞台**　`concert.html` 会从开场演出拉回工作台，试着切换灯光。
- **追拍**　`chase.html` 里，先跟车，再从上方观察过弯。
- **转台**　`showroom.html` 把车放进摄影棚，水平拖动观察反光。
- **显影**　`develop.html` 可以比较三帧程序绘制的风景，演示站的 CHROMA 使用单独制作的人物样片。
- **界面**　`ui.html` 联动订单图表和读数。在线预览对小窗排版作了适配。

[在浏览器中逐一试用](https://pidan0.github.io/pidan-design-expert/#tools)　·　[看完整案例的操作实录](https://pidan0.github.io/pidan-design-expert/#film-all)

## 常见问题

**需要先安装技能才能看吗？**  
四个互动网站、五个小样和视频都可以直接打开。实时舞台、赛车和山地需要浏览器支持 WebGL 2。如果设备不能运行三维，请先看实录。视频为无声网页录制。

**为什么输入需求后，得到的效果和案例有区别？**  
技能提供设计指导和可复用的程序。LUMEN 的节目编排、APEX 的赛圈数据、CHROMA 的人物镜头和 VEYRA 的飞行路线都是按案例设计的。新产品需要确认业务规则，准备素材，必要时制作模型，再测试每个操作。

**安装包里有四个网站和视频吗？**  
基础版只包含技能本身。网页、视频和小样保存在案例站。示例使用模拟数据，演示结果不用于真实场馆、赛车或生产决策。

**怎么下载后没有出现在技能列表？**  
请检查助手是否支持本地 Skill，确认技能目录内只有一层 `pidan-design-expert-basic`，且 `SKILL.md` 直接位于里面。刷新后再试。展示名可能由助手翻译，可以用原目录名查找。

## 版本记录

**1.2.0**　增加开场和重播、滚动分镜、工作台组装、双车赛道、摄影棚转台与座位视线演示。五个小样均可单独生成。

**1.1.0**　包含山地与等高线、舞台、数据对照和像素调色。

[返回案例](https://pidan0.github.io/pidan-design-expert/)　·　[获取基础版](https://github.com/Pidan0/pidan-design-expert/releases/download/v1.2.0/pidan-design-expert-basic-1.2.0.zip)
