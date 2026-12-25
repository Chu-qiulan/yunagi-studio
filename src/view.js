import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { geometry } from './atlas.js';
import { softwareViewport } from './software.js';
export function viewport(stage, canvas) {
  const el = document.createElement('canvas');
  stage.prepend(el);
  let renderer, software;
  if (new URLSearchParams(location.search).get('compat') !== '1') {
    try {
      const context = el.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true });
      if (context) {
        renderer = new T.WebGLRenderer({ canvas: el, context, alpha: true });
        renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      }
    } catch (error) {
      renderer = null;
      console.warn('WebGL 2 unavailable', error);
    }
  }
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
  const sun = new T.DirectionalLight(0xfff4e6, 2.05);
  sun.position.set(-3, 5, 5);
  const rim = new T.DirectionalLight(0xffc2a2, 2.1);
  rim.position.set(3, 2, -5);
  scene.add(new T.HemisphereLight(0xfffaff, 0xe4d8fb, 1.76), sun, rim);
  const texture = new T.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = texture.minFilter = T.NearestFilter;
  texture.generateMipmaps = false;
  const material = new T.MeshStandardMaterial({
    map: texture,
    roughness: 1,
    metalness: 0,
    side: T.DoubleSide,
    flatShading: true,
    alphaTest: 0.49,
  });
  const target = new T.Vector3(),
    ray = new T.Raycaster(),
    mouse = new T.Vector2();
  let mesh,
    model,
    span = 2,
    yaw = 0,
    pitch = 0.06,
    selected = null,
    wire = false,
    mode = 0,
    clips = [],
    mixer,
    anim = 0,
    previous = 0;
  const disc = new T.Mesh(
    new T.CircleGeometry(1, 48),
    new T.MeshBasicMaterial({ color: 0x786194, transparent: true, opacity: 0.16, depthWrite: false }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.scale.set(0.46, 0.25, 1);
  disc.position.y = -0.004;
  scene.add(disc);
  const edgeMaterial = new T.MeshBasicMaterial({
    color: 0x302347,
    wireframe: true,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const dotsMat = new T.PointsMaterial({ color: 0x5332cb, size: 5, sizeAttenuation: false });
  const highlight = new T.Mesh(
    new T.SphereGeometry(1, 12, 8),
    new T.MeshBasicMaterial({ color: 0xff417a, depthTest: false }),
  );
  highlight.renderOrder = 10;
  scene.add(highlight);
  function useSoftware() {
    if (software) return;
    software = softwareViewport(texture);
    stage.dataset.renderer = 'software';
    // Keep all pointer handlers and pointer capture on the original surface.
    el.style.opacity = '0';
    software.canvas.style.pointerEvents = 'none';
    el.after(software.canvas);
    software.resize(stage.clientWidth, stage.clientHeight);
  }
  if (!renderer) useSoftware();
  else {
    stage.dataset.renderer = 'webgl2';
    el.addEventListener('webglcontextlost', () => {
      useSoftware();
      draw();
    });
  }
  function draw() {
    const W = stage.clientWidth,
      H = stage.clientHeight;
    if (!W || !H) return;
    camera.top = span / 2;
    camera.bottom = -span / 2;
    camera.right = (span * W) / H / 2;
    camera.left = -camera.right;
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(6)
      .add(target);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    const v = model?.vertices.get(selected);
    highlight.visible = mode === 1 && !!v;
    if (v) {
      highlight.position.fromArray(v);
      highlight.scale.setScalar((span * 6) / H);
    }
    if (!software) {
      try {
        renderer.render(scene, camera);
        return;
      } catch (error) {
        console.warn('Switching to software preview', error);
        useSoftware();
      }
    }
    software.render(mesh, camera, mode === 1 || wire, mode === 1, highlight);
  }
  new ResizeObserver(() => {
    if (software) software.resize(stage.clientWidth, stage.clientHeight);
    else renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    draw();
  }).observe(stage);
  function fit(head = false) {
    const box = model.geo.boundingBox,
      size = box.getSize(new T.Vector3());
    box.getCenter(target);
    const ratio = stage.clientHeight / Math.max(stage.clientWidth, 1);
    span = Math.max(size.y, size.x * ratio, size.z * ratio) * 1.24;
    if (head) {
      span *= 0.4;
      target.y = box.max.y - size.y * 0.184;
    }
    yaw = 0;
    pitch = 0.045;
    draw();
  }
  function motion(bones) {
    const keys = [0, 1.75, 3.5, 5.25, 7];
    const make = (name, actions) =>
      new T.AnimationClip(
        name,
        7,
        actions.map(([id, axis, values]) => {
          const q = values.flatMap((n) =>
            new T.Quaternion().setFromAxisAngle(new T.Vector3(...axis), n).toArray(),
          );
          return new T.QuaternionKeyframeTrack(bones[id].name + '.quaternion', keys, q);
        }),
      );
    const x = [1, 0, 0],
      y = [0, 1, 0],
      z = [0, 0, 1];
    return [
      make('Breeze', [
        [1, x, [0, 0.035, 0, 0.035, 0]],
        [2, y, [0, 0.23, 0, -0.18, 0]],
        [9, y, [0, 0.52, 0, -0.5, 0]],
      ]),
      make('Hello', [
        [2, z, [0, -0.13, -0.08, 0.025, 0]],
        [3, z, [0, -1.07, -1.12, -1.07, 0]],
        [4, z, [0, -1.49, -2.08, -1.49, 0]],
      ]),
    ];
  }
  function stop() {
    if (mixer) {
      mixer.stopAllAction();
      mixer = null;
    }
    cancelAnimationFrame(anim);
    mesh?.skeleton?.pose();
    draw();
  }
  function play(index) {
    stop();
    if (!clips[index]) return;
    mixer = new T.AnimationMixer(mesh);
    mixer.clipAction(clips[index]).play();
    previous = performance.now();
    const loop = (now) => {
      mixer.update(Math.min((now - previous) / 1000, 0.08));
      previous = now;
      draw();
      anim = requestAnimationFrame(loop);
    };
    anim = requestAnimationFrame(loop);
  }
  function show(data, project, tab, id, lines = false) {
    if (mixer) stop();
    if (mesh) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.skeleton?.dispose();
    }
    mode = tab;
    selected = id;
    wire = lines;
    model = geometry(data, project);
    const g = model.geo;
    g.computeBoundingBox();
    clips = [];
    if (data.bones) {
      mesh = new T.SkinnedMesh(g, material);
      const bones = data.bones.map(([name]) => {
        const b = new T.Bone();
        b.name = name;
        return b;
      });
      data.bones.forEach(([, p, x, y, z], i) => {
        const b = bones[i];
        b.position.set(x, y, z);
        if (p >= 0) {
          b.position.sub(new T.Vector3(...data.bones[p].slice(2)));
          bones[p].add(b);
        } else mesh.add(b);
      });
      mesh.bind(new T.Skeleton(bones));
      clips = motion(bones);
    } else mesh = new T.Mesh(g, material);
    mesh.name = 'Yunagi';
    // Attach provenance only to the bundled base, never license a user's entire export.
    if (!project.source) {
      mesh.userData.yunagiBaseAsset = {
        name: 'Mikan',
        license: 'CC0-1.0',
        url: 'https://creativecommons.org/publicdomain/zero/1.0/',
        scope: 'Bundled base character only. Excludes user modifications and imported content.',
      };
    }
    scene.add(mesh);
    mesh.frustumCulled = false;
    material.polygonOffset = mode === 1 || wire;
    material.polygonOffsetFactor = 1;
    material.polygonOffsetUnits = 1;
    if (mode === 1 || wire) mesh.add(new T.Mesh(g, edgeMaterial));
    if (mode === 1) mesh.add(new T.Points(g, dotsMat));
    draw();
    return model;
  }
  function move(dx, dy, pan) {
    if (pan) target.add(delta(dx, dy).negate());
    else {
      yaw -= dx * 0.009;
      pitch = Math.max(-1.45, Math.min(1.45, pitch + dy * 0.009));
    }
    draw();
  }
  function delta(dx, dy) {
    return new T.Vector3(dx, -dy, 0)
      .multiplyScalar(span / stage.clientHeight)
      .applyQuaternion(camera.quaternion);
  }
  function hit(e) {
    const b = el.getBoundingClientRect();
    mouse.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    ray.setFromCamera(mouse, camera);
    return ray.intersectObject(mesh, false)[0];
  }
  function pick(i, p) {
    const corners = model.triangles[i];
    return corners
      .map(([id, v]) => [id, p.distanceToSquared(new T.Vector3(...v))])
      .sort((a, b) => a[1] - b[1])[0][0];
  }
  async function glb() {
    // No helpers, overlays or editor materials in the exported scene.
    stop();
    const extras = mesh.children.filter((o) => !o.isBone);
    extras.forEach((o) => mesh.remove(o));
    const root = mesh;
    root.updateMatrixWorld(true);
    try {
      return await new GLTFExporter().parseAsync(root, { binary: true, animations: clips, trs: true });
    } finally {
      extras.forEach((o) => root.add(o));
      draw();
    }
  }
  return {
    el,
    fit,
    show,
    draw,
    hit,
    move,
    delta,
    pick,
    play,
    stop,
    glb,
    view: (i) => {
      yaw = (i * Math.PI) / 2;
      pitch = 0;
      draw();
    },
    zoom: (k) => {
      span = Math.max(0.035, Math.min(12, span * k));
      draw();
    },
    size: () => span / stage.clientHeight,
    paint: () => {
      texture.needsUpdate = true;
      draw();
    },
    select: (id) => {
      selected = id;
      draw();
    },
  };
}
