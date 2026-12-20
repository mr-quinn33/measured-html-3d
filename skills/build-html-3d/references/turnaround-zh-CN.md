# 同一物体的多视图导出

[English](turnaround.md) · [技术图与数值图](exports-zh-CN.md)

> 把这盏灯笼导出成 Tripo 参考图，再加上俯视图和底视图供我检查。

使用 `views --preset turnaround`。由智能体确认物体范围与正面，交付离线审阅页和所在的完整文件夹。指定 Tripo H3.5 时，另附 `tripo-h35.json` 中的四个输入路径。导出过程不上传图片，也不启动生成任务。

## 试用内置风扇

需要 Node 20 或更高版本，以及支持 WebGL 2 的 Chromium 和[本地浏览器驱动](testing.md#browser-proof)。在安装目录外工作，将 `SKILL_DIR` 设为技能所在目录。每次指定新的输出目录。以下示例使用 POSIX Shell 语法。

```sh
node "$SKILL_DIR/scripts/html3d.mjs" doctor --full --json
node "$SKILL_DIR/scripts/html3d.mjs" views "$SKILL_DIR/assets/examples/fan.js" fan-set --preset turnaround --whole --target tripo-h35 --json
node "$SKILL_DIR/scripts/html3d.mjs" verify-export fan-set --json
```

离线打开 `fan-set/review.html`，保留同一目录下的所有文件。切换图层，打开原图检查侧面，并用白模检查底部。可根据电机的位置区分左右。

## 确认范围和姿态

- 使用前先检查源码。即使带有 `--dry-run`，导出器也会执行可信的工具包 JS 或模板匹配的 HTML 内嵌设计。可对设计单独运行 `check` 检验作者编写的断言。当前浏览器中的旋转视角、选择和交互状态不会被自动带入。
- 只有一个网格时无需选择。存在多个可见网格时，用 `--part ID` 指定组件，保留子部件和父级变换。范围不明确时会列出候选标识。常规选择由智能体完成，确有多个符合描述的道具时再询问。确认所有可见几何都属于该对象后才能用 `--whole`。重复使用 `--exclude ID` 可排除多个子树。保留自带底座和支脚，去掉环境、地板及辅助几何。界面、标签、尺寸和对照图片不会进入渲染图。
- 用 `--time 秒数` 固定姿态，默认 0。非零时间要求模型支持按绝对时间定位。动作应由秒数直接计算，确定可跳转后再声明 `seekable:true`。程序化建模应固定随机种子。依赖相机的自定义表面可能被拒绝。`--strict` 会拒绝冻结运动、移除交互等信息损失。
- 道具在场景中转过方向时，用 `--front local` 采用所选物体自身的 −Y 正面和 +Z 上方。如果正面朝世界 +X，可用 `--front right`。还可选择 `front`（默认）、`back`、`left` 或从 −Y 朝 +X 转动的角度，例如 `--front=-30`。通过偏置锁扣等不对称特征检查方向，不要镜像单张图片。
- `--dry-run` 只查看计划，不写入文件或启动浏览器。`--preview` 输出 512 像素预览。正式导出可省略这两项，或指定 `--size 4096x4096`。方图边长范围为 49 到 4096 像素，受显卡和内存限制。渲染失败时可降低分辨率重试。

## 阅读图像

默认固定一次姿态，输出六张 2048 × 2048 的正交视图。所有视图共用中心和比例。限制尺寸的每边留白取 24 像素与边长 6% 向上取整后的较大值，2048 时为 123 像素。抗锯齿边缘与按像素中心采样的蒙版可相差一个像素。窄侧面应保持原有宽高比。

| 视图 | 所选坐标系中相机相对中心的位置 | 屏幕上方 | H3.5 默认用途 |
| --- | --- | --- | --- |
| 正面 | −Y | +Z | front |
| 左侧 | −X | +Z | left |
| 背面 | +Y | +Z | back |
| 右侧 | +X | +Z | right |
| 俯视 | +Z | +Y | 仅检查 |
| 底视 | −Z | −Y | 仅检查 |

彩色渲染图（beauty）采用白色主光、中性半球补光、固定曝光和纯色背景，输出不透明 sRGB PNG。用 `--background gray`、`light` 或 `dark` 切换整组底色。加 `--transparent` 可另存带覆盖率透明通道的 PNG，加 `--authored` 可另存基于工具包原始灯光的对照图。透明背景不能还原透明材质。高反光、自发光、开放或极薄的部位需要结合白模检查。精确配合的部件应保留原几何。

默认图层为 `beauty,clay,mask`。使用 `--passes all` 可同时输出对齐的部件编号、材质编号、线性深度原始数据与预览，以及法线。[数值约定](exports-zh-CN.md)不变。编号缩略图按低字节着色，颜色可能重复。全尺寸编号 PNG 保留 RGB24 精确值，小编号可能接近黑色。彩色渲染图不提供 PBR 贴图。

上部细节很重要时，使用 `--critical-top ID` 标出凹槽内的装饰等具体部件。导出器会统计各输入方向中该部件可见的像素，完全不可见时发出警告。无法在单一网格中区分细节时用 `--critical-top unknown`。显示少量像素不能证明雕花清晰。请对照正俯视图和独立的斜上方透视图。可用 `--hero` 单独请求后者，或用 `--player 视角ID` 保持作者的透视相机和宽高比。透视图独立成像，不占用四向输入位置。

## 只准备所需输入

仅供检查时省略 `--target`。如果只需要四张彩色 PNG 和本地输入清单，请对审阅过的独立物体设计运行以下命令。

```sh
node "$SKILL_DIR/scripts/html3d.mjs" views model.js four --preset turnaround --whole --target tripo-h35 --views front,left,back,right --passes beauty --json
```

审阅页和清单仍会生成。H3.5 的顺序是 `front-beauty.png`、`left-beauty.png`、`back-beauty.png`、`right-beauty.png`。如需保留六视图但只指定正背两张输入，使用 `--input-views front,back`。至少要有正面和另一个已拍摄的水平方向。不要按字母排序，也不要用顶底图、数值图或透视图替代。Studio 的每张输入必须**小于 20 MiB**。若 `handoff.ready` 为假，保留审阅结果并降低分辨率重新导出。本地路径不能当作已上传的对象标识。下游要求见[多视图接口](https://developers.tripo3d.ai/en/docs/generation-multiview-to-model/standard)和 [Studio 指南](https://www.tripo3d.ai/help/mcp/how-to-use-tripo-studio-mcp)。

## 验证和修改

以第 2 版 `manifest.json` 为准。它记录规范化设计与快照标识、变换及逆变换、单位、边界、比例、相机、文件用途、灯光、可见性、警告、未保留内容、字节数及 SHA-256。目标清单只重复交接信息。运行 `verify-export 目录 --expect-snapshot 标识 --json`，用计划中的快照标识排除姿态或选择不一致的结果。验证器只读取数据，也接受第 1 版对齐视图包。完整性检查不能认证发布者。请勿打开来源不可信的 HTML。

改变源码或灯光后保留原件，另选新目录导出。检查实际图像，尤其是低对比度轮廓与细小部件。导出器不补造几何或缺失细节。如果单独的 Three.js 精修层无法被捕获，可在获准使用的基础设计上添加 `--missing-finish threejs`，注明只呈现基础效果，保留原应用查看实际精修。不要声称已通过服务端验证或保证重建质量。
