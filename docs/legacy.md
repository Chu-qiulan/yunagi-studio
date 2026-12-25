# 旧工程怎么打开 · Legacy files

## 只想沿用配色和参数

在夕凪中打开原来的造型 JSON，点「使用通用参数」。软件会把能匹配的比例和配色应用到 Mikan，超出范围的值会调整到可用范围。旧角色的发型、顶点编号、服装和贴图布局与 Mikan 不同。

## 想保留原人物和手绘

有转换好的 **.yunagi** 文件时，直接打开它。要重新导入旧版手绘，请先打开对应编号和布线的工程，再导入 **yunagi-paint-1** 格式的 JSON。可以重新导出旧版手绘图层，旧版壁纸不会读取夕凪里的顶点修改。

如果手上只有原始造型参数，可用下面的可选工具在本机转换。工具需要 Node.js、Chrome 和用 npm ci 安装的开发依赖。准备原项目 1c61c73 版本的 **dist/paint-editor.html**，它与夕凪分开保存。转换器会检查原文件的 SHA-256，并在隔离的临时浏览器中读取模型，阻止外部请求。

    node tools/legacy.mjs "../smoke-with-me/dist/paint-editor.html" "../my-avatars"
    node tools/legacy.mjs "../smoke-with-me/dist/paint-editor.html" "../custom-avatars" "我的造型.json"

第一条转换原版六个槽位的常服和内置手绘。第二条仅转换指定的 five-v2-0 到 five-v2-5 或 yunagi-203-v1 造型。自定义造型需要另外打开匹配的手绘图层。输出到新的目录，以免覆盖旧文件。文件名取自角色编号。

转换保留原网格的可见表面和手绘坐标，基础颜色重新采样，结果为可改点和绘画的静态模型。原版光影、动作、参数面板和隐藏服装不随工程迁移。老图层仅记录角色编号，无法识别同一编号下的布线差异，使用前请确认原模型一致。

## English

Open an old look JSON to transfer matching sliders and colors to Mikan. Values are clamped. To retain the old visible mesh, use the optional local converter above with Chrome, Node.js, npm ci and your own original v2 paint editor from commit 1c61c73. The tool verifies that file before opening it in an isolated browser context. Use a fresh output directory outside the repository.

The first command converts the six default casual outfits with bundled layers. The second accepts a custom preset. Open the resulting .yunagi file, then import its matching paint JSON. A character ID alone cannot guarantee the same legacy UV layout. Conversion retains visible geometry and paint coordinates as a static mesh with resampled colors. Custom sliders, alternate outfits and animations stay in the original tool.
