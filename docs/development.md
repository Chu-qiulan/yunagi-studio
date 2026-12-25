# 开发与测试 · Development

Node.js 22+ and desktop Chrome. Run from the repository root.

    npm ci
    npm run build
    npm test
    node tools/example.mjs
    python tools/package.py

构建后的 index.html 是实际的离线应用，不依赖 CDN 或服务端。测试通过 Chrome 的离线模式打开文件，验证造型、绘画、加点、撤销、存档恢复、语言切换、外部文件导入，并用 Khronos glTF Validator 检查导出。可选的旧工程测试如下。

    node tests/offline.mjs ../my-avatars
    node tests/formats.mjs path/to/your.glb

The build embeds JS, CSS and license notices in index.html. The tests run offline in Chrome and validate exported files with Khronos glTF Validator. The example script uses the UI to generate Maple and both screenshots. The Python packaging step uses only the standard library.

- src/character.js · 原创素体、分区及骨骼 / procedural body and skeleton
- src/atlas.js · 每个原始三角面保留固定坐标，细分点插值 / stable UV cells and surface brush
- src/view.js · 视口、动画、骨骼和导出 / viewport, motion, export
- src/import.js · 外部模型转换、基础颜色采样 / static import and color baking
- src/app.js · 双语界面、工程和历史记录 / bilingual controls, persistence and undo

Keep the original face order and canonical vertex IDs stable across parameter changes. A topology change to the default template needs a new project format and migration. Imported files have separate embedded mesh data. No third-party character packs, browser profiles or test downloads belong in the distribution.
