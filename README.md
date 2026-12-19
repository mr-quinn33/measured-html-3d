# Measured HTML 3D

<a name="guide-en" id="user-content-guide-en"></a>

<a href="#user-content-guide-en"><kbd><strong>EN</strong></kbd></a> / <a href="#user-content-guide-zh-cn"><kbd><strong>zh-CN</strong></kbd></a> · **English**

[Security and private reporting](SECURITY.md) · Scene files execute JavaScript. Review them before building or previewing.

**Build a real 3D scene in one offline HTML file.** Set the lens, construct the model in world units and check it from another angle. The same triangles drive rendering, picking, visibility tests and export.

[Install the skill](#install-the-skill) · [Build a scene](#build-a-scene) · [Camera fitting](#match-a-reference) · [Examples](#examples) · [MIT license](LICENSE)

[![A cutaway island with a striped lighthouse, keeper's cottage, moving water and a moored boat](docs/headland.jpg)](examples/headland.html)

[The Headland](examples/headland.html) · [Editable design](skills/build-html-3d/assets/examples/headland.js)

The viewer runs directly in a WebGL 2 browser. It uses vanilla JavaScript and GLSL, with no Three.js, external runtime, CDN, server or build step for the reader. Authoring uses Node.js 20 or newer and its built-in modules. Browser automation is optional.

## Install the skill

[Download the repository](https://github.com/mr-quinn33/measured-html-3d/archive/refs/heads/main.zip) and extract it, or clone it with Git. Copy **[skills/build-html-3d](skills/build-html-3d)** as a complete folder. Keep `SKILL.md`, `agents`, `assets`, `scripts`, `references` and `LICENSE` together.

You can also give the Codex skill installer this prompt.

> Install the build-html-3d skill from https://github.com/mr-quinn33/measured-html-3d/tree/main/skills/build-html-3d

For Codex, choose **one** location. [Codex skill discovery](https://learn.chatgpt.com/docs/build-skills) describes the current user and repository scopes.

| Scope | Destination |
| --- | --- |
| Personal, across projects | `~/.agents/skills/build-html-3d/` |
| One repository | `.agents/skills/build-html-3d/` under its root |
| A client that uses a Codex home for personal skills | The `build-html-3d` folder inside that client's `CODEX_HOME/skills/` |

Open a fresh session if the skill picker has not refreshed. Try one of these prompts.

> Use $build-html-3d to make a folding desk lamp in one offline HTML file. Put the pivots at the actual hinges. Add a side view, a fold control and a test that the shade clears the base.

> Use $build-html-3d to match my reference drawing. Preserve the opening width, show which depths you inferred, and check the supports from the back. Keep the drawing out of the finished HTML.

The [skill instructions](skills/build-html-3d/SKILL.md) also work as a design and review checklist for a custom renderer.

## Build a scene

Run from this repository. The following commands work in PowerShell and POSIX shells. The first copies an editable example. Change its dimensions or materials before building.

```sh
node skills/build-html-3d/scripts/html3d.mjs init my-scene.js
node skills/build-html-3d/scripts/html3d.mjs check my-scene.js
node skills/build-html-3d/scripts/html3d.mjs build my-scene.js my-scene.html
node skills/build-html-3d/scripts/html3d.mjs audit my-scene.html
```

Open `my-scene.html` directly. Drag to orbit, Shift-drag to pan and scroll to zoom. Click a part to isolate it. Press **N** for clay, **H** to hide the controls and **?** for help. The examples also support touch. When rebuilding, use a new name or add `--force` to replace a known output.

A scene file is the body of a JavaScript function receiving `s`. For example, replace the copied source with this complete design.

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

See [the authoring reference](skills/build-html-3d/references/authoring.md) for meshes, nested transforms, event handling, labels and custom controls.

## Match a reference

When a pillar seems to lean, a second view can distinguish a tapered model from a perspective effect. Start with a known dimension and record world points and their corresponding image pixels. Keep a couple of landmarks out of the fit to test the result.

```sh
node skills/build-html-3d/scripts/html3d.mjs fit skills/build-html-3d/assets/examples/landmarks.json
```

This [sample](skills/build-html-3d/assets/examples/landmarks.json) uses rounded measurements from the starter and reports errors in pixels. Use the resulting camera in `s.view`. When the reference is suitable for distribution, `build my-scene.js review.html --reference image.png` embeds it for a movable comparison. Press **C** to compare. Leave the option off for a private reference. The model remains fully three-dimensional.

[Camera and construction](skills/build-html-3d/references/reconstruction.md) covers forward and inverse projection, visibility over a protected region, ambiguous fits and support tests. [Rendering and motion](skills/build-html-3d/references/rendering.md) explains shading, animation and adapting the workflow to a larger application.

## Examples

Each HTML file is independent. Download or extract it and open it locally. GitHub's source view shows the file contents. The matching design is the smaller file to edit. Use `init model.js --example NAME` to copy any of the six designs.

| [Orrery](examples/orrery.html) · [Source](skills/build-html-3d/assets/examples/orrery.js) | [Desk fan](examples/fan.html) · [Source](skills/build-html-3d/assets/examples/fan.js) |
| --- | --- |
| [![Brass orrery and moving planet rings](docs/orrery.jpg)](examples/orrery.html) | [![A turquoise fan with five curved amber blades](docs/fan.jpg)](examples/fan.html) |
| `orrery` changes orbital speed while preserving the angles of three drives. | `fan` connects the physical switches and toolbar to the same motor. |
| [**Signal Field**](examples/signal.html) · [Source](skills/build-html-3d/assets/examples/signal.js) | [**Relay**](examples/relay.html) · [Source](skills/build-html-3d/assets/examples/relay.js) |
| [![A field of colored columns encoding a synthetic signal](docs/signal.jpg)](examples/signal.html) | [![A puzzle with brass switches and glowing connectors](docs/relay.jpg)](examples/relay.html) |
| `signal` maps 247 synthetic samples to height and color. Switch datasets, select a column or find the peak. | `relay` is a playable circuit puzzle. Turn the dials to light every wire, then test undo and reset. |

Also try [`starter`](examples/starter.html) for a simple pendulum and [`headland`](examples/headland.html) for a coastal scene with changing tide and daylight.

## Recover or export

```sh
node skills/build-html-3d/scripts/html3d.mjs extract my-scene.html recovered.js
node skills/build-html-3d/scripts/html3d.mjs glb recovered.js model.glb
```

`extract` recovers the embedded design source. Keep any custom shell and original images separately. The [glTF 2.0](https://github.com/KhronosGroup/glTF/blob/main/specification/2.0/Specification.adoc) export contains the initial visible meshes, hierarchy and approximate base materials in metres. Motion, procedural shading, simulated light and interactions stay in HTML.

## Verify changes

- `npm run privacy` checks the staged files and Git history for common private data patterns. See [the pre-publication checklist](SECURITY.md#before-sharing-changes).
- `npm test` checks camera math, mesh validity, example builds, source recovery and exported geometry. It uses no installed packages. Set `HTML3D_VALIDATOR` to a local Khronos `gltf-validator` module for an additional validator pass.
- `npm run examples -- --replace` rebuilds the checked-in HTML examples. Run it after modifying the viewer or example sources and review the changes.
- `npm run browser` exercises the examples in offline Chrome with Playwright Core. It checks for ghost outlines in perspective and orthographic views, tries different screen sizes and tests the controls, including a complete puzzle solution. Add `-- --write-covers` to refresh the README pictures.
- For your own file, use `node skills/build-html-3d/scripts/preview.mjs my-scene.html proof`. Follow [Testing and delivery](skills/build-html-3d/references/testing.md) for the optional browser setup, captures and timing limits.
- `npm run release` uses Python 3.10+ and the standard library to create a skill ZIP, repository ZIP and checksums in a fresh `dist/` directory. It reads the members back before reporting success.

Scene source is executable JavaScript. Review it before building, checking or exporting. The template audit checks packaging and cannot establish whether a program is safe. The viewer targets procedural meshes and rigid assemblies. It has no general model importer, skeletal rig or physics engine.

## License

[MIT](LICENSE) · Copyright (c) 2026 mr-quinn33. The builder includes the toolkit notice in generated HTML. Check the terms for any assets you add separately.

---

<a name="guide-zh-cn" id="user-content-guide-zh-cn"></a>

<a href="#user-content-guide-en"><kbd><strong>EN</strong></kbd></a> / <a href="#user-content-guide-zh-cn"><kbd><strong>zh-CN</strong></kbd></a> · **简体中文**

[安全指南与漏洞私下报告](SECURITY.md) · 场景文件会执行 JavaScript。请在构建或预览前审阅代码。

**用一个离线 HTML 文件构建真正的三维场景。** 先设定相机参数，按统一的世界单位建模，再换个角度检查。渲染、拾取、可见性检测和导出都使用同一组三角面。

[安装技能](#安装技能) · [构建场景](#构建场景) · [根据参考图拟合相机](#根据参考图拟合相机) · [示例](#示例) · [MIT 许可证](LICENSE)

[![海岛剖面模型，岛上有条纹灯塔和守塔人的小屋，海面波光起伏，码头旁系着一艘小船](docs/headland.jpg)](examples/headland.html)

[海岬灯塔](examples/headland.html) · [场景源码](skills/build-html-3d/assets/examples/headland.js)

用支持 WebGL 2 的浏览器直接打开 HTML 文件即可查看场景，无需先构建。查看器使用原生 JavaScript 和 GLSL，不依赖 Three.js、外部运行时、CDN 或服务器。制作场景只需 Node.js 20 或更高版本及其内置模块，浏览器自动化工具可按需安装。

## 安装技能

[下载仓库压缩包](https://github.com/mr-quinn33/measured-html-3d/archive/refs/heads/main.zip)并解压，或用 Git 克隆仓库。请完整复制 **[skills/build-html-3d](skills/build-html-3d)** 文件夹，保留其中的 `SKILL.md`、`agents`、`assets`、`scripts`、`references` 和 `LICENSE`。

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

在仓库根目录运行以下命令。PowerShell 和兼容 POSIX 的 Shell 均可使用。第一条命令会复制一份可编辑的示例。可以先修改其中的尺寸或材质，再运行后续命令。

```sh
node skills/build-html-3d/scripts/html3d.mjs init my-scene.js
node skills/build-html-3d/scripts/html3d.mjs check my-scene.js
node skills/build-html-3d/scripts/html3d.mjs build my-scene.js my-scene.html
node skills/build-html-3d/scripts/html3d.mjs audit my-scene.html
```

直接打开 `my-scene.html`。拖动可环绕观察，按住 **Shift** 拖动可平移，使用滚轮可缩放。选中部件后，点击 **Isolate** 即可单独查看。按 **N** 切换白模模式，按 **H** 隐藏或显示控件，按 **?** 查看帮助。示例也支持触控。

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

`extract` 可以提取 HTML 中嵌入的场景源码。请另行保存自定义页面模板和原始图片。导出的 [glTF 2.0](https://github.com/KhronosGroup/glTF/blob/main/specification/2.0/Specification.adoc) 模型以米为单位，包含初始状态下可见的网格、层级结构和近似的基础材质。动画、程序化着色、模拟光照和交互功能只保留在 HTML 中。

## 验证更改

- `npm run privacy` 检查暂存文件和 Git 历史中常见的敏感信息。详见[发布前检查清单](SECURITY.md#before-sharing-changes)。
- `npm test` 检查相机计算、网格有效性、示例构建、源码恢复和导出的几何数据。运行测试无需安装第三方包。将 `HTML3D_VALIDATOR` 设为本地 Khronos `gltf-validator` 模块的路径，还可以额外执行一次格式验证。
- `npm run examples -- --replace` 重新构建仓库中的 HTML 示例。修改查看器或示例源码后，请运行此命令并检查改动。
- `npm run browser` 通过 Playwright Core 在离线的 Chrome 中测试示例。测试会检查透视和正交视图中的重影，在不同屏幕尺寸下检查布局，并实际操作控件，包括完整解开电路谜题。加上 `-- --write-covers` 可更新 README 中的预览图。
- 要检查自己的文件，请运行 `node skills/build-html-3d/scripts/preview.mjs my-scene.html proof`。有关可选的浏览器配置、截图方法和计时结果的适用范围，请参阅[测试与交付](skills/build-html-3d/references/testing.md)。
- `npm run release` 使用 Python 3.10 或更高版本及其标准库，在新的 `dist/` 目录中生成技能压缩包、仓库压缩包和校验和。打包脚本会逐项读回压缩包内容，核对无误后才报告成功。

场景源码是可执行的 JavaScript。请在构建、检查或导出前先审阅代码。模板审计只检查打包结果，无法判断程序是否安全。查看器适用于程序化生成的网格和刚性组件，不包含通用模型导入器、骨骼绑定系统或物理引擎。

## 许可证

[MIT 许可证](LICENSE) · 版权所有 (c) 2026 mr-quinn33。构建工具会在生成的 HTML 中保留工具包的版权和许可声明。请另行核对自行添加的素材所适用的许可条款。
