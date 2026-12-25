// SPDX-License-Identifier: MIT
// The bundled Mikan character asset is CC0-1.0. See NOTICE.md for scope.
// Mikan, an original procedural cat courier. +Y is up, +Z faces the viewer.
// Parameter changes never reorder triangles, including accessories.
import { Color, Vector3 } from 'three';
export const groups = [
  [
    'body',
    '身形',
    'Body',
    [
      ['stature', '身高', 'Height', 125, 202, 160],
      ['head', '头部大小', 'Head', 77, 127],
      ['headGirth', '头围', 'Head width', 85, 115],
      ['shoulder', '肩宽', 'Shoulders', 80, 123],
      ['chest', '胸围', 'Chest', 78, 128],
      ['waist', '腰围', 'Waist', 70, 140],
      ['hips', '臀围', 'Hips', 78, 130],
      ['legs', '腿长', 'Leg length', 76, 135],
      ['arms', '臂长', 'Arm length', 75, 125],
      ['neckLen', '颈长', 'Neck length', 60, 150],
      ['neckWidth', '颈宽', 'Neck width', 60, 140],
      ['feet', '鞋子大小', 'Shoes', 75, 130],
    ],
  ],
  [
    'face',
    '五官',
    'Face',
    [
      ['width', '脸宽', 'Face width', 87, 112],
      ['jaw', '下颌', 'Jaw', 75, 127],
      ['eyeW', '眼睛宽度', 'Eye width', 68, 133],
      ['eyeH', '眼睛高度', 'Eye height', 65, 130],
      ['spacing', '眼距', 'Eye spacing', -5, 5, 0],
      ['eyeY', '眼睛上下', 'Eye level', -5, 5, 0],
      ['browY', '眉毛上下', 'Brows', -5, 5, 0],
      ['mouthW', '嘴巴宽度', 'Mouth', 60, 155],
      ['mouthY', '嘴巴上下', 'Mouth level', -5, 5, 0],
    ],
  ],
  [
    'hair',
    '头发与猫耳',
    'Hair & ears',
    [
      ['hairScale', '头发大小', 'Hair size', 94, 116],
      ['hairX', '头发左右', 'Hair left / right', -25, 25, 0],
      ['hairY', '头发上下', 'Hair up / down', -24, 40, 0],
      ['hairZ', '头发前后', 'Hair depth', -22, 22, 0],
      ['bangs', '刘海长度', 'Fringe', 62, 141],
      ['nape', '后发长度', 'Back length', 60, 175],
      ['ears', '猫耳大小', 'Ear size', 42, 150],
      ['spread', '猫耳间距', 'Ear spacing', 70, 132],
      ['lean', '猫耳外倾', 'Ear tilt', -20, 24, 0],
      ['tail', '尾巴长度', 'Tail', 60, 133],
    ],
  ],
  [
    'palette',
    '配色',
    'Palette',
    [
      ['hair', '头发', 'Hair', '#615382'],
      ['iris', '虹膜', 'Eyes', '#2baeaa'],
      ['skin', '肤色', 'Skin', '#ffdbbc'],
      ['inner', '耳朵内侧', 'Inner ears', '#f49a94'],
      ['shirt', '夹克', 'Jacket', '#f48a50'],
      ['jeans', '短裤', 'Shorts', '#393950'],
      ['shoes', '鞋子', 'Shoes', '#403952'],
      ['fur', '尾巴', 'Tail', '#645681'],
      ['trim', '点缀', 'Accent', '#9bf5d8'],
    ],
  ],
];
export const defaults = Object.fromEntries(
  groups.flatMap((g) => g[3].map(([key, , , a, b, v]) => [key, b ? (v ?? 100) : a])),
);
export function validate(v = {}) {
  const result = { ...defaults };
  for (const [key, , , a, b] of groups.flatMap((g) => g[3])) {
    if (b && Number.isFinite(v[key])) result[key] = Math.max(a, Math.min(b, v[key]));
    if (!b && /^#[0-9a-f]{6}$/i.test(v[key])) result[key] = v[key];
  }
  return result;
}
const V = (x, y, z) => new Vector3(x, y, z);
const shade = (hex, w) => '#' + new Color(hex).multiplyScalar(w).getHexString();
export function character(p) {
  const xyz = [],
    parts = [],
    colors = [],
    bones = [['Root', -1, 0, 0, 0]],
    ids = { Root: 0 };
  const bone = (name, parent, x, y, z) => {
    ids[name] = bones.length;
    bones.push([name, ids[parent], x, y, z]);
  };
  let part = 'Body',
    map = (v) => v;
  const tri = (a, b, c, col) => {
    for (const v of [a, b, c]) xyz.push(...map(v).toArray());
    colors.push(col);
    parts.push(part);
  };
  const quad = (a, b, c, d, col) => {
    tri(a, b, c, col);
    tri(a, c, d, col);
  };
  // Elliptical sections with their own centers; capped to avoid open joints.
  function tube(rows, col, n = 10) {
    let last;
    rows.forEach(([y, w, d, x = 0, z = 0], j) => {
      const ring = Array.from({ length: n }, (_, i) => {
        let a = ((i + 0.5) * Math.PI * 2) / n;
        return V(x + w * Math.sin(a), y, z + d * Math.cos(a));
      });
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n,
          f = Array.isArray(col) ? col[Math.max(0, j - 1)] : col;
        if (j) quad(last[i], last[k], ring[k], ring[i], f);
        if (!j) tri(ring[k], ring[i], V(x, y, z), f);
        if (j === rows.length - 1) tri(ring[i], ring[k], V(x, y, z), f);
      }
      last = ring;
    });
  }
  function tile(x, y, z, w, h, col, tilt = 0, slant = 0) {
    const at = (i, j) => V(x + (i * w) / 2, y + (j * h) / 2 + i * slant, z + i * tilt);
    quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), col);
  }
  const S = p.skin,
    C = p.shirt,
    D = p.jeans,
    A = p.trim,
    H = p.hair,
    light = '#fff3da',
    ink = '#35283e',
    leg = (0.71 * p.legs) / 100;
  const sw = p.shoulder / 100,
    wa = (0.157 * p.waist) / 100,
    hip = (0.175 * p.hips) / 100,
    ch = (0.18 * p.chest) / 100;
  const top = leg + 0.444,
    hy = top + (0.067 * p.neckLen) / 100 + (0.202 * p.head) / 100;
  bone('Body', 'Root', 0, leg + 0.024, 0);
  bone('Head', 'Body', 0, top + 0.042, 0);
  map = (v) => v.clone().add(V(0, leg, 0));
  tube(
    [
      [-0.032, hip, 0.112],
      [0.058, hip, 0.129],
      [0.106, wa, 0.101],
    ],
    D,
  );
  tube(
    [
      [0.07, wa + 0.009, 0.122],
      [0.098, wa + 0.008, 0.121],
      [0.14, wa + 0.003, 0.111],
      [0.29, ch, 0.144],
      [0.372, 0.209 * sw, 0.117],
      [0.426, 0.133, 0.094],
      [0.448, 0.081, 0.081],
    ],
    [ink, shade(C, 0.68), C, C, C, light],
    12,
  );
  tube(
    [
      [0.417, 0.067, 0.06],
      [0.48 + (0.1 * p.neckLen) / 100, 0.06, 0.053],
    ].map(([y, w, d]) => [y, (w * p.neckWidth) / 100, d]),
    S,
  );
  tube(
    [
      [0.415, 0.1, 0.094],
      [0.46, 0.095, 0.091],
    ],
    shade(C, 0.7),
  );
  for (const [y, z, h] of [
    [0.118, 0.121, 0.075],
    [0.215, 0.142, 0.125],
    [0.317, 0.148, 0.09],
    [0.386, 0.125, 0.062],
  ])
    tile(0, y, z, 0.014, h, light);
  tile(0, 0.32, 0.16, 0.033, 0.034, ink);
  tile(0, 0.32, 0.162, 0.015, 0.016, A);
  tile(0.088, 0.32, 0.15, 0.078, 0.049, ink);
  tile(0.088, 0.321, 0.152, 0.054, 0.018, A);
  for (const s of [-1, 1]) {
    const a = 0.195 * sw * s,
      el = a + 0.064 * s,
      L = p.arms / 100;
    part = 'Arm' + s;
    bone(part, 'Body', a, leg + 0.373, 0);
    tube(
      [
        [0.368 - 0.225 * L, 0.079, 0.079, el],
        [0.368 - 0.184 * L, 0.085, 0.086, el],
        [0.32, 0.087, 0.092, a],
        [0.398, 0.065, 0.075, a],
        [0.425, 0.034, 0.041, a - 0.026 * s],
      ],
      [shade(C, 0.79), C, C, C],
      8,
    );
    part = 'Wrist' + s;
    bone(part, 'Arm' + s, el, leg + 0.368 - 0.213 * L, 0);
    const x = el + 0.063 * s,
      y = 0.368 - 0.43 * L;
    tube(
      [
        [y, 0.052, 0.055, x, 0.046],
        [y + 0.06, 0.062, 0.067, x, 0.04],
        [y + 0.078, 0.076, 0.077, x, 0.038],
        [0.368 - 0.29 * L, 0.08, 0.082, el + 0.028 * s, 0.017],
        [0.368 - 0.202 * L, 0.077, 0.08, el],
      ],
      [ink, A, C, C],
      8,
    );
    tube(
      [
        [y - 0.11, 0.03, 0.035, x, 0.06],
        [y - 0.085, 0.044, 0.047, x, 0.065],
        [y - 0.042, 0.042, 0.053, x, 0.057],
        [y + 0.01, 0.032, 0.038, x, 0.04],
      ],
      S,
      7,
    );
    tube(
      [
        [y - 0.074, 0.012, 0.015, x - 0.034 * s, 0.102],
        [y - 0.043, 0.021, 0.023, x - 0.035 * s, 0.092],
        [y - 0.026, 0.012, 0.016, x - 0.024 * s, 0.079],
      ],
      S,
      5,
    );
    part = 'Leg' + s;
    const l = 0.096 * s,
      r = 0.114 * s,
      h = hip * 0.554;
    bone(part, 'Root', l, leg, 0);
    tube(
      [
        [-0.18, h, 0.098, l],
        [0.002, h + 0.004, 0.116, l],
        [0.065, h, 0.118, l],
      ],
      D,
    );
    tube(
      [
        [(-0.198 * leg) / 0.71, 0.081, 0.089, l],
        [-0.157, 0.089, 0.101, l],
      ],
      shade(D, 1.35),
    );
    map = (v) => v.clone();
    tube(
      [
        [leg * 0.43, 0.064, 0.064, r],
        [leg * 0.8, 0.083, 0.085, l],
        [leg, 0.087, 0.091, l],
      ],
      S,
    );
    tube(
      [
        [0.088, 0.052, 0.055, r],
        [leg * 0.34, 0.069, 0.072, r],
        [leg * 0.461, 0.066, 0.069, r],
        [leg * 0.48, 0.068, 0.07, r],
        [leg * 0.526, 0.069, 0.072, r],
      ],
      [light, light, A, light],
      9,
    );
    const f = p.feet / 100;
    tube(
      [
        [0, 0.091 * f, 0.145 * f, r, 0.043],
        [0.036, 0.092 * f, 0.147 * f, r, 0.043],
        [0.092, 0.09 * f, 0.136 * f, r, 0.04],
        [0.132, 0.078 * f, 0.101 * f, r, 0.012],
        [0.185, 0.073 * f, 0.079 * f, r],
      ],
      [ink, light, p.shoes, p.shoes],
      9,
    );
    tile(r, 0.116, 0.17 * f, 0.095, 0.022, A);
    map = (v) => v.clone().add(V(0, leg, 0));
  }
  part = 'Tail';
  bone(part, 'Body', 0, leg + 0.04, -0.12);
  const points = [
    [0, 0.03, -0.12],
    [0.155, -0.083, -0.242],
    [0.338, -0.136, -0.28],
    [0.477, -0.05, -0.293],
    [0.514, 0.124, -0.29],
    [0.487, 0.225, -0.274],
    [0.435, 0.27, -0.245],
  ].map((u) =>
    V(...u)
      .multiplyScalar(p.tail / 100)
      .add(V(0, 0, -0.12 * (1 - p.tail / 100))),
  );
  let prev;
  for (let i = 0; i < points.length; i++) {
    const axis = points[Math.min(i + 1, 6)]
        .clone()
        .sub(points[Math.max(0, i - 1)])
        .normalize(),
      r = [0.034, 0.037, 0.042, 0.045, 0.047, 0.043, 0.009][i];
    const ring = Array.from({ length: 7 }, (_, k) =>
      points[i]
        .clone()
        .add(V(-axis.y, axis.x, 0).multiplyScalar(Math.cos(k * 0.898) * r))
        .add(V(0, 0, Math.sin(k * 0.898) * r)),
    );
    if (i)
      for (let k = 0; k < 7; k++)
        quad(
          prev[k],
          prev[(k + 1) % 7],
          ring[(k + 1) % 7],
          ring[k],
          i >= 5 ? light : i === 4 ? A : p.fur,
        );
    prev = ring;
  }
  part = 'Head';
  const face = (v) =>
    V((v.x * p.headGirth) / 100, v.y, v.z)
      .multiplyScalar(p.head / 100)
      .add(V(0, hy, 0));
  map = (v) => face(V((v.x * p.width) / 100, v.y, v.z));
  const profile = [
    [-0.211, 0.048, (0.075 * p.jaw) / 100, 0, 0.065],
    [-0.166, (0.134 * p.jaw) / 100, 0.128, 0, 0.034],
    [-0.084, 0.197, 0.177, 0, 0.009],
    [0.058, 0.209, 0.19],
    [0.145, 0.184, 0.174],
    [0.212, 0.103, 0.11],
  ];
  tube(profile, S, 12);
  // Fit each pixel detail to the front of the same polygonal head.
  const skinSurface = map;
  map = (v) => {
    const row = profile.findIndex(([y]) => y >= v.y);
    const lo = profile[row - 1],
      hi = profile[row],
      t = (v.y - lo[0]) / (hi[0] - lo[0]);
    const at = (k) => (lo[k] || 0) * (1 - t) + (hi[k] || 0) * t;
    const x = Math.abs(v.x) / at(1);
    const depth = Math.min(0.965926, 1.115355 - 0.57735 * x, 1.93185 - 1.73205 * x);
    return skinSurface(V(v.x, v.y, at(4) + at(2) * depth + v.z));
  };
  for (const s of [-1, 1]) {
    const ex = (0.082 + p.spacing * 0.004) * s,
      ey = -0.051 + p.eyeY * 0.005;
    const pix = (x, y, w, h, col, d) => {
      const X = ex + (s * x * p.eyeW) / 100;
      tile(X, ey + (y * p.eyeH) / 100, 0.003 + d * 0.34, (w * p.eyeW) / 100, (h * p.eyeH) / 100, col);
    };
    pix(0, 0, 0.085, 0.061, light, 0.004);
    pix(0.001, 0, 0.057, 0.068, ink, 0.006);
    pix(0.001, -0.006, 0.043, 0.052, p.iris, 0.008);
    pix(0, 0.005, 0.044, 0.029, shade(p.iris, 0.32), 0.009);
    pix(0, 0.001, 0.022, 0.041, ink, 0.01);
    pix(0.002, 0.034, 0.094, 0.016, ink, 0.013);
    pix(0.042, 0.025, 0.017, 0.024, ink, 0.014);
    pix(0.054, 0.042, 0.02, 0.01, ink, 0.015);
    pix(-0.012, 0.014, 0.015, 0.015, '#ffffff', 0.016);
    pix(0.012, -0.024, 0.01, 0.008, light, 0.015);
    tile(ex, 0.012 + p.browY * 0.004, 0.004, 0.07, 0.009, ink, 0, -0.004);
    for (let k = 0; k < 3; k++)
      tile(s * (0.092 + k * 0.016), -0.104, 0.004, 0.009, 0.019, '#f69a8e', 0, 0.004);
    tile(
      (s * 0.014 * p.mouthW) / 100,
      -0.141 + p.mouthY * 0.004,
      0.004,
      (0.03 * p.mouthW) / 100,
      0.006,
      ink,
      0,
      s * 0.004,
    );
  }
  tri(V(-0.008, -0.099, 0.005), V(0.008, -0.099, 0.005), V(0, -0.106, 0.006), '#df8d7a');
  part = 'Hair';
  map = (v) =>
    face(
      v
        .clone()
        .multiplyScalar(p.hairScale / 100)
        .add(V(p.hairX, p.hairY, p.hairZ).multiplyScalar(0.001)),
    );
  tube(
    [
      [0.072, 0.239, 0.229, 0, -0.009],
      [0.184, 0.213, 0.205, 0, -0.011],
      [0.256, 0.119, 0.127, 0, -0.016],
      [0.268, 0.037, 0.043],
    ],
    H,
    12,
  );
  for (let k = -6; k <= 6; k++) {
    const a = (k * Math.PI) / 6,
      front = Math.cos(a) > 0.55;
    if (k === 6) continue;
    const polar = (angle, r, y) => V(Math.sin(angle) * r, y, Math.cos(angle) * r - 0.008);
    let y = front
      ? 0.18 - ((k === 0 ? 0.19 : 0.159) * p.bangs) / 100
      : 0.06 - ((0.272 + 0.037 * Math.sin(k * 7)) * p.nape) / 100;
    const l = polar(a - 0.31, 0.241, 0.106),
      r = polar(a + 0.31, 0.241, 0.106),
      m = polar(a + 0.04, 0.268, front ? 0.079 : -0.065),
      t = polar(a + 0.15, 0.237, y);
    tri(l, r, m, shade(H, 1.09));
    tri(l, m, t, shade(H, 0.78));
    tri(m, r, t, H);
    if (!front)
      quad(l, r, polar(a + 0.31, 0.214, y + 0.051), polar(a - 0.31, 0.214, y + 0.051), shade(H, 0.56));
  }
  for (const s of [-1, 1]) {
    part = 'Ear' + s;
    const ear = (x, y, z) =>
      V(
        s * ((0.167 * p.spread) / 100 + ((x + (0.001 * p.lean * y) / 0.2) * p.ears) / 100),
        0.155 + (y * p.ears) / 100,
        z,
      );
    const l = ear(-0.096, 0.017, 0.058),
      r = ear(0.073, -0.057, 0.056),
      t = ear(0.058, 0.192, -0.013),
      q = ear(-0.015, 0.009, -0.113);
    tri(l, r, t, H);
    tri(l, q, t, shade(H, 0.65));
    tri(q, r, t, shade(H, 0.84));
    tri(l, r, q, H);
    tri(ear(-0.048, 0.028, 0.076), ear(0.052, -0.017, 0.079), ear(0.046, 0.15, 0.024), p.inner);
    tri(ear(-0.027, 0.018, 0.085), ear(0.031, 0, 0.085), ear(0.015, 0.07, 0.067), light);
    part = 'Hair';
    const x = s * 0.206;
    tri(V(x * 0.68, 0.118, 0.167), V(x * 1.18, 0.141, 0.098), V(x * 0.96, -0.185, 0.132), H);
    tri(
      V(x * 0.68, 0.118, 0.167),
      V(x * 0.96, -0.185, 0.132),
      V(x * 0.86, -0.043, 0.193),
      shade(H, 1.21),
    );
    if (s === 1) {
      tile(0.168, 0.071, 0.211, 0.069, 0.015, A, -0.018, 0.014);
      tile(0.176, 0.043, 0.208, 0.053, 0.013, light, -0.013, 0.011);
    }
  }
  const scale = p.stature / 100 / (hy + (0.268 * p.head) / 100);
  return {
    xyz: xyz.map((x) => x * scale),
    bones: bones.map(([n, k, ...v]) => [n, k, ...v.map((x) => x * scale)]),
    parts,
    colors,
  };
}
