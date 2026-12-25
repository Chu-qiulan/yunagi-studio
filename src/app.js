import { character, defaults, groups, validate } from './character.js';
import { sheet, image, nativeBase, dab, N, limit } from './atlas.js';
import { loadMesh } from './import.js';
import { viewport } from './view.js';

const $ = (id) => document.getElementById(id),
  panel = $('panel'),
  base = sheet(),
  ink = sheet(),
  surface = sheet();
surface.getContext('2d', { willReadFrequently: true });
const view = viewport($('stage'), surface),
  canvas = view.el,
  inkCtx = ink.getContext('2d', { willReadFrequently: true });
let en = !navigator.language.startsWith('zh'),
  tab = 0,
  section = 0,
  wire = false,
  mirror = true,
  brush = 14,
  color = '#fb708d',
  tool = 0,
  part = '',
  selected = null,
  face = null;
let drag = null,
  model,
  data,
  history = [],
  future = [],
  busy = false,
  db,
  autosave,
  dirty = false;
const tr = (z, e) => (en ? e : z),
  split = (s) => s.split('|')[+en],
  note = (t) => ($('note').textContent = t);
try {
  en = JSON.parse(localStorage.getItem('yunagiLang')) ?? en;
} catch {}
const reference = character(defaults).xyz;
const blank = () => ({
  format: 'yunagi-1',
  name: 'Mikan',
  values: { ...defaults },
  edits: {},
  split: {},
  paint: null,
  source: null,
});
let project = blank();
function snapshot() {
  return {
    ...project,
    edits: { ...project.edits },
    split: { ...project.split },
    values: { ...project.values },
  };
}
function saveText() {
  return JSON.stringify(project);
}
let request;
try {
  request = indexedDB.open('yunagi-studio-v1', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('draft');
  request.onsuccess = () => {
    db = request.result;
    db.onversionchange = () => db.close();
  };
} catch {
  db = null;
}
function persist() {
  dirty = true;
  clearTimeout(autosave);
  autosave = setTimeout(() => {
    if (!db) return;
    try {
      const tx = db.transaction('draft', 'readwrite');
      tx.objectStore('draft').put(project, 'current');
      tx.oncomplete = () => note(tr('草稿已保存到此浏览器', 'Draft saved in this browser'));
      tx.onabort = () => note(tr('未能自动保存，请保存工程', 'Autosave failed. Save a project file.'));
    } catch {
      note(tr('请保存工程备份', 'Save a project file'));
    }
  }, 600);
}
function buttons() {
  $('undo').disabled = !history.length;
  $('redo').disabled = !future.length;
}
function remember(before) {
  history.push(before);
  if (history.length > 32) history.shift();
  future = [];
  buttons();
  persist();
}
function compose() {
  const c = surface.getContext('2d');
  c.clearRect(0, 0, N, N);
  c.drawImage(base, 0, 0);
  c.drawImage(ink, 0, 0);
  view.paint();
}
function draw(newSource = false) {
  if (!project.source) {
    data = character(project.values);
    data.reference = reference;
    if (newSource) {
      nativeBase(data, base);
      compose();
    }
  } else data = project.source;
  model = view.show(data, project, tab, selected, wire && tab !== 3);
  $('stat').textContent =
    model.vertices.size.toLocaleString() + ' V  /  ' + model.parts.length.toLocaleString() + ' △';
  $('caption').textContent = project.name + '   /   ' + (project.source ? 'MESH' : '01');
}
function dialog(title, paras, actions = []) {
  $('inside').replaceChildren();
  item('h2', title, $('inside'));
  for (const text of paras) item('p', text, $('inside'));
  for (const [label, fn] of actions)
    button(
      label,
      () => {
        $('dialog').close();
        fn();
      },
      $('inside'),
      'primary',
    );
  $('dialog').showModal();
}
function error(e) {
  note(tr('打开或导出失败', 'Operation failed'));
  console.warn(e);
  dialog(tr('未完成', 'Could not finish'), [String(e.message || e).slice(0, 230)]);
}
function safe(fn) {
  return async (...args) => {
    if (busy) return;
    busy = true;
    try {
      await fn(...args);
    } catch (e) {
      error(e);
    } finally {
      busy = false;
    }
  };
}
function check(p) {
  const valid = (a) => Array.isArray(a) && a.every((x) => Number.isFinite(x) && Math.abs(x) < 1e4);
  if (p.format !== 'yunagi-1') throw Error(tr('无法识别工程', 'Unknown project format'));
  const src = p.source;
  if (src) {
    const n = src.xyz?.length / 9;
    if (
      !Number.isInteger(n) ||
      !n ||
      n > limit ||
      !valid(src.xyz) ||
      src.bones ||
      !Array.isArray(src.parts) ||
      src.parts.length !== n ||
      !src.parts.every((k) => typeof k === 'string' && k.length <= 100) ||
      (src.uv && (!valid(src.uv) || src.uv.length !== 6 * n || src.uv.some((k) => k < 0 || k > 1)))
    )
      throw Error('Invalid geometry');
  }
  const ok = (k) => /^-?\d+$/.test(k);
  if (
    !Object.entries(p.edits || {}).every(([k, v]) => ok(k) && valid(v) && v.length === 3) ||
    !Object.keys(p.split || {}).every(ok)
  )
    throw Error('Invalid edits');
  return {
    ...blank(),
    ...p,
    values: validate(p.values),
    name: String(p.name || 'Untitled').slice(0, 80),
    edits: p.edits || {},
    split: p.split || {},
  };
}
async function apply(p, reset = false) {
  const next = check(p);
  const [baseImg, paintImg] = await Promise.all([
    next.source ? image(next.source.base) : null,
    next.paint ? image(next.paint) : null,
  ]);
  project = next;
  if (baseImg) {
    const c = base.getContext('2d');
    c.clearRect(0, 0, N, N);
    c.drawImage(baseImg, 0, 0);
  }
  inkCtx.clearRect(0, 0, N, N);
  if (paintImg) inkCtx.drawImage(paintImg, 0, 0);
  if (reset) {
    tab = 0;
    section = 0;
    part = '';
    history = [];
    future = [];
    dirty = false;
    clearTimeout(autosave);
  }
  selected = null;
  face = null;
  draw(true);
  compose();
  if (reset) view.fit();
  render();
  buttons();
}
function replace(p) {
  const load = safe(async () => {
    await apply(p, true);
    note(tr('已打开工程', 'Project opened'));
  });
  if (dirty)
    dialog(
      tr('打开另一个工程？', 'Open another project?'),
      [
        tr(
          '会替换当前内容。想保留它，请先关闭提示并点「保存工程」。',
          'This replaces your work. Close and save your project first to keep it.',
        ),
      ],
      [[tr('继续打开', 'Continue'), load]],
    );
  else return apply(p, true).then(() => note(tr('已打开工程', 'Project opened')));
}
const step = safe(async (undo) => {
  const a = undo ? history : future,
    b = undo ? future : history;
  if (!a.length) return;
  const previous = snapshot();
  await apply(a[a.length - 1]);
  a.pop();
  b.push(previous);
  buttons();
  persist();
});
function change(fn, refresh = true) {
  const old = snapshot();
  fn();
  remember(old);
  draw(refresh);
  render();
}
function download(name, content) {
  const blob =
    content instanceof Blob ? content : new Blob([content], { type: 'application/octet-stream' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function save() {
  download(project.name + '.yunagi', saveText());
  dirty = false;
  note(tr('已导出工程文件', 'Project downloaded'));
}
function paintDone(old) {
  project.paint = ink.toDataURL();
  remember(old);
  preview();
}
async function loadLayer(src) {
  const img = await image(src),
    old = snapshot();
  inkCtx.clearRect(0, 0, N, N);
  inkCtx.drawImage(img, 0, 0);
  compose();
  paintDone(old);
  switchTab(2);
  note(tr('已打开图层', 'Layer loaded'));
}
const open = safe(async (files) => {
  const f = files.find((k) => /\.(yunagi|json|glb|gltf|obj|stl|ply|fbx)$/i.test(k.name)) || files[0];
  if (!f) return;
  if (files.reduce((s, v) => s + v.size, 0) > 128 * 1024 ** 2) throw Error('128 MB');
  note(tr('正在打开…', 'Opening…'));
  if (/\.(yunagi|json)$/i.test(f.name)) {
    const obj = JSON.parse(await f.text());
    if (obj.format === 'yunagi-1') return replace(obj);
    if (obj.format === 'yunagi-paint-1') {
      if (project.source?.legacy !== obj.character || !Number.isInteger(obj.character))
        throw Error(
          tr(
            '请先打开同编号的旧版转换工程。不要把旧图层直接套在新素体上。',
            'Open the matching converted project first. Legacy paint needs its original atlas.',
          ),
        );
      return loadLayer(obj.src);
    }
    if (/^five-v2-[0-5]$|^yunagi-203-v1$/.test(obj.format) && obj.values) {
      const p = blank();
      p.values = validate(obj.values);
      p.name = 'Mikan · Remix';
      dialog(
        tr('迁移通用参数', 'Transfer shared settings'),
        [
          tr(
            '仅把可用的比例和颜色映射到原创素体。发型网格与旧顶点不会一起导入。需要原造型和手绘时，请使用兼容转换工具。',
            'Transfer shared proportions and colors to Mikan. Use the legacy converter for exact geometry and painted layers.',
          ),
        ],
        [[tr('使用通用参数', 'Transfer'), safe(() => replace(p))]],
      );
      return;
    }
    throw Error(tr('不支持这个 JSON 格式', 'Unsupported JSON format'));
  }
  if (/\.png$/i.test(f.name)) {
    const tmp = URL.createObjectURL(f);
    try {
      const img = new Image();
      img.src = tmp;
      await img.decode();
      if (img.width !== N || img.height !== N) throw Error('2048 × 2048 PNG');
      const c = sheet();
      c.getContext('2d').drawImage(img, 0, 0);
      return await loadLayer(c.toDataURL());
    } finally {
      URL.revokeObjectURL(tmp);
    }
  }
  const p = blank();
  p.name = f.name.replace(/\.[^.]+$/, '');
  p.source = await loadMesh(f, files);
  await replace(p);
});
const modes = ['造型|Shape', '顶点|Mesh', '绘画|Paint', '动作|Pose'];
const icons = [
  'M6 5L9 3Q12 9 15 3L18 5L22 10L18 12L17 10V21H7V10L6 12L2 10Z',
  'M4 7L12 3L20 7V17L12 21L4 17Z M4 7L12 11L20 7M12 11V21M4 17L12 11L20 17',
  'M8 14L18 3Q22 1 21 5L11 17 M8 14Q3 14 3 21Q10 21 11 17Z',
  'M6 3L21 12L6 21Z',
];
function item(tag, text, parent = panel, cls = '') {
  const el = document.createElement(tag);
  el.textContent = text || '';
  el.className = cls;
  parent.append(el);
  return el;
}
function button(text, fn, parent = panel, cls = '') {
  const el = item('button', text, parent, cls);
  el.onclick = fn;
  return el;
}
const row = () => item('div', '', panel, 'row');
function toggle(text, val, fn) {
  const label = item('label', ' ' + text, panel, 'check'),
    e = document.createElement('input');
  e.type = 'checkbox';
  e.checked = val;
  label.prepend(e);
  e.onchange = () => fn(e.checked);
}
function select(options, index, fn) {
  const s = item('select');
  options.forEach((k) => item('option', k, s));
  s.selectedIndex = index;
  s.onchange = () => fn(s.selectedIndex);
  return s;
}
function range(key, label, val, a, b, fn, done, step = 1) {
  const wrap = item('label', label, panel, 'ctl'),
    num = item('input', '', wrap);
  num.id = 'n-' + key;
  if (typeof val === 'string') {
    num.type = 'color';
    num.value = val;
    num.oninput = () => fn(num.value);
    num.onchange = done;
    return;
  }
  const r = item('input', '', wrap);
  num.type = 'number';
  r.type = 'range';
  r.id = 'r-' + key;
  for (const node of [r, num]) {
    Object.assign(node, { min: a, max: b, step, value: val });
    node.oninput = () => {
      if (!Number.isFinite(node.valueAsNumber)) return;
      const n = Math.min(b, Math.max(a, +node.value));
      if (node === r) num.value = n;
      else r.value = n;
      fn(n);
    };
    node.onchange = () => {
      num.value = r.value;
      done?.();
    };
  }
}
function shape() {
  if (project.source) {
    item(
      'p',
      tr(
        '外部模型按当前姿势导入。可改顶点、绘画和导出静态 GLB。专属体型参数仅适用于内置素体。',
        'Imported in a fixed pose. Edit vertices, paint and export a static GLB. Body sliders are for the built-in avatar.',
      ),
    );
    button(tr('编辑顶点', 'Edit vertices'), () => switchTab(1), panel, 'primary');
    return;
  }
  const tabs = row();
  tabs.classList.add('sections');
  groups.forEach((g, i) =>
    button(
      g[en ? 2 : 1],
      () => {
        section = i;
        render();
      },
      tabs,
      section === i ? 'active' : '',
    ),
  );
  const controls = groups[section][3];
  let old = snapshot();
  for (const [k, z, e, a, b] of controls)
    range(
      k,
      tr(z, e),
      project.values[k],
      a,
      b,
      (v) => {
        project.values[k] = v;
        draw(section === 3);
      },
      () => {
        remember(old);
        old = snapshot();
      },
    );
  item('hr');
  button(tr('还原这组参数', 'Reset section'), () =>
    change(() => controls.forEach(([k]) => (project.values[k] = defaults[k]))),
  );
}
function twin(id) {
  if (!mirror || id == null) return null;
  const [x, y, z] = model.vertices.get(id);
  let best = 0.0025,
    key = null;
  for (const [k, [a, b, c]] of model.vertices) {
    const d = Math.hypot(x + a, y - b, z - c);
    if (d < best && id !== k) {
      best = d;
      key = k;
    }
  }
  return key;
}
function offset(id, d, old, other) {
  project.edits[id] = d.map((v, i) => (old.edits[id]?.[i] || 0) + v);
  if (other != null) project.edits[other] = d.map((v, i) => (old.edits[other]?.[i] || 0) + (i ? v : -v));
}
function meshTools() {
  item(
    'p',
    tr(
      '点选模型表面，拖动最近的顶点。滚轮放大，按住右键转动。',
      'Pick a surface, then drag the nearest vertex. Scroll to zoom. Right-drag to orbit.',
    ),
  );
  toggle(tr('左右镜像', 'Mirror X'), mirror, (v) => {
    mirror = v;
    render();
  });
  if (selected == null || !model.vertices.has(selected)) return;
  const other = twin(selected);
  item('p', '#' + selected + ' · ' + model.parts[face] + (other != null ? '  ↔  #' + other : ''));
  let old = snapshot();
  for (let i = 0; i < 3; i++)
    range(
      'axis' + i,
      'XYZ'[i] + ' · mm',
      Math.round((project.edits[selected]?.[i] || 0) * 1000),
      -300,
      300,
      (v) => {
        const d = [0, 0, 0];
        d[i] = v / 1000 - (old.edits[selected]?.[i] || 0);
        offset(selected, d, old, other);
        draw();
      },
      () => {
        remember(old);
        old = snapshot();
      },
    );
  const origin = model.origins[face];
  const r = row();
  const splitButton = button(
    tr('＋ 加点', '＋ Split face'),
    () =>
      change(() => {
        project.split[origin] = true;
        selected = -1 - origin;
      }, false),
    r,
  );
  splitButton.disabled = !!project.split[origin];
  const remove = button(
    tr('− 减点', '− Unsplit'),
    () =>
      change(() => {
        delete project.split[origin];
        delete project.edits[-1 - origin];
        selected = face = null;
      }, false),
    r,
  );
  remove.disabled = !project.split[origin];
  item(
    'p',
    tr(
      '加点会细分选中的三角面。减点只移除新增的中心点，保留原始布线。',
      'Split adds a center vertex to a triangle. Unsplit restores its original topology.',
    ),
  );
  button(tr('还原选中点', 'Reset vertex'), () =>
    change(() => {
      delete project.edits[selected];
      if (other != null) delete project.edits[other];
    }, false),
  );
}
function preview() {
  if (!$('preview')) return;
  const c = $('preview');
  c.getContext('2d').drawImage(ink, 0, 0, c.width, c.height);
}
function paintTools() {
  const r = row();
  ['画笔|Brush', '橡皮|Erase', '取色|Pick'].forEach((n, i) =>
    button(
      split(n),
      () => {
        tool = i;
        render();
      },
      r,
      tool === i ? 'active' : '',
    ),
  );
  const sw = item('div', '', panel, 'swatches');
  for (const hex of [
    '#302640',
    '#674e8a',
    '#ffe7ca',
    '#ffffff',
    '#ff777c',
    '#f9b452',
    '#7bdacf',
    '#768dff',
  ]) {
    const b = button(
      '',
      () => {
        tool = 0;
        color = hex;
        render();
      },
      sw,
    );
    b.style.background = hex;
    b.title = hex;
  }
  range('ink', tr('画笔颜色', 'Color'), color, 0, 0, (v) => {
    color = v;
  });
  range('brush', tr('半径 · px', 'Radius · px'), brush, 2, 80, (n) => (brush = n));
  const all = ['', ...new Set(model.parts)];
  const names = {
    Head: '脸部',
    Hair: '头发',
    Body: '躯干',
    Tail: '尾巴',
    Arm: '上臂',
    Wrist: '前臂和手',
    Leg: '腿和鞋',
    Ear: '猫耳',
  };
  const label = (k) => {
    const m = k.match(/^(Head|Hair|Body|Tail|Arm|Wrist|Leg|Ear)(-?1)?$/);
    if (!m || project.source) return k;
    return (
      tr(names[m[1]], m[1]) +
      (m[2] ? (m[2] === '1' ? tr(' · 画面右', ' · right') : tr(' · 画面左', ' · left')) : '')
    );
  };
  select(
    [tr('全部部位', 'All parts'), ...all.slice(1).map(label)],
    Math.max(0, all.indexOf(part)),
    (i) => (part = all[i]),
  );
  toggle(tr('左右镜像', 'Mirror X'), mirror, (v) => (mirror = v));
  const actions = row();
  button(tr('图层 PNG', 'Layer PNG'), () => ink.toBlob((b) => download('paint.png', b)), actions);
  button(
    tr('合成贴图', 'Texture PNG'),
    () => surface.toBlob((b) => download('texture.png', b)),
    actions,
  );
  if (Number.isInteger(project.source?.legacy))
    button(tr('旧版手绘图层', 'Legacy layer'), () =>
      download(
        'layer.json',
        JSON.stringify({
          format: 'yunagi-paint-1',
          character: project.source.legacy,
          src: ink.toDataURL(),
        }),
      ),
    );
  item('p', tr('手绘图层 · 2048 × 2048', 'Paint layer · 2048 × 2048'));
  const c = item('canvas');
  c.id = 'preview';
  c.width = c.height = 440;
  preview();
  button(tr('清空图层', 'Clear layer'), () => {
    const old = snapshot();
    inkCtx.clearRect(0, 0, N, N);
    compose();
    paintDone(old);
  });
}
function pose() {
  if (project.source) {
    item(
      'p',
      tr(
        '此模型已按静态网格导入，没有可预览的骨骼动作。',
        'This imported mesh is static. Use Mikan for skeletal animation.',
      ),
    );
    return;
  }
  item(
    'p',
    tr(
      '动作会随 GLB 一起导出。切换工具回到编辑姿势。',
      'Both animations are included in the GLB. Switch tools to return to the bind pose.',
    ),
  );
  const r = row();
  button(tr('微风', 'Breeze'), () => view.play(0), r, 'primary');
  button(tr('招手', 'Hello'), () => view.play(1), r);
  button(tr('停止', 'Stop'), () => view.stop(), r);
}
function render() {
  document.documentElement.lang = en ? 'en' : 'zh-CN';
  $('lang').textContent = en ? '中文' : 'EN';
  document.querySelectorAll('[data-t]').forEach((el) => (el.textContent = split(el.dataset.t)));
  $('tabs').replaceChildren();
  modes.forEach((n, i) => {
    const b = button(split(n), () => switchTab(i), $('tabs'), tab === i ? 'active' : '');
    b.id = 'mode' + i;
    b.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24"><path d="' + icons[i] + '"/></svg>');
  });
  panel.replaceChildren();
  item('h2', split(modes[tab]));
  [shape, meshTools, paintTools, pose][tab]();
  if (tab === 0) {
    item('hr');
    toggle(tr('显示线框', 'Wireframe'), wire, (v) => {
      wire = v;
      draw();
    });
  }
  $('hint').textContent = tr(
    (tab === 1 || tab === 2 ? '右键旋转' : '拖动旋转') + '  ·  滚轮缩放  ·  Shift 拖动平移',
    (tab === 1 || tab === 2 ? 'Right-drag to orbit' : 'Drag to orbit') +
      '  ·  Scroll to zoom  ·  Shift + drag to pan',
  );
  $('cursor').hidden = true;
  canvas.style.cursor = tab === 1 || tab === 2 ? 'crosshair' : 'grab';
}
function switchTab(i) {
  $('cursor').hidden = true;
  tab = i;
  face = selected = null;
  draw();
  render();
  panel.parentElement.scrollTop = 0;
}
function stamp(hit) {
  if (!hit) return;
  const p = hit.point.clone();
  if (tool === 2) {
    const b = surface
      .getContext('2d')
      .getImageData(Math.floor(hit.uv.x * N), Math.floor(hit.uv.y * N), 1, 1).data;
    color = '#' + Array.from(b.slice(0, 3), (x) => x.toString(16).padStart(2, '0')).join('');
    tool = 0;
    drag = null;
    render();
    return;
  }
  const r = view.size() * brush,
    prev = drag.prev || p;
  const count = Math.max(1, Math.min(10, Math.ceil(p.distanceTo(prev) / (r * 0.55))));
  for (let k = 1; k <= count; k++) {
    const q = prev.distanceTo(p) > r * 10 ? p.clone() : prev.clone().lerp(p, k / count);
    dab(model, inkCtx, q, r, color, tool === 1, part);
    if (mirror) {
      q.x = -q.x;
      const pair = project.source ? part : part.replace(/-?1$/, (k) => (k === '1' ? '-1' : '1'));
      dab(model, inkCtx, q, r, color, tool === 1, pair);
    }
  }
  drag.prev = p;
  drag.moved = true;
  compose();
}
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onwheel = (e) => {
  e.preventDefault();
  view.zoom(Math.exp(Math.sign(e.deltaY) * 0.115));
};
canvas.onpointerdown = (e) => {
  if (busy || drag) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, type: e.shiftKey || e.button === 1 ? 'pan' : 'orbit' };
  if (e.button !== 0 || e.shiftKey || tab === 0 || tab === 3) return;
  const hit = view.hit(e);
  if (!hit) return;
  drag.old = snapshot();
  if (tab === 1) {
    face = hit.faceIndex;
    selected = view.pick(face, hit.point);
    drag.other = twin(selected);
    view.select(selected);
    drag.type = 'vertex';
    render();
  } else {
    drag.type = 'paint';
    stamp(hit);
  }
};
canvas.onpointerleave = () => ($('cursor').hidden = true);
canvas.onpointermove = (e) => {
  const cursor = $('cursor');
  cursor.hidden = tab !== 2 || tool === 2;
  if (!cursor.hidden) {
    const b = canvas.getBoundingClientRect();
    Object.assign(cursor.style, {
      left: e.clientX - b.left + 'px',
      top: e.clientY - b.top + 'px',
      width: 2 * brush + 'px',
      height: 2 * brush + 'px',
      borderColor: tool === 0 ? color : '#fff',
    });
  }
  if (!drag) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (drag.type === 'paint') {
    const hit = view.hit(e);
    if (!hit) drag.prev = null;
    else stamp(hit);
    return;
  }
  if (drag.type === 'vertex') {
    if (!dx && !dy) return;
    drag.moved = true;
    offset(selected, view.delta(dx, dy).toArray(), drag.old, drag.other);
    draw();
    return;
  }
  view.move(dx, dy, drag.type === 'pan');
  drag.x = e.clientX;
  drag.y = e.clientY;
};
canvas.onlostpointercapture = () => {
  if (drag?.moved) {
    if (drag.type === 'paint') paintDone(drag.old);
    if (drag.type === 'vertex') {
      remember(drag.old);
      render();
    }
  }
  drag = null;
};
$('undo').onclick = () => step(true);
$('redo').onclick = () => step(false);
$('new').onclick = safe(() => replace(blank()));
$('save').onclick = save;
$('open').onclick = () => $('file').click();
$('file').onchange = (e) => {
  open([...e.target.files]);
  e.target.value = '';
};
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  open([...e.dataTransfer.files]);
};
$('export').onclick = safe(async () => {
  note(tr('正在导出…', 'Exporting…'));
  download(project.name + '.glb', await view.glb());
  note(tr('GLB 已导出', 'GLB downloaded'));
});
$('lang').onclick = () => {
  en = !en;
  try {
    localStorage.setItem('yunagiLang', JSON.stringify(en));
  } catch {}
  render();
  note(tr('简体中文', 'English'));
};
$('fit').onclick = () => view.fit();
$('portrait').onclick = () => view.fit(true);
document.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => view.view(+b.dataset.view)));
$('close').onclick = () => $('dialog').close();
$('help').onclick = () =>
  dialog(
    tr('欢迎来到夕凪', 'Welcome to Yunagi'),
    [
      tr(
        '① 在造型里拖动滑块。点脸部放大，按住右键旋转。',
        '① Try a Shape slider. Click Face to zoom, right-drag to rotate.',
      ),
      tr(
        '② 进入顶点微调，或用画笔在模型上直接画。Ctrl + Z 撤销。',
        '② Drag vertices in Mesh, or draw directly in Paint. Ctrl + Z undoes.',
      ),
      tr(
        '③ 保存工程，之后可以继续编辑。导出 GLB 给其他软件使用。',
        '③ Save a project to keep editing later. Export GLB for other apps.',
      ),
      tr(
        '可拖入 GLB、glTF 及配套文件、OBJ、FBX、PLY、STL。外部模型转换为静态三角网格，最多 65,536 面。',
        'Drop a GLB, glTF with dependencies, OBJ, FBX, PLY or STL. Imports become static meshes up to 65,536 triangles.',
      ),
      tr(
        '编辑器代码采用 MIT。自带的 Mikan 和 Maple 素材采用 CC0 1.0，可商用，无需署名。你添加或导入的内容保留原有权利。',
        'Editor code uses MIT. Mikan and Maple assets are CC0 1.0, free for commercial use without credit. Your additions and imports keep their own terms.',
      ),
    ],
    [
      [
        tr('恢复上次草稿', 'Recover last draft'),
        () => {
          if (!db) return note(tr('此浏览器未提供存储', 'Storage unavailable'));
          const req = db.transaction('draft').objectStore('draft').get('current');
          req.onsuccess = safe(() =>
            req.result ? replace(req.result) : note(tr('没有草稿', 'No draft')),
          );
        },
      ],
    ],
  );
window.onkeydown = (e) => {
  if ($('dialog').open || drag || e.target.matches('input,select')) return;
  if (e.ctrlKey || e.metaKey) {
    const k = e.key.toLowerCase();
    if (['s', 'z', 'y', 'o'].includes(k)) e.preventDefault();
    if (k === 's') save();
    if (k === 'o') $('file').click();
    if (k === 'z' || k === 'y') step(k === 'z' && !e.shiftKey);
  } else if (tab === 2 && 'bei'.includes(e.key)) {
    tool = 'bei'.indexOf(e.key);
    render();
  }
};
draw(true);
view.fit();
render();
buttons();
$('startup').remove();
note($('stage').dataset.renderer === 'software'
  ? tr('兼容模式 · 可正常编辑和保存，预览速度可能稍慢', 'Compatibility mode · Preview may run slower')
  : tr('试着拖动右侧滑块 · 点 ? 查看教程或恢复草稿', 'Try a slider · ? for help or draft recovery'));
