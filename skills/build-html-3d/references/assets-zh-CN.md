# 可移植资产

[EN](assets.md) · **zh-CN**

在解压后的技能目录中使用 Node.js 20 或更高版本，无需安装 npm 依赖。请先审查 JS 源码，试运行也会执行它。

```sh
node scripts/html3d.mjs init fan.js --example fan
node scripts/html3d.mjs check fan.js
node scripts/html3d.mjs asset fan.js portable --preset textured --dry-run
node scripts/html3d.mjs asset fan.js portable --preset textured
node scripts/html3d.mjs asset fan.js edit --preset editable
node scripts/html3d.mjs asset fan.js spin --preset animated --duration 2 --fps 30 --json
```

每次选择新目录。单文件交付时发送 `scene.glb`。如需编辑，请完整移动目录，确保 `scene.gltf` 仍能找到 `scene.bin` 和 `textures/`。请保留清单和损失报告。

## 功能表

| 预设 | 文件 | 材质与动画 |
| --- | --- | --- |
| geometry | GLB | 静态模型，保留材质参数，无贴图 |
| textured | GLB | 静态模型，内嵌 PNG |
| animated | GLB | 内嵌贴图，支持的刚体运动按时间采样 |
| editable | glTF | 图片与二进制文件独立保存，支持的动画按时间采样 |

验收前检查 `manifest.json` 中的输入指纹、输出哈希、节点映射、质量设置和损失记录。添加 `--strict` 后，如果有损失，导出会失败。台扇包含交互控件，因此严格模式应拒绝导出。独立预览页展示材质样本。光照和色调映射会影响外观，匹配材质时还要检查通道数值。

- 根节点统一将 Z 轴向上转换为 Y 轴向上，单位转换为米。按源标识对照[台扇尺寸图](exports-zh-CN.md)，核实底座顶面到枢轴的距离为 137.4 毫米，前圈外径为 230.58 毫米。播放动画时检查转子是否绕轴旋转。
- 基色和自发光使用 sRGB。线性 ORM 贴图的红、绿、蓝通道依次存储环境遮蔽、粗糙度和金属度。切线空间法线的绿色正方向对应 +Y。盒式投影允许重叠，不宜直接用于光照贴图。
- 扇叶渐变近似原有的径向颜色变化。自定义着色器、水面动态效果、查看器阴影和点击响应依赖原始页面。请保留 HTML 以游玩 Relay。
- 编写刚体动画时使用绝对时间回调并声明 `seekable: true`。工具也识别原版 starter 和 orrery。采样频率应保证相邻采样间旋转小于半圈。播放器决定是否重复播放。材质切换、顶点变形、可见性变化和任意模拟需另行处理。

场景材质可为资产导出添加 `opacity`（0 到 1）、`alphaMode`（OPAQUE、BLEND 或 MASK）和 `alphaCutoff`（默认 0.5）。原查看器忽略这些附加字段。MASK 在阈值处保留原始不透明度。时长需大于零且不超过 120 秒。选择每秒 2 至 240 帧，最多 3600 步。关键帧精简的容差仅适用于采样时刻，采样不足可能使旋转看起来反向。

## 编程接口

可选导出模块随技能一起提供。请保留源码及其许可声明。

1. 使用 `scripts/export/asset.mjs` 中的 `snapshotAsset(scene,{materialOf})` 和 `scripts/export/material.mjs` 的材质转换函数。此时可提供相机和选择集。为每个图元设置面角 UV，或调用 `scripts/export/uv.mjs` 中的 `projectUV(mesh,{mode:'box'})`。还可使用平面、圆柱、球面或沿路径展开的投影。用 `inspectUV` 检查重叠。
2. 调用 `exporters/atlas/index.mjs` 中的 `packAtlas(asset,{set:1,resolution:'standard'})` 生成副本和报告。每个三角形独立展开。检查空置率和小于一个像素的图块。烘焙扩边不能超过预留边距。
3. `exporters/bake/index.mjs` 中的 `bakeMaterial` 通过 UV 回调采样不含光照的属性。请明确指定冻结时间。向 `exporters/textures/index.mjs` 中的 `packageTextures(materials,sources)` 提供原始 RGBA 或非交错的 RGB8、RGBA8 PNG 字节，并为每个绑定标识指定色彩空间。将返回的规范化材质写回资产。写入器处理接缝、切线方向和采样器绑定。
4. 将贴图包和 `scripts/export/clips.mjs` 中的 `sampleClip(source,options)` 生成的动画片段数组传给 `scripts/export/gltf/index.mjs` 中的 `writeAsset(asset,{format:'gltf',textures,clips})`。按 `files` 中的相对路径写入新目录。分享前请检查附加信息与源标识，并在目标读取器中验证。

静态导出仍可使用原来的 `glb` 命令。1.1 版设计无需修改。回退时恢复上一个验证过的技能及原始源码。请另存 JS 和交互式 HTML，导出的三角面无法还原设计程序。
