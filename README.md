# 潮汐前线：海岸堡垒 · Tidal Front

一款可离线运行的中文 3D 海岛塔防游戏。使用 TypeScript、Three.js、Vite 和 Web Audio，模型、海面、环境声及战斗音效均在本地生成。没有背景音乐、联网服务、广告或付费强化。

[下载最新版本](https://github.com/ax2/tidal-front/releases/latest) · [完整原始提示词](PROMPT.md) · [MIT 许可](LICENSE)

## 开始游戏

- Windows 10/11 用户解压 TidalFront-Windows.zip 后双击 TidalFront.exe。程序使用系统 .NET Framework，释放内嵌页面到 %LOCALAPPDATA%\\TidalFront，再用 Edge 独立窗口打开。找不到 Edge 时使用默认浏览器。程序未签名。
- 也可直接用支持 WebGL 2 的现代浏览器打开 TidalFront.html。手机推荐使用静态服务器，局域网开发方式见下文。浏览器和文件位置不同会形成独立的本地存档。
- 点击“开始战役”，点击 ＋ 平台，选择塔预览射程，确认后点“开始进攻”。初始 300 补给，可在 11 号阵地建速射、16 号阵地建磁轨。点已建塔升阶、切换优先级或出售。出售默认返还累计投入的 70%。
- 白箭头为主线，蓝色为空中航线，橙色为侧翼。涨潮走北线，退潮横穿浅滩。点波次查看当前和下一波敌情。波间等待 11 秒自动开波，抢先开波最多额外获得 12 补给。可切换 1× 和 2×。
- 点击空袭或脉冲后点地图定位，确认释放。空袭要预判 0.85 秒。维修直接以基地为目标。拖动平移，滚轮或双指缩放，准星复位。竖屏沿纵轴推进。
- 第 5 波抓住寄居蟹开壳的 3 秒，10 波准备对空，20 波保留脉冲打断召援、干扰或冲锋。击破电盾带来易伤，冻结后用榴弹或磁轨碎裂。
- 每座塔基础升级三阶，四级选择互斥专精，五级强化。速射可选穿甲或弹幕，榴弹可选震击或燃烧，冰霜可选深冻或寒潮，电弧可选连锁或过载，磁轨可选狙击或贯穿，雷达可选攻速或弱点。支援同项取最高值。
- 在 4、8、12、16 波后选择强化。每两波可在结算时获得 1 研究点，困难另有加成。研究中心提供后勤、回收、加固、抢修和两个战术节点，配置在新局生效。首次通关解锁无尽。
- 仅保留一个战役快照。在准备阶段保存布阵，战斗中退出会回到本波开战前。通关或失败后结算并清空快照。清除网站数据会删除进度。

## 本地开发

Node.js 22.18+ 或 24 LTS，运行以下命令。

```sh
npm install
npm test
npm run dev -- --host 0.0.0.0
npm run build
```

手机通过同一局域网访问终端显示的 Network 地址。可将 dist 下的 index.html 和 assets 上传到静态托管。构建还会输出独立的 dist/TidalFront.html。在装有 .NET Framework 4 编译器的 Windows 环境运行 npm run windows，生成并校验便携包。

- src/config.ts 定义地图、波表、基础数值及研究。src/game.ts 处理固定步长模拟、升级、状态、首领与结算。
- src/island.ts、models.ts、view.ts 负责地形着色、网格批处理、单位复用、镜头与反馈。
- tests/check.mjs 为确定性逻辑回归。tests/balance.mjs 为零研究自动布阵实验。tests/ui.mjs 需要 playwright-core 和 Chromium，可用 CHROME 指定测试浏览器路径。
- 源码使用 MIT 许可。Three.js 许可见 THIRD_PARTY.txt。
