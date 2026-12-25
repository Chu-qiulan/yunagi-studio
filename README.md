# 夕凪 · Yunagi Studio

**[直接打开网页版 / Open Studio](https://chu-qiulan.github.io/yunagi-studio/)**　·　**[下载离线版 / Download the offline ZIP](https://github.com/Chu-qiulan/yunagi-studio/raw/refs/heads/main/downloads/Yunagi-Studio-0.1.zip)**　·　[English](#english)　·　[旧版工程 / Legacy files](docs/legacy.md)

给小猫换个发色，把耳尖涂成喜欢的颜色，再让她挥挥手。夕凪是一间轻量的低多边形人物工作室，在浏览器里就能捏人、改线框、画贴图。无需登录或安装软件。

**可以拿去做游戏、动画或商用吗？** 可以。自带的 Mikan、Maple 和示例图片采用 [CC0 1.0](NOTICE.md)，可修改、分享和商用，无需署名。编辑器代码采用 [MIT](LICENSE)。你添加的作品不会自动公开或变成 CC0，外部素材按原授权使用。

![Mikan 的五官调节界面](docs/studio.png)

## 第一次打开

**打开后看不到人物或按钮没反应？** [点这里进入兼容模式](https://chu-qiulan.github.io/yunagi-studio/?compat=1)。浏览器无法启用 WebGL 2 时，编辑器会自动改用兼容模式。预览可能慢一些，仍能编辑、保存和导出。

想马上试试？[点这里打开夕凪](https://chu-qiulan.github.io/yunagi-studio/)，不用下载，直接从第 3 步开始。想在没网的地方用，请按下面三步操作。

1. 点上面的 **下载离线版**。在「下载」文件夹里找到 **Yunagi-Studio-0.1.zip**，右键选择「全部解压」。
2. 打开解压后的文件夹，用电脑上的 Chrome 或 Edge 打开 **index.html**。如果文件扩展名被隐藏，它看起来就叫 **index**。
3. 试试右边的「五官」或「配色」。想换成红发的 Maple，点「打开 / 导入」，选 examples 文件夹里的 **Maple.yunagi**。点右上角 **EN / 中文** 可以切换语言。

| 想做什么 | 操作 |
| --- | --- |
| 看清耳尖 | 点「脸部」，滚轮缩放。按住右键转动，按住 Shift 拖动平移 |
| 只画一边 | 点「绘画」，取消「左右镜像」，在下拉框选猫耳，再按住左键画 |
| 调整轮廓 | 点「顶点」，拖动模型上的点，或输入毫米偏移。加点细分当前三角面，减点撤销这次细分 |
| 看角色动起来 | 在「动作」里选择「微风」或「招手」。内置角色导出的 GLB 含骨骼和这两段动画 |
| 下次接着改 | 点「保存工程」，收好下载的 **.yunagi**。它包含造型、顶点和手绘。右上角问号里可恢复浏览器最近的本地草稿 |
| 带到其他软件 | 点「导出 GLB」。绘画页可单独保存透明手绘图层或合成贴图 PNG |

按 **Ctrl + Z / Ctrl + Y** 撤销或重做。画笔、橡皮、取色分别用 **B、E、I**。关闭网页前请保存工程，浏览器清理数据或离线文件换位置后，草稿可能无法恢复。

### 导入自己的模型

把 **GLB、glTF、OBJ、FBX、PLY、STL** 拖进窗口。优先使用包含贴图的 GLB。glTF 的 .bin 和图片请一起选中。导入上限为 65,536 个三角面、128 MB。推荐使用未压缩的低多边形模型。

外部模型会按当前姿势合并成静态网格、居中并统一尺寸，可以改点和绘画。基础颜色和贴图会重新采样到 2048 × 2048 图集。原始骨骼、动画、物理材质和 OBJ 的 MTL 不保留。请留好原文件。重新打开导出的 GLB 也会走静态导入流程，要保留滑块和动作，请保存 **.yunagi**。

## English

**[Open Studio in your browser](https://chu-qiulan.github.io/yunagi-studio/)** and jump to step 2, or download the offline copy below.

Give Mikan a new haircut, paint a single ear tip and watch her wave. Shape, Mesh, Paint and Pose share the same low-poly character. Your models stay on your computer.

**Can I use these characters in a game or sell my work?** Yes. Mikan, Maple and the sample images are [CC0 1.0](NOTICE.md). You can adapt, share and sell them without credit. The editor code uses [MIT](LICENSE). Your additions stay yours. Imported assets keep their original terms.

![Maple, the included project, in the English interface](docs/maple.png)

**Blank preview or unresponsive buttons?** [Try compatibility mode](https://chu-qiulan.github.io/yunagi-studio/?compat=1). It starts automatically when WebGL 2 is unavailable. Preview may be slower. Editing, saving and exporting still work.

1. **[Download the ZIP](https://github.com/Chu-qiulan/yunagi-studio/raw/refs/heads/main/downloads/Yunagi-Studio-0.1.zip)** and choose **Extract All**. Open **index.html** in desktop Chrome or Edge. No account or installation needed.
2. Try **Shape → Palette** or choose **Open / Import → examples → Maple.yunagi**. Right-drag to orbit, scroll to zoom and Shift-drag to pan.
3. In **Mesh**, drag a point or enter offsets in millimeters. Split a triangle to add a center point. Unsplit removes that point. **Paint** directly on the model. Disable **Mirror X** to paint one ear. Use **B / E / I** for brush, eraser and eyedropper. **Ctrl + Z / Y** undoes or redoes.
4. **Save project** keeps sliders, edits and paint together. **?** lets you recover the latest local draft when browser storage is available. **Export GLB** includes the built-in character’s skeleton and Breeze and Hello clips. You can also export layer and texture PNGs.

**Other models** · Drop GLB, glTF with its local files, OBJ, FBX, PLY or STL. Use uncompressed low-poly meshes under 128 MB and up to 65,536 triangles. Imports become centered, resized static meshes. Base colors are baked into a 2048 × 2048 atlas. Source rigs, animations, PBR materials and OBJ material libraries are not retained. Keep the originals. Save a **.yunagi** file to keep your editable character.

[旧版转换 / Legacy converter](docs/legacy.md) · [开发与测试 / Development](docs/development.md) · [编辑器 / Editor · MIT](LICENSE) · [素材 / Assets · CC0](NOTICE.md) · [CC0 全文 / Legal text](licenses/CC0-1.0.txt)
