# 对齐视图与技术图

[English](exports.md) · [测试与交付](testing.md)

用同一份场景设计生成 A3 尺寸图、渲染图和数值图。所有相机都使用同一时刻的几何数据和相同的像素比例。交互页面中原有的相机保持不变。

## 导出同一物体的六面图

制作四向彩色图、图生三维参考图或包含顶底视角的 Tripo 参考图时，请读[物体多视图指南](turnaround-zh-CN.md)。确认可信的设计只包含该物体后，可运行以下命令。实际渲染需要本地浏览器驱动。仅检查时省略 `--target tripo-h35`。

```sh
node "$SKILL_DIR/scripts/html3d.mjs" views model.js new-set --preset turnaround --whole --target tripo-h35 --json
node "$SKILL_DIR/scripts/html3d.mjs" verify-export new-set --json
```

## 生成风扇图纸

在可写的项目目录中运行。将 `SKILL_DIR` 替换为包含 `SKILL.md` 的目录。使用 Node.js 20 或更高版本。`views` 和 `maps` 会执行 JavaScript，即使只预览导出计划也一样。请先审查场景代码，并单独运行 `check` 验证模型自带的断言。

```sh
node "$SKILL_DIR/scripts/html3d.mjs" doctor --json
node "$SKILL_DIR/scripts/html3d.mjs" init fan.js --example fan
node "$SKILL_DIR/scripts/html3d.mjs" check fan.js
node "$SKILL_DIR/scripts/html3d.mjs" doctor --full --json
node "$SKILL_DIR/scripts/html3d.mjs" views fan.js fan-package --passes all --pairs "$SKILL_DIR/assets/examples/fan-dimensions.json" --json
```

打开 `fan-package/sheet.svg` 或 `sheet.png`。正视图与俯视图的 X 轴对齐，正视图与右视图的 Z 轴对齐。风扇的总宽、总深和总高分别为 234.6、176.056 和 321.6 毫米。底座顶面到铰轴中心的垂直距离为 137.4 毫米，前箍外径为 230.58 毫米。两侧紧固件比前箍更宽。打印时选用 A3 横向纸张和 100% 比例，关闭自动缩放，并核对比例尺。SVG 的尺寸为 420 × 297 毫米，PNG 为 3360 × 2376 像素，每米 8000 像素。打印程序可能覆盖这些设置。

基础诊断会检查 Node、技能文件以及当前目录的访问权限。`--full` 还会检查驱动、浏览器和 WebGL 2 的资源上限。`--quiet` 只返回退出状态。报告中的稳定代码包括 `NODE`、`LAYOUT`、`WRITE`、`DRIVER`、`BROWSER` 和 `WEBGL2`。失败时报告会给出排查建议。退出状态 0 表示所选检查通过。访问检查无法预测剩余磁盘空间或其他目录的权限。

渲染图、白模图和图纸需要[配置浏览器](testing.md#browser-proof)。使用经审查的 Playwright Core 或 Playwright 以及 Chrome。找不到驱动或浏览器时，可用 `HTML3D_PLAYWRIGHT` 指向驱动模块，用 `CHROME_PATH` 指向浏览器程序。`--browser PATH` 可指定其他兼容的浏览器程序。渲染图和白模图需要 WebGL 2。单独导出数值图或 SVG 线稿只需 Node。生成的 HTML 可脱离驱动运行。

## 选择姿态、相机和输出内容

```sh
node "$SKILL_DIR/scripts/html3d.mjs" views fan.js proposed --dry-run --views front,right,top --size 960x720 --units cm
node "$SKILL_DIR/scripts/html3d.mjs" maps fan.js rotor-maps --part rotor --time 0.25 --views back,left,bottom --size 640x900 --json
node "$SKILL_DIR/scripts/html3d.mjs" views fan.js outlines --passes lines --hidden
```

- 两个命令都使用 `INPUT NEW_DIR`。目标目录必须尚未创建。选择可信、无链接的父目录，避免其他进程同时写入。文件名由图层类型和视图名决定。导出程序在同级临时目录中写入并校验文件，最后将目录改名。禁止覆盖已有输出。进程被强制终止时可能留下 `.html3d-export-` 开头的目录，清理前须核实归属。保留原件，重试时使用新目录。
- 输入可以是可编辑的 `.js`，也可以是由当前模板生成、来源可信的 `.html` 或 `.htm`。HTML 必须先通过 `audit`，随后执行嵌入的场景源码。导出从初始状态开始，不保留用户当前的观察角度、操作记录或对照图片。遇到旧版或自定义页面时保留原件，运行 `extract old.html recovered.js`，审阅提取的程序，另行恢复所需的模板逻辑。模板检查无法证明程序安全。
- `--dry-run` 执行场景并列出计划生成的文件，不启动浏览器，也不写入输出。`--json` 报告快照标识、视图、图层、文件名、浏览器需求和信息损失。导出失败时返回 1，并向标准错误流写入诊断。需要机器读取报告时，请勿在场景中打印日志。
- `--size WIDTHxHEIGHT` 指定各视图的像素尺寸，默认 `800x800`。两个值都须为 49 至 4096 的整数，画面至少留出 24 像素边距。高分辨率会占用更多内存。`--views` 使用逗号分隔视图名，不能重复。所有视图采用同一比例，增减视图可能改变该比例。
- `--part ID` 按源码中的准确标识选取可见子树，并保留父级变换。隐藏父对象会隐藏其后代。无法点选和完全被遮挡的对象仍可能出现在索引表中。`--time` 以秒计，默认 0。仅在动画可按绝对时间还原时设置 `s.set({seekable:true})`。初始化时 `onFrame(t,dt)` 接收一次 `(0,0)`，指定正数时刻后再接收一次 `(t,0)`。只有着色器随时间变化的场景可同时声明 `live:true` 和 `seekable:true`。依赖历史状态且无法直接还原的模拟只能使用初始姿态。示例风扇按初始转速运行，不重放按键。
- `views` 默认生成 `beauty,clay,lines,sheet`，`maps` 默认生成 `mask,part,material,depth,depth-preview,normals`。可用 `--passes all` 生成全部图层，也可用逗号列出子集。深度图附带预览。深度、深度预览和法线图都会附带有效像素蒙版。`--transparent` 让渲染图和白模图使用透明背景。`--hidden` 显示虚线遮挡边。SVG 线稿按 `data-part` 分组，包含开放边界、投影轮廓和夹角至少为 30° 的折边。可见性通过投影三角形裁剪计算。请检查微小曲线和接近重合的表面。
- `--units mm|cm|m` 只改变标注单位，默认毫米。`--pairs FILE` 需要输出图纸。文件为 UTF-8 JSON 数组，最多六项，例如 `{"label":"底座至铰轴","a":[0,5.55,2.23],"b":[0,5.55,15.97]}`。坐标使用**场景单位**，两个世界坐标点都必须位于所选模型的包围盒内。即使投影重叠，标注 A 至 F 仍表示真实三维距离。标签限单行 28 个字符，场景标题限单行 64 个字符。引线交叉时可分多张图纸标注。
- `--strict` 在运动、回放或交互无法保留时拒绝导出。静态文件只保存指定时刻的状态。需要完整交互时请保留原件。报告仍会列出精度限制和近似着色。

## 读取第 1 版清单

先读取 `manifest.json`，发现不支持的版本即停止。`snapshotId` 是冻结场景序列化后的 SHA-256 摘要，适用于同一版构建器。叠加不同批次的图层前还须比较 `views` 和 `settings`。`files` 中各项记录相对路径、类型、视图、字节数和 SHA-256，合成图纸的视图为 null。移动文件后核对摘要。即使投影完全相同，浏览器在不同渲染过程中也可能采用略有差异的颜色舍入结果，因此显示用 PNG 的摘要及其文件记录可能有变化。摘要本身无法证明文件来源。共享前请检查名称、尺寸、图片和元数据。

`metresPerUnit` 将场景长度换算为米，默认值为 1。可选的 `sourceUnit` 必须与比例一致，毫米对应 0.001，厘米对应 0.01，米对应 1。`pose` 记录时间和所选部件。`bounds.min/max` 包围可见顶点。`parts` 列出整数编号、源码名称、父级和材质引用、按列存储的世界变换矩阵及世界坐标中的枢轴。根对象的父级和空组的材质为 null。`materials` 列出共享材质。编号只在当前快照内有效，跨快照请按源码名称匹配。`losses` 和 `lossClasses` 逐项对应，记录省略、近似和精度限制。

世界坐标系的 Z 轴向上。按屏幕向右、向上和相机向前的顺序，各视图的轴向为正视（+X、+Z、+Y）、右视（+Y、+Z、−X）、俯视（+X、+Y、−Z）、左视（−Y、+Z、+X）、后视（−X、+Z、−Y）和仰视（+X、−Y、+Z）。像素索引从左上角开始。在像素 (i,j) 的中心用线性深度 d 还原世界坐标。

```js
const x = (i + 0.5 - view.width / 2) / view.ppu;
const y = (view.height / 2 - j - 0.5) / view.ppu;
const point = view.origin.map((o, k) =>
  o + x * view.right[k] + y * view.up[k] + d * view.forward[k]);
```

数值 PNG 应按原始 RGB 字节读取，禁用颜色转换和插值。各行从左到右排列，逐行向下。

| 图层 | 含义 |
| --- | --- |
| beauty、clay | WebGL 渲染图和白模图。抗锯齿可能使中心未命中模型的像素也带有颜色。 |
| mask | 白色 255 表示命中，黑色 0 表示无效背景。 |
| part、material | RGB24 整数编号为 `R + G*256 + B*65536`，0 为背景。小编号在看图软件里可能近似黑色。 |
| depth | `<view>-depth.f32` 每个像素占 4 字节，以小端序存储单精度浮点数，偏移量为 `4*(j*width+i)`。数值表示从相机原点沿前向轴测得的场景距离，位于近远裁剪面之间。0 无效。正规浮点数的存储相对舍入误差至多为 2⁻²⁴，另有几何和相机精度误差。 |
| depth-preview | 仅供预览，近处为白色，最远处灰度为 1，背景为黑色。 |
| normals | 使用材质效果前的世界空间网格法线。对顶点法线应用逆转置变换并插值，可见背面取反，再归一化。每个通道按 `byte/127.5 - 1` 解码，归一化后使用，忽略背景。 |

相机文件名示例为 `front-beauty.png` 和 `front-lines.svg`。同一视图的数值图与线稿共用像素坐标。合成图纸为打印统一缩放各视图。逐像素叠加时请使用单独导出的视图。
