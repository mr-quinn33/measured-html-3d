# Measured HTML 3D

[English (EN)](README.md) · **简体中文 (zh-CN)**

[安全指南与漏洞私下报告](SECURITY.md) · 场景文件会执行 JavaScript。请在构建或预览前审阅代码。

**构建三维模型，验证几何结构，用一个离线 HTML 文件分享成果。** Measured HTML 3D 为开发者和 AI 智能体提供 Codex 技能和命令行工具。你可以用 JavaScript 编写可编辑的场景，把设计要求写成测试，和模型放在一起。

[安装技能](#安装技能) · [构建场景](#构建场景) · [风扇图纸](#导出风扇尺寸图) · [根据参考图拟合相机](#根据参考图拟合相机) · [示例](#示例) · [MIT 许可证](LICENSE)

[![海岛剖面模型，岛上有条纹灯塔和守塔人的小屋，海面波光起伏，码头旁系着一艘小船](docs/headland.jpg)](examples/headland.html)

[海岬灯塔](examples/headland.html) · [场景源码](skills/build-html-3d/assets/examples/headland.js)

## 用一句话描述场景

> 做一盏蓝色灯罩、黄铜铰链的折叠台灯。让我从侧面看它折平。给我一个离线 HTML 文件。

安装技能后，智能体只需能读写本地文件并运行 Node.js 20 或更高版本，就能从空文件夹开始。交付内容包括一个 HTML 文件链接、操作说明、主要假设和验证结果。用支持 WebGL 2 的浏览器直接打开，无需安装工具或启动服务器。[首次运行指南](skills/build-html-3d/references/first-run.md)介绍可选的浏览器验证。仅检查打包结果无法确认画面和交互是否正常。

| 需求 | 从这里开始 |
| --- | --- |
| 制作新场景 | [入门和改色练习](docs/start/README.zh-CN.md) · [按难点选示例](skills/build-html-3d/references/recipes/index.md) |
| 修复遮挡或错位 | [检查不同视角和动作阶段](skills/build-html-3d/references/inspection.md)，再[定位问题](skills/build-html-3d/references/diagnosis.md)并[复测](skills/build-html-3d/references/repair.md)。 |
| 修改已有页面 | [恢复可信源码](skills/build-html-3d/references/reopen.md)，保持转轴和视角等约束，[另存新版本](skills/build-html-3d/references/revision.md)。打开原件即可撤销。 |
| 使用已有素材 | [确认使用权限](skills/build-html-3d/references/input-routing.md)。仅供对照的图片不随页面分发。已有项目沿用原有渲染器和加载器。 |

## 导出物体六面图

> 把这个箱子导出成 Tripo 参考图，另外给我俯视图和底视图检查细节。

一次固定姿态、统一比例，默认导出六个方向的彩色、白模和蒙版图。指定 H3.5 时，只有正、左、背、右四张彩色 PNG 进入输入清单。顶底图供检查。打开 `review.html` 可切换图层、查看原图和复制相对路径。生成视图需要本地浏览器驱动，不需要 Tripo 账号。不会上传或启动生成任务。

[![海图箱的六个正交视图及四张输入图的路径](docs/turnaround.jpg)](skills/build-html-3d/references/turnaround-zh-CN.md)

在项目根目录复现示例。首次运行可加 `--preview` 输出 512 像素方图。正式导出默认 2048 像素，每次使用新目录。参阅[导出指南](skills/build-html-3d/references/turnaround-zh-CN.md)和[复测步骤（英文）](tests/skill/turnaround/README.md)。

```sh
node tests/skill/turnaround/fixtures/generate.mjs objects
node skills/build-html-3d/scripts/html3d.mjs views objects/chest.js chart --preset turnaround --part chest --front local --target tripo-h35 --json
node skills/build-html-3d/scripts/html3d.mjs verify-export chart --json
```

## 项目方向

把[台扇](examples/fan.html)的扇叶加长后，转动时会不会碰到防护网？[台扇源码](skills/build-html-3d/assets/examples/fan.js)中的测试会检查扇叶旋转一整圈时是否留有足够的间隙、相邻扇叶的夹角是否为 72°，以及所有扇叶是否都装在同一个转子上。另一项测试会检查在桌面视角下能否点到全部四个按键。使用 Node.js 20 或更高版本，在仓库根目录运行以下命令即可验证。

```sh
node skills/build-html-3d/scripts/html3d.mjs check skills/build-html-3d/assets/examples/fan.js
```

**模型和相应的测试是项目的核心。** 渲染、拾取、可见性检测和静态 GLB 导出都使用同一组三角面。技术图纸和数值图使用同一姿态，清单记录模型的尺寸、旋转中心和部件标识。我们会用独立程序重新读取文件，检查是否存在偏差。让导出的资产保留这些测量信息仍是项目的重点。

**让模型独立于渲染器。** 我们希望团队能继续使用熟悉的 Three.js、Blender 或游戏引擎。对于这些工具已经擅长的工作，我们会优先通过标准格式和可选的适配器与它们对接。开发通用渲染器或编辑器不在本项目的范围内。

内置查看器专门用于离线审阅模型。HTML 文件包含所需的全部 JavaScript 和 GLSL 代码，读者只需用支持 WebGL 2 的浏览器打开，无需服务器或 CDN。构建工具只使用 Node.js 内置模块，浏览器自动化工具可按需安装。

## 安装技能

[可选的 FBX 和虚幻引擎工具](docs/adapters/README.zh-CN.md)独立于离线技能运行。

试用本地候选版时，请使用对应的项目版本，或将已校验的独立技能压缩包解压到空目录。下方下载和安装链接指向公开分支，内容可能与候选版不同。

[下载仓库压缩包](https://github.com/mr-quinn33/measured-html-3d/archive/refs/heads/main.zip)并解压，或用 Git 克隆仓库。请完整复制 **[skills/build-html-3d](skills/build-html-3d)** 文件夹，保留其中的 `SKILL.md`、`agents`、`assets`、`scripts`、`exporters`、`references` 和 `LICENSE`。

也可以把下面这段话发给 Codex 的技能安装器。

> 请从 https://github.com/mr-quinn33/measured-html-3d/tree/main/skills/build-html-3d 安装 build-html-3d 技能。

在 Codex 中安装时，请**只选一个位置**。[Codex 技能发现机制](https://learn.chatgpt.com/docs/build-skills)介绍了用户级和仓库级技能的生效范围。

| 使用范围 | 安装位置 |
| --- | --- |
| 当前用户的所有项目 | `~/.agents/skills/build-html-3d/` |
| 单个仓库 | 仓库根目录下的 `.agents/skills/build-html-3d/` |
| 将个人技能存放在 Codex 主目录的客户端 | 该客户端的 `CODEX_HOME/skills/build-html-3d/` |

如果技能列表还没刷新，请新开一个会话。可以试试下面的提示词。

> 用 $build-html-3d 制作一盏可折叠的台灯，保存为一个离线 HTML 文件。把旋转轴放在实际的铰链位置。加上侧视图和折叠控件，再写一个测试，确保折叠过程中灯罩不会碰到底座。

> 用 $build-html-3d 按我的参考图建模并匹配视角。保持开口宽度不变，标明哪些深度尺寸是推算出来的，再从背面检查支撑结构。最终的 HTML 文件里不要包含参考图。

如果你使用自定义渲染器，也可以把[技能说明](skills/build-html-3d/SKILL.md)当作设计和验收清单。

## 构建场景

在仓库根目录运行以下命令。PowerShell 和兼容 POSIX 的 Shell 均可使用。第一条命令会复制一份可编辑的示例。请先修改其中的尺寸或材质，再运行后续命令。构建时会执行场景测试。只需排查故障时，可单独运行 `check`，无需生成输出文件。

```sh
node skills/build-html-3d/scripts/html3d.mjs init my-scene.js
node skills/build-html-3d/scripts/html3d.mjs build my-scene.js my-scene.html
node skills/build-html-3d/scripts/html3d.mjs audit my-scene.html
```

直接打开 `my-scene.html`。拖动可环绕观察，按住 **Shift** 拖动可平移，使用滚轮可缩放。选中部件后，点击 **Isolate** 即可单独查看。按 **P** 打开部件列表和相机按钮，无需拖动也能操作。按 **Shift + 方向键** 平移，按 **0** 复位。按 **N** 切换白模模式，按 **H** 隐藏或显示控件，按 **?** 查看帮助。示例也支持触控。

重新构建时，可以换一个输出文件名，或在确认可以覆盖原文件后加上 `--force`。

场景文件只需写出 JavaScript 函数体，工具会将场景对象作为参数 `s` 传入。你可以用下面这段完整的代码替换刚才复制的示例。

```js
s.set({ title: 'Counterpoise', accent: '#efb963', clearFooter: true });
s.box('foot', [0, 0, .1], [3, 2, .2], '#35536a', { bevel: .04 });
s.rod('axle', [0, 0, .2], [0, 0, 1.35], .09, '#caa35d');

s.group('assembly', { at: [0, 0, 1.35], title: 'Balance arm' }, () => {
  s.beam('arm', [-1, 0, 0], [1, 0, 0], .12, .12, '#dfa557');
  for (const side of [-1, 1]) {
    s.sphere('weight-' + side, [side, 0, 0], .26, '#cd6544');
  }
});

s.onFrame(t => s.pose('assembly', { turn: [0, 0, 38 * t] }));
s.view('main', 'Overview', { yaw: 28, pitch: 25, padding: 1.32 });
s.view('side', 'Elevation', { yaw: 0, pitch: 0, span: 'auto', padding: 1.4 });
s.test('Axle bears on the foot', () => {
  const gap = s.bounds('axle').lo[2] - s.bounds('foot').hi[2];
  s.expect(Math.abs(gap) < 1e-6, 'Bearing gap');
});
```

有关网格、嵌套变换、事件处理、标签和自定义控件的用法，请参阅[场景编写指南](skills/build-html-3d/references/authoring.md)。

## 导出风扇尺寸图

生成图纸和渲染图前，请先[配置浏览器](skills/build-html-3d/references/testing.md#browser-proof)。如需指定路径，可将 `HTML3D_PLAYWRIGHT` 指向已审查的驱动模块，将 `CHROME_PATH` 指向 Chrome 程序。在项目根目录运行以下命令，输出目录必须尚未创建。

```sh
node skills/build-html-3d/scripts/html3d.mjs doctor --full --json
node skills/build-html-3d/scripts/html3d.mjs views skills/build-html-3d/assets/examples/fan.js fan-package --passes all --pairs skills/build-html-3d/assets/examples/fan-dimensions.json --json
```

打开 `fan-package/sheet.svg` 或 `sheet.png`。风扇总宽 234.6 毫米，前箍外径 230.58 毫米，差值来自两侧紧固件。打印时选用 A3 横向纸张和 100% 比例。输出共 30 个文件，包括两种格式的图纸、三个视图各九个文件和清单 `manifest.json`。三视图使用同一姿态和比例。

只需要数值图时，使用 Node 即可从当前模板生成的可信页面中提取转子在 0.25 秒时的状态。

```sh
node skills/build-html-3d/scripts/html3d.mjs maps examples/fan.html rotor-maps --part rotor --time 0.25 --views front,right,top --size 640x900 --units cm
```

两个命令都会执行场景代码，使用 `--dry-run` 时也一样。请先审阅源码。图纸单位只影响标注，数值深度仍使用场景单位。详见[视图轴向、测量点对和图层解码](skills/build-html-3d/references/exports-zh-CN.md)及[带版本号的清单示例](contracts/export-v1/README.md)。

## 交付可测量的台扇模型

使用 Node.js 20 或更高版本，每次导出都指定一个新目录。请先审查场景源码。即使使用 `--dry-run` 估算文件大小，工具也会执行程序。

```sh
node skills/build-html-3d/scripts/html3d.mjs asset skills/build-html-3d/assets/examples/fan.js fan-glb --preset textured
node skills/build-html-3d/scripts/html3d.mjs asset skills/build-html-3d/assets/examples/fan.js fan-edit --preset editable
```

交付带贴图的静态模型时，只需发送一个 GLB 文件。如需编辑，请一起移动 glTF、BIN 和 PNG 文件。选择 `--preset animated` 可导出带刚体动画的 GLB，选择 `geometry` 可导出无贴图的静态模型。请查看 `manifest.json` 中的部件标识、贴图通道和损失记录。台扇保留转子轴心，调速按键的交互功能留在 HTML 中。加上 `--strict` 可在出现损失时拒绝导出。详见[功能表和迁移说明](skills/build-html-3d/references/assets-zh-CN.md)。

## 与外部渲染器共享完成后的场景

外部渲染器和 GLB 写入器可以使用同一份已检查的 [asset v1 快照](contracts/asset-v1/README.md)。[桌面信号臂](tests/interchange/handoff/paddle.js)示例显式开启刻度层，在活动铰链下添加端部配件，并用两个相机对比两个时刻。先检查源码，再从项目根目录运行以下命令。输出目录必须是新目录。

```sh
node tests/interchange/handoff/run.mjs proof/paddle
node tests/interchange/handoff/run.mjs --verify proof/paddle
```

离线打开 `proof/paddle/index.html`。在 `report.json` 中查看实测误差，在 `consumer.receipt.json` 中核对最终页面的摘要。示例使用独立照明，展示两个静态姿态。接入现有渲染器前请阅读 [Node 可选接口与迁移指南](skills/build-html-3d/references/handoff-zh-CN.md)。

## 根据参考图拟合相机

图中柱子的两侧看起来向内倾斜，可能是柱身逐渐变细，也可能是透视效果。换个角度观察，有助于区分这两种情况。拟合相机时，先用一个已知尺寸确定比例，再记录各个特征点的世界坐标和图中对应的像素坐标。留出几个点不参与拟合，用它们检验结果。

```sh
node skills/build-html-3d/scripts/html3d.mjs fit skills/build-html-3d/assets/examples/landmarks.json
```

这份[示例数据](skills/build-html-3d/assets/examples/landmarks.json)来自 `starter` 场景，测量值经过四舍五入。拟合命令会以像素为单位报告误差。将得到的相机参数传给 `s.view` 即可使用。

如果参考图可以随作品一起分发，构建时可用 `build my-scene.js review.html --reference image.png` 将图片嵌入 HTML。打开文件后按 **C** 进入对比模式，拖动分隔线即可对照参考图和三维模型。若参考图需要保密，请省略 `--reference` 选项。模型始终保留完整的三维结构。

[相机与建模](skills/build-html-3d/references/reconstruction.md)介绍了正向投影与反投影、指定区域的可见性检测、拟合结果不唯一时的处理方法，以及支撑结构的检查。[渲染与运动](skills/build-html-3d/references/rendering.md)介绍了着色、动画，以及如何将这套流程集成到更大的应用中。

## 示例

每个 HTML 文件都能独立运行。GitHub 的源码视图只显示代码，请下载或解压后在本地打开。要修改场景，请编辑对应的 JavaScript 源文件，它比生成的 HTML 文件小得多。使用 `init model.js --example NAME` 可以复制任一示例，将 `NAME` 换成下方六个示例的英文标识即可。

| [太阳系仪](examples/orrery.html) · [源码](skills/build-html-3d/assets/examples/orrery.js) | [台扇](examples/fan.html) · [源码](skills/build-html-3d/assets/examples/fan.js) |
| --- | --- |
| [![黄铜太阳系仪和随行星转动的星环](docs/orrery.jpg)](examples/orrery.html) | [![一台蓝绿色台扇，装有五片琥珀色弧形扇叶](docs/fan.jpg)](examples/fan.html) |
| `orrery` 可调节公转速度，切换速度时三组传动机构的转角保持连续。 | `fan` 的机身按键和工具栏控制同一台电机。 |
| [**信号场**](examples/signal.html) · [源码](skills/build-html-3d/assets/examples/signal.js) | [**接通电路**](examples/relay.html) · [源码](skills/build-html-3d/assets/examples/relay.js) |
| [![用彩色立柱的高度和颜色表示模拟信号](docs/signal.jpg)](examples/signal.html) | [![带黄铜开关和发光接点的电路谜题](docs/relay.jpg)](examples/relay.html) |
| `signal` 用立柱的高度和颜色展示 247 个模拟采样值。可以切换数据集、选中单根立柱或查找峰值。 | `relay` 是一款电路解谜游戏。转动旋钮，让所有导线亮起来，再试试撤销和重置。 |

还可以试试 [`starter`](examples/starter.html) 中的单摆，或在 [`headland`](examples/headland.html) 中观察潮汐和日照变化。

## 恢复源码或导出模型

```sh
node skills/build-html-3d/scripts/html3d.mjs extract my-scene.html recovered.js
node skills/build-html-3d/scripts/html3d.mjs glb recovered.js model.glb
```

`extract` 可以提取 HTML 中嵌入的场景源码。请另行保存自定义页面模板和原始图片。原有的 `glb` 命令导出的 [glTF 2.0](https://github.com/KhronosGroup/glTF/blob/main/specification/2.0/Specification.adoc) 模型以米为单位，包含初始状态下可见的网格、层级结构和近似的基础材质。动画、程序化着色、模拟光照和交互功能只保留在 HTML 中。

## 验证更改

[入门指南](docs/start/README.zh-CN.md) · [开发环境](docs/development/README.md) · [获取帮助](SUPPORT.md) · [参与贡献](CONTRIBUTING.md) · [兼容性](docs/compatibility/README.md) · [变更记录](CHANGELOG.md)

- 在 Git 工作目录中运行 `npm run check`，检查代码格式、链接、示例一致性、依赖和素材来源，并执行测试。运行 `npm run check:negative` 验证异常情况。
- 运行 `npm run visual` 在 Chrome 中进行快速检查。使用 `npm run visual -- --full --hardware` 进行[完整视觉检查](tests/visual/README.md)。

- `npm run privacy` 检查暂存文件和 Git 历史中常见的敏感信息。详见[发布前检查清单](SECURITY.md#before-sharing-changes)。
- `npm test` 检查相机计算、网格有效性、示例构建、源码恢复、导出命令、尺寸和数值图。运行测试无需安装第三方包。将 `HTML3D_VALIDATOR` 设为本地 Khronos `gltf-validator` 模块的路径，还可以额外执行一次格式验证。
- `npm run examples -- --replace` 重新构建仓库中的 HTML 示例。修改查看器或示例源码后，请运行此命令并检查改动。
- `npm run browser` 通过 Playwright Core 在离线的 Chrome 中测试示例。测试会检查透视和正交视图中的重影，在不同屏幕尺寸下检查布局，并实际操作控件，包括完整解开电路谜题。加上 `-- --write-covers` 可更新 README 中的预览图。
- 要检查自己的文件，请运行 `node skills/build-html-3d/scripts/preview.mjs my-scene.html proof`。有关可选的浏览器配置、截图方法和计时结果的适用范围，请参阅[测试与交付](skills/build-html-3d/references/testing.md)。
- 在干净的 Git 工作目录中，使用 Node 和 Python 3.10 或更高版本运行 `npm run release`，在新的 `dist/` 目录中生成四个 ZIP 压缩包、清单和校验和。运行 `npm run release -- --verify` 重新构建并逐字节比对。详见[发布检查表](docs/release/README.md)。

场景源码是可执行的 JavaScript。请在构建、检查或导出前先审阅代码。模板审计只检查打包结果，无法判断程序是否安全。查看器适用于程序化生成的网格和刚性组件，不包含通用模型导入器、骨骼绑定系统或物理引擎。

## 许可证

[MIT 许可证](LICENSE) · 版权所有 (c) 2026 mr-quinn33。构建工具会在生成的 HTML 中保留工具包的版权和许可声明。请另行核对自行添加的素材所适用的许可条款。
