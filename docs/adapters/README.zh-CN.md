# 将实测风扇移入引擎

按需安装。独立的 build-html-3d 压缩包可直接生成原有的 1.2 资产，无需
Blender 或虚幻引擎。项目压缩包含源码和测试。先用独立可信的副本核对
SHA256SUMS，再将 measured-fbx 和 measured-unreal 分别解压到新目录。
请自行准备有授权的软件。只运行审查过的场景和编辑器脚本。全程可离线操作。

## 生成源文件

在独立技能目录中使用 Node 20 或更新版本执行以下命令。

~~~sh
node scripts/html3d.mjs init sample.js --example fan
node scripts/html3d.mjs asset sample.js fan --preset animated --json
~~~

保留整个 fan 文件夹。若需校准模型，在项目源码目录按
tests/engine/fixtures/calibration.md 配置测试工具，执行
`node tests/engine/fixtures/generate.mjs NEW_DIR`。

## 选择导入方式

1. **生成 FBX**。在 measured-fbx 目录执行下方命令，参数都使用本地绝对路径。
   依次指定可信的 Blender 5.2.6 程序、已有的专用缓存目录、fan/scene.glb 和
   新输出目录。标尺用 static。合并静态部件用 combined，但会丢失各部件的枢轴。
   可编辑的 glTF 需要配套的 BIN 和纹理。移动时一并保留 scene.fbx、report.json
   和 PNG。手动导入时设 Y 向上、−Z 向前、缩放为 1，只转换一次单位。保留独立
   网格，关闭自动碰撞，检查通道打包、透明度和法线贴图方向。
2. **直接导入 GLB**。新建一次性虚幻引擎 5.8.4 项目，启用 Python Editor Script、
   Editor Scripting Utilities、Interchange 和 Sequencer Scripting。打开空白关卡。
   手动检查时以缩放 1 将 scene.glb 导入空内容目录。验证装配流程时另开空白关卡，
   选择新的目标目录。在当前编辑器会话的 Python 搜索路径中加入 integrations/unreal
   下的 import、materials、assembly 和 reimport 目录，使用下方的组合示例。
3. **通过 FBX 导入虚幻引擎**。准备两个可选包，使用校准模型，按 measured-unreal
   中的 tests/engine/unreal/FBX-usage.md 操作。Blender 读取 FBX，输出局部坐标网格
   和采样变换。Interchange 导入规范化的 FBX，辅助脚本利用配套数据重建装配、
   材质和运动。实例会变成独立网格。直接导入场景动画的效果尚未验证。

~~~text
node exporters/fbx/provider/index.mjs BLENDER CACHE
node exporters/fbx/provider/index.mjs BLENDER CACHE INPUT OUTPUT rigid
~~~

## 一次导入带动画的 GLB

将 folder 设为风扇目录的绝对路径。审查脚本后只运行此组合示例，不要依次
运行各模块的独立示例。装配步骤会保存关卡。导入静态标尺时另选新目录，
并将 rig 赋值语句替换为 `save_map(scene)`。

~~~python
from measured_import import import_bundle, save_map
from measured_materials import apply_materials
from measured_assembly import assemble
from measured_reimport import track, preview, update

scene = import_bundle(folder, "/Game/Transfer/FanA", dry_run=False)
look = apply_materials(scene)
rig = assemble(scene)
state = track(scene)
~~~

将 state 保存为 JSON 并与备份一起保管。更新前查看 preview(state, scene["actors"],
new_folder) 的输出。恢复步骤见 reimport 目录中的指南。

## 检查和恢复

在 Windows x64 上检查 20 厘米标尺、铰链坐标 (2, −6, 3) 厘米、转子高度
20.6 厘米、静止的护罩和两秒动画。若尺寸相差 100 倍，请检查单位转换，
换空目录重新导入。缺少 Blender 或贴图时保留 GLB，重新生成完整的输出。
若 FBX 读取器遗漏 ORM，请关闭 sRGB，分别将红、绿、蓝通道接到环境光遮蔽、
粗糙度和金属度。

选择性更新 GLB 前先保存关卡和跟踪记录。预览差异，在新目录中只替换已核对的
可移动网格，保留组件材质覆盖。失败时重新打开原关卡和记录。原地修改的网格
需人工核对。层级或材质有变化以及 FBX 装配需要更新时，另建关卡并保留旧版。
卸载前备份所需成果，移除会话搜索路径，关闭测试项目，仅清理自行解压的工具目录。
保留已验证的旧技能以便回退。

初次转换测试见 contracts/adapters-v1/README.md。尚未测试 Linux、macOS、
其他引擎版本或任意第三方场景。自定义着色器、骨骼和查看器逻辑不在通用转换范围内。
