# 让外部渲染器与 GLB 写入器共用一份已检查的场景

[English](handoff.md) · [其他模型导出方式](assets-zh-CN.md)

在完整的技能目录中使用可选入口 `scripts/handoff.mjs`。它需要 Node 20 或更高版本，无需安装第三方依赖。求值会执行 JavaScript 和作者编写的检查，因此只可传入已审阅、可信的设计源码。无需解析生成的 HTML。

## 运行示例

**项目仓库**包含原创的桌面信号臂与小型外部渲染器。先审阅 `tests/interchange/handoff/paddle.js` 和同目录下的 `fixture.mjs`，再从项目根目录运行以下命令。请选择尚不存在的输出目录。

```sh
node tests/interchange/handoff/run.mjs proof/paddle
node tests/interchange/handoff/run.mjs --verify proof/paddle
```

离线打开 `proof/paddle/index.html`。可同时对比两个时刻，也可单独查看。固定正投影视图和斜向透视图的分辨率均为 960 × 640。支座绕 Z 轴旋转 14°。铰链在支座局部坐标 [−6, 0, 5.5] 厘米处，绕局部 Y 轴从 −16° 转到 −44°。带条纹的端部配件始终位于铰链局部坐标 [14, 0, 0]。

| 状态 | 应有的对象 |
| --- | --- |
| 默认，9 个绘制实例 | `stand`、`foot`、`reveal`、`deck`、`bearing-front`、`bearing-back`、`dial-face`、`axle`、`hinge`、`blade`、`pointer`。两个轴承共用网格。 |
| `layers: ['dial']`，16 个绘制实例 | 增加 `graduations` 及 `tick-0` 至 `tick-6`。单独隐藏的 `calibration` 仍然不参与导出。 |
| 完成后，17 个绘制实例 | 在 `hinge` 下添加有两个材质槽的 `tip`。每个姿态含 20 个源坐标系节点（含组）、11 个网格、644 个三角形、7 种材质、4 张贴图和 2 台相机。 |

目录中有一份可信源码的副本。`inputs.json` 含局部配件、渲染设置和以 base64 编码的 PNG。`evaluated-N.json` 记录添加配件前的求值结果。N 对应第 0 秒和第 1 秒。`scene-N.json` 是最终资产，`scene-N.glb` 是对应模型，`scene-N.receipt.json` 是交付凭据。四张 PNG 组成独立页面，`consumer.receipt.json` 记录该页面的摘要。`report.json` 给出实测值、容差和其他所有文件的 SHA-256。请在可信位置单独保存命令输出的报告摘要。

移动时请保留整个目录。`--verify` 仅读取收到的源码和 HTML 数据，核对已知输入，重新测量每个 GLB，使用本地示例程序重新渲染并逐个比对文件。要逐字节复现，请使用相同的工具包、运行时及 zlib。不同环境下浮点舍入和 PNG 编码可能有差异。

## 调用公开接口

把以下代码保存为项目根目录下的 `sample.mjs`，运行 `node sample.mjs`。使用独立技能包时，保留第一条导入语句，用自己的可信设计、配件、贴图和渲染器替换示例。

```js
import { evaluateScene, prepareHandoff, verifyHandoff, createConsumerReceipt,
  verifyConsumerReceipt } from './skills/build-html-3d/scripts/handoff.mjs';
import { source, details, textures, renderInputs, landmarks } from './tests/interchange/handoff/fixture.mjs';
import { render } from './tests/interchange/handoff/render.mjs';

const evaluation = evaluateScene(source, { time: 1, layers: ['dial'] });
const finished = prepareHandoff(evaluation, { details, textures, renderInputs });
const sample = { source, ...finished };
const report = verifyHandoff(sample, { landmarks: landmarks(1) });
const png = render(finished.asset, finished.textures, finished.renderInputs, 'oblique');
const html = '<!doctype html><title>Arm</title><img alt="Raised arm" src="data:image/png;base64,'
  + png.toString('base64') + '">';
const consumer = createConsumerReceipt(html, [sample]);
verifyConsumerReceipt(consumer, html, [sample]);
console.log(report.counts, finished.receipt.glb.sha256, consumer.html.sha256);
```

1. **每个状态和时刻只求值一次。** `evaluateScene(source, options)` 执行初始帧，之后最多进行一次绝对时间定位。默认值为 `time: 0` 秒、`layers: []`、`width: 960`、`height: 640`。非零时刻要求 `seekable: true`，且有帧回调或实时着色器。该接口不重放有状态模拟。作者检查在选定姿态下同步运行，只应读取场景。`checks.parts` 包括隐藏绘制实例。用 `asset.nodes.filter(n => n.mesh !== null)` 统计选中的实例。
2. **明确声明可选层。** 用 `s.set({ layers: { dial: ['graduations'] } })` 声明，并将该组设为 `visible: false`。每个根节点只能属于一个层，在选定时刻启用前必须隐藏。未知、重复或无可见结果的选择会报错。启用一个根节点时，其他隐藏的祖先和子节点仍遵循原有可见性规则。求值结果包含排序后的层名，`asset.selectionSets` 保存所选根节点索引。工具用摘要保留被裁剪的 ID，防止配件重名。此机制不提供保密保证。
3. **添加局部几何体。** 按顺序提供 `details`，每项为 `{id, parent, local, mesh, materials}`。使用新的字符串 ID、已有父节点 ID、行列式为正且无剪切的 4×4 局部矩阵和一份带索引的 asset v1 网格。每个连续编号的材质槽对应一个已有材质索引或可移植材质描述。后续配件可引用先前添加的节点与材质。`attachDetail(asset, detail)` 返回独立的预览副本。签发凭据时，必须将原始冻结求值结果和完整配件列表传给 `prepareHandoff`。JSON 副本或修改后的基础资产不能签发新凭据。
4. **渲染返回的数据。** 使用 `finished.asset`、`finished.textures` 和 `finished.renderInputs`。写入器已使用同一份资产，输出字节在 `finished.glb` 中。JSON 记录被冻结，输入二进制数组会复制，验证时再次核对。可选的 `renderInputs` 对象可包含光照、曝光、选定相机名，以及外部代码、环境和其他资源的摘要。如提供宽高，必须与相机标定一致。不要把应用逻辑或照明烘入固有色贴图。

## 几何与材质

沿用 asset v1 结构。位置和法线是按 XYZ 顺序排列的一维数组。每个图元有三角形索引、材质槽，以及 `corners` 下可选的逐角 UV0、UV1 与法线。包围盒使用精确的局部极值。实例节点指向共用的 `meshes` 表，并各自保留 `materials` 数组。跨姿态匹配请使用字符串 ID，数字索引只在当前快照中有效。

采用右手 Z 向上坐标系、列主序矩阵与列向量。`worldMatrices(asset)` 按节点索引返回源单位的世界矩阵，计算顺序为父世界矩阵 × 局部矩阵。`transformPoint(matrix, point)` 变换点。下标 12–14 是枢轴在目标坐标系中的位置。`asset.cameras` 记录世界位姿，相机局部 −Z 向前、+Y 向上。正投影使用半宽和半高，透视 `yfov` 以弧度计。仅在写入时换轴和缩放一次。World 根节点将 (x, y, z) 映射为 (x, z, −y) × `metresPerUnit`，投影距离也换算为米。不要提前转换顶点、子节点矩阵或相机。

求值时可用 `materialOf({id,tag,cast}, portable)` 回调同步返回 material v1 描述。默认保留既有颜色系数并报告近似处理。`portableMaterial` 规范化描述，`packageTextures(materials, sources)` 接受标明色彩空间的 RGBA8 或支持的 PNG，并按解释方式去重。用 `packORM` 将遮蔽、粗糙度、金属度依次打包到 R、G、B。基础色和自发光使用 sRGB，透明度为线性值。ORM 与切线空间法线使用线性数据，法线 +Y 对应绿色。绑定记录 UV 集、缩放和采样器。

带贴图的图元缺少 UV0 时，交付前采用现有的盒式投影。UV1 必须显式提供。在角点保留法线与 UV 接缝。若渲染器需要拆分顶点，请逐图元调用 `splitCorners({ ...mesh, primitives: [p] })`，再按法线贴图使用的 UV 集调用 `generateTangents(split, { set })`。副切线 B = tangent.w × cross(N,T)。镜像图表要在接缝处拆分。无效三角形、切线基或贴图绑定会导致检查失败。

## 验证与限制

- `verifySceneGLB({asset, textures, glb, width, height, landmarks})` 独立解析该写入器生成的带索引静态三角形子集。标志点格式为 `{id, point, world}`，单位与源场景一致。局部点默认为枢轴。提供独立推算的世界坐标可发现建模错误。读取器核对标识、层级、实例、材质槽、嵌入字节、UV、切线、变换、尺寸、相机及以左上角为原点的像素投影。`report.json` 列出逐分量最大误差与容差，其中投影为 0.001 像素，标志点为 0.000001 米，整体尺寸为 0.00002 米。
- `verifyHandoff({source, evaluation, details, asset, textures, renderInputs, glb, receipt}, {landmarks})` 接受已恢复二进制数组的独立 JSON 数据。它核对凭据，从基础资产重新组合声明的配件，再调用独立读取器。源码摘要对应实际传入的 UTF-8 字符串。请保持 BOM 和换行处理一致。`measured-scene` v1 凭据关联工具源文件摘要、源码、求值、层、时刻、视口、相机、单位、ID、槽位、配件、材质、贴图、渲染设置、最终资产及 GLB。计算 JSON 摘要时递归排序对象键，保留数组顺序，只接受有限数值，采用紧凑 UTF-8 JSON。文件摘要使用原始字节。
- `createConsumerReceipt(html, samples)` 重新检查所有输入，单独签发 `measured-html` v1 凭据，记录最终页面的精确字节摘要和有序场景凭据摘要。`verifyConsumerReceipt(receipt, html, samples)` 重复检查。修改后请重新渲染并更新相关记录。模板审计仅覆盖原始页面。摘要可与独立保存的可信记录比对，不能证明发布者身份，也不能证明任意 HTML 正确呈现了场景。
- 示例渲染器只支持刚性变换、不透明单面几何、无需裁剪的三角形、最近邻重复采样的 UV0 和打包 ORM。演示照明采用近似计算，省略实时动画、阴影、交互、标签、自定义着色器和渲染器专有效果。GLB 几何使用 float32，贴图每通道 8 位。请查看 `receipt.losses`，由接收端补充所需行为。两个 GLB 为静态采样姿态。若需要刚体动画片段，继续使用 `asset --preset animated`。

请将完整候选包放在独立目录，核对清单和修订后再决定是否更新固定版本。用已检查的资产取代重复建模，在渲染和导出前添加配件。保留现有渲染器与控件。回退时移除可选导入，恢复完整旧版工具与原始设计。
