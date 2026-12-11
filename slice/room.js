import { agencyBlocks, agencyStations, buildAgency } from './agency-room.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createCharacter } from './character.js';
import { products, stockOf } from './catalog.js';
import { walkPath } from './navigation.js';

export const stations = [
  { id: 'laptop', name: 'Laptop', x: -2.53, z: -1.93, prop: [-2.53, 0.85, -2.57, 1.72, 1.3, 0.84] },
  { id: 'pack', name: 'Packing desk', x: -0.45, z: -1.92, prop: [-0.33, 0.55, -2.58, 1.77, 1.1, 0.85] },
  { id: 'storage', name: 'Shipping shelf', x: 1.34, z: -1.86, prop: [1.43, 0.83, -2.59, 1.1, 1.68, 0.65] },
];

export const officeDesk = { id: 'officeLaptop', name: 'Office computer', x: 6.95, z: -0.85,
    prop: [6.95, 0.77, -1.61, 2.65, 1.5, 0.99] };

export function createRoom(canvas, onFrame, onArrival) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.4));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene();
  scene.background = new T.Color('#151d24');
  const camera = new T.OrthographicCamera();
  const room = new T.Group();
  scene.add(room);

  const materials = new Map();
  const cube = new T.BoxGeometry(1, 1, 1);
  const officeRoom = new T.Group();
  scene.add(officeRoom);
  officeRoom.visible = false;
  function material(color) {
    if (typeof color !== 'string') return color;
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.85 }));
    return materials.get(color);
  }
  function box(parent, x, y, z, w, h, d, color) {
    const mesh = new T.Mesh(cube, material(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function round(parent, geometry, color, x, y, z) {
    const mesh = new T.Mesh(geometry, material(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function texture(width, height, paint, repeatX = 1, repeatY = 1) {
    const image = document.createElement('canvas');
    image.width = width;
    image.height = height;
    paint(image.getContext('2d'), width, height);
    const map = new T.CanvasTexture(image);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(repeatX, repeatY);
    map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return map;
  }

  const wood = new T.MeshStandardMaterial({ map: texture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#896750';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      ctx.fillStyle = `rgba(28,14,8,${0.04 + 0.11 * Math.abs(Math.sin(y * 1.7))})`;
      ctx.fillRect(0, y, w, 1);
    }
    for (let y = 0; y < h; y += 32) {
      ctx.fillStyle = '#533e32';
      ctx.fillRect(0, y, w, 2);
      ctx.fillRect((y * 5) % w, y, 2, 32);
    }
  }, 3, 3) });
  box(room, 0, -0.16, 0, 8.4, 0.30, 6.35, wood);
  const plasterMap = texture(128, 128, (ctx, w, h) => {
    const pixels = ctx.createImageData(w, h);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const value = 209 + (i * 67 % 41);
      pixels.data.set([value, value, value, 255], i);
    }
    ctx.putImageData(pixels, 0, 0);
  }, 4, 2);
  const plaster = new T.MeshStandardMaterial({ color: '#b2aba0', map: plasterMap, bumpMap: plasterMap, bumpScale: 0.013 });
  const accent = new T.MeshStandardMaterial({ color: '#839c93', map: plasterMap, bumpMap: plasterMap, bumpScale: 0.013 });
  box(room, 0, 1.55, -3.15, 8.4, 3.1, 0.17, accent);
  box(room, -4.12, 1.55, 0, 0.16, 3.1, 6.3, plaster);
  box(room, 0, 0.09, -3.04, 8.1, 0.14, 0.09, '#d2c3a7');
  box(room, -4.01, 0.09, 0, 0.09, 0.14, 6.1, '#d2c3a7');

  const sky = new T.MeshStandardMaterial({ color: '#a5d5e6', emissive: '#82a9cf', emissiveIntensity: 0.5 });
  box(room, 0.05, 2.15, -3.04, 2.45, 1.32, 0.08, '#393e3a');
  box(room, 0.05, 2.15, -2.984, 2.28, 1.15, 0.03, sky);
  for (let i = 0; i < 9; i++) {
    const h = 0.12 + (i * 7 % 9) * 0.07;
    box(room, -0.95 + i * 0.25, 1.58 + h / 2, -2.957, 0.19, h, 0.016, '#687d8d');
  }
  box(room, 0.05, 2.15, -2.928, 0.06, 1.24, 0.05, '#e5d7ba');
  box(room, 0.05, 2.15, -2.928, 2.36, 0.055, 0.05, '#e5d7ba');
  box(room, 0.05, 1.48, -2.9, 2.55, 0.08, 0.24, '#d0bb9a');
  for (const x of [-1.26, 1.32]) {
    for (let i = 0; i < 5; i++) {
      const curtain = round(room, new T.CylinderGeometry(0.078, 0.095, 1.53, 8), '#b99967',
        x + (i - 2) * 0.09, 2.14, -2.82);
      curtain.rotation.z = (i - 2) * 0.018;
    }
  }

  // Original wall art, books, and practical fixtures.
  const art = texture(128, 160, (ctx, w, h) => {
    ctx.fillStyle = '#e8dcc3';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c4815e';
    ctx.beginPath(); ctx.arc(83, 55, 19, 0, Math.PI * 2); ctx.fill();
    for (const [i, color] of ['#a49a80', '#657f78', '#3c565b'].entries()) {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(12, 118 + i * 8); ctx.lineTo(35 + i * 15, 66 + i * 13);
      ctx.lineTo(w - 12, 124 + i * 10); ctx.lineTo(w - 12, 145); ctx.lineTo(12, 145); ctx.fill();
    }
  });
  box(room, -2.69, 2.03, -3.01, 0.79, 0.99, 0.06, '#493e35');
  box(room, -2.69, 2.03, -2.97, 0.71, 0.9, 0.012, new T.MeshStandardMaterial({ map: art }));
  box(room, 3.18, 2.11, -3.02, 1.07, 0.095, 0.30, '#9d7a5d');
  for (let i = 0; i < 6; i++) {
    box(room, 2.80 + i * 0.12, 2.28 + (i % 3) * 0.035, -2.96, 0.10, 0.26 + (i % 3) * 0.07, 0.16,
      ['#6b7f76', '#a96e58', '#bbad8b'][i % 3]).rotation.z = i === 5 ? -0.22 : 0;
  }
  const rug = new T.MeshStandardMaterial({ map: texture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#355c62';
    ctx.fillRect(0, 0, w, h);
    for (let i = 8; i < 32; i += 7) {
      ctx.strokeStyle = i % 2 ? '#477378' : '#b69e71';
      ctx.lineWidth = 2;
      ctx.strokeRect(i, i, w - 2 * i, h - 2 * i);
    }
    ctx.strokeStyle = '#598083';
    for (let x = 48; x < 220; x += 16) {
      for (let y = 46; y < 226; y += 16) ctx.strokeRect(x, y, 5, 5);
    }
  }) });
  box(room, -0.24, 0.009, 0.62, 4.15, 0.027, 3.3, rug);

  function table(x, z, width) {
    for (const dx of [-width / 2 + 0.1, width / 2 - 0.1]) {
      for (const dz of [-0.29, 0.29]) box(room, x + dx, 0.36, z + dz, 0.1, 0.72, 0.1, '#3c3630');
    }
    box(room, x, 0.75, z, width, 0.115, 0.82, '#a47552');
  }
  table(-2.48, -2.56, 1.93);
  table(-0.33, -2.58, 1.77);
  const screen = new T.MeshStandardMaterial({
    color: '#396c6a', emissive: '#62ded0', emissiveIntensity: 0.55,
    map: texture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#305653';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#a9d2b1';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('Shop Studio', 20, 47);
      ctx.fillRect(20, 66, 136, 6);
      ctx.fillRect(20, 86, 95, 5);
    }),
  });
  box(room, -2.54, 0.83, -2.47, 0.68, 0.045, 0.44, '#273031');
  box(room, -2.54, 1.055, -2.67, 0.68, 0.42, 0.064, '#31393c').rotation.x = -0.12;
  box(room, -2.54, 1.055, -2.629, 0.61, 0.35, 0.016, screen).rotation.x = -0.12;
  box(room, -2.54, 0.857, -2.43, 0.45, 0.012, 0.17, '#545d5e');
  box(room, -3.15, 0.93, -2.44, 0.18, 0.25, 0.18, '#678478');

  const parcel = box(room, -0.37, 0.96, -2.59, 0.53, 0.29, 0.47, '#ae7d4d');
  const tape = box(room, -0.37, 1.11, -2.59, 0.09, 0.014, 0.48, '#dfc391');
  box(room, 0.21, 0.842, -2.39, 0.29, 0.04, 0.2, '#b9b5a3');
  for (const x of [0.92, 1.94]) box(room, x, 0.83, -2.59, 0.11, 1.66, 0.61, '#514039');
  for (const y of [0.23, 0.65, 1.07, 1.53]) box(room, 1.43, y, -2.59, 1.02, 0.075, 0.61, '#946f52');
  const packages = [];
  for (let i = 0; i < 18; i++) {
    const x = 1.02 + (i % 6) * 0.16;
    const y = 0.35 + Math.floor(i / 6) * 0.42;
    const item = new T.Group();
    item.userData.stock = box(item, x, y, -2.57, 0.14, 0.17, 0.34, '#bc945d');
    box(item, x, y + 0.09, -2.57, 0.033, 0.01, 0.34, '#e1c08b');
    room.add(item);
    packages.push(item);
  }

  const weave = texture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d3cac2';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 3) {
      ctx.fillStyle = i % 2 ? '#bbb2ae' : '#e7ded1';
      ctx.fillRect(i, 0, 1, h);
      ctx.fillRect(0, i, w, 1);
    }
  }, 3, 5);
  const fabric = color => new T.MeshStandardMaterial({ color, map: weave, roughness: 0.99 });
  const teal = fabric('#6e9188'), linen = fabric('#ede6d8');
  box(room, 3.11, 0.27, -1.07, 1.58, 0.42, 2.62, '#644635');
  round(room, new RoundedBoxGeometry(1.56, 0.24, 2.59, 3, 0.10), linen, 3.11, 0.53, -1.07);
  round(room, new RoundedBoxGeometry(1.64, 1.37, 0.18, 3, 0.07), '#805e47', 3.11, 0.72, -2.39);
  round(room, new RoundedBoxGeometry(1.58, 0.16, 1.76, 4, 0.072), teal, 3.11, 0.70, -0.65);
  round(room, new RoundedBoxGeometry(0.11, 0.23, 1.75, 3, 0.05), teal, 3.84, 0.59, -0.65);
  round(room, new RoundedBoxGeometry(1.56, 0.075, 0.22, 3, 0.035), fabric('#9aa99a'), 3.11, 0.78, -1.46);
  for (const x of [2.77, 3.43]) {
    round(room, new RoundedBoxGeometry(0.61, 0.16, 0.46, 4, 0.078), linen, x, 0.71, -1.99)
      .rotation.y = x < 3 ? 0.11 : -0.065;
  }
  box(room, 3.33, 0.35, 0.76, 0.79, 0.69, 0.7, '#9b7756');
  box(room, 3.33, 0.70, 0.76, 0.84, 0.08, 0.75, '#b89571');
  round(room, new T.CylinderGeometry(0.06, 0.13, 0.34, 10), '#64523d', 3.34, 0.89, 0.76);
  round(room, new T.CylinderGeometry(0.16, 0.25, 0.27, 14), '#f3d2a0', 3.34, 1.15, 0.76);

  box(room, -3.58, 0.51, 1.22, 0.79, 1.02, 0.88, '#777e7c');
  box(room, -3.16, 0.52, 1.22, 0.081, 0.96, 0.86, '#bbc3b7');
  box(room, -3.10, 0.72, 1.48, 0.05, 0.28, 0.047, '#424a47');
  box(room, -3.58, 0.74, -0.82, 0.7, 1.45, 0.84, '#a48564');
  for (let i = 0; i < 4; i++) {
    box(room, -3.21, 0.22 + i * 0.34, -0.82, 0.05, 0.3, 0.77, '#86694e');
    box(room, -3.17, 0.22 + i * 0.34, -0.82, 0.055, 0.034, 0.29, '#d6bc91');
  }
  round(room, new T.CylinderGeometry(0.25, 0.17, 0.36, 12), '#b36e4f', -3.49, 0.19, 2.51);
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4;
    const leaf = round(room, new T.SphereGeometry(1, 8, 6), i % 2 ? '#587759' : '#74915f',
      -3.49 + Math.sin(angle) * 0.19, 0.57 + i % 3 * 0.11, 2.51 + Math.cos(angle) * 0.19);
    leaf.scale.set(0.11, 0.27, 0.065);
    leaf.rotation.set(Math.cos(angle) * 0.76, angle, Math.sin(angle) * 0.76);
  }

  function chair(host, x, z) {
    const parent = new T.Group();
    host.add(parent);
    parent.position.set(x, 0, z);
    x = z = 0;
    box(parent, x, 0.47, z, 0.48, 0.08, 0.47, '#57655d');
    box(parent, x, 0.71, z + 0.21, 0.46, 0.44, 0.068, '#65766d');
    for (const dx of [-0.19, 0.19]) {
      for (const dz of [-0.18, 0.18]) box(parent, x + dx, 0.22, z + dz, 0.049, 0.44, 0.049, '#676057');
    }
    return parent;
  }
  chair(room, -2.53, -1.96);
  box(room, -0.82, 0.89, -2.64, 0.29, 0.12, 0.19, '#54636b');
  box(room, -0.82, 0.96, -2.64, 0.20, 0.016, 0.12, '#aed3bf');
  round(room, new T.TorusGeometry(0.062, 0.025, 7, 14), '#bfa162', 0.25, 0.851, -2.63).rotation.x = Math.PI / 2;

  box(officeRoom, 6.45, -0.16, 0.40, 4.5, 0.30, 5.48, wood);
  box(officeRoom, 6.45, 1.55, -2.33, 4.5, 3.1, 0.17, plaster);
  box(officeRoom, 6.6, 0.014, 0.9, 3.5, 0.033, 3.75, rug);
  box(officeRoom, 6.95, 0.79, -1.60, 2.65, 0.13, 0.95, '#a7825f');
  for (const x of [5.85, 8.05]) box(officeRoom, x, 0.36, -1.60, 0.16, 0.72, 0.83, '#49534e');
  chair(officeRoom, 6.95, -0.88);
  box(officeRoom, 6.93, 1.20, -1.91, 0.83, 0.49, 0.095, '#323d3b');
  box(officeRoom, 6.93, 1.20, -1.85, 0.75, 0.41, 0.018, screen);
  box(officeRoom, 6.95, 0.88, -1.47, 0.50, 0.039, 0.19, '#3c4647');
  box(officeRoom, 5.00, 0.82, -1.73, 0.66, 1.63, 0.68, '#7a6858');
  const officeStock = [];
  for (let i = 0; i < 8; i++) {
    officeStock.push(box(officeRoom, 4.84 + (i % 2) * 0.29, 0.23 + Math.floor(i / 2) * 0.37, -1.36,
      0.25, 0.20, 0.24, '#b08a5f'));
  }
  box(officeRoom, 6.69, 2.12, -2.22, 2.2, 1.18, 0.06, '#e0d6bf');
  for (let i = 0; i < 5; i++) {
    box(officeRoom, 6 + i * 0.34, 2.03 + (i % 2) * 0.31, -2.18, 0.20, 0.24, 0.014,
      i % 2 ? '#c3976e' : '#8eada0').rotation.z = (i - 2) * 0.09;
  }
  const agency = buildAgency(box, round, chair, texture);
  scene.add(agency.root);
  agency.root.visible = false;
  let venue = '';
  const commerceStations = [...stations, officeDesk];
  const activeStations = () => venue === 'agency' ? agencyStations : officeRoom.visible ? commerceStations : stations;
  const { root: character, pose } = createCharacter(round, box);
  character.position.set(-0.45, 0.027, 1.0);
  scene.add(character);

  const ambient = new T.HemisphereLight('#ddedf9', '#8d6e58', 1.5);
  scene.add(ambient);
  const sun = new T.DirectionalLight('#ffe0a9', 2.6);
  sun.position.set(4, 8, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -10, right: 8, top: 8, bottom: -7, near: 0.5, far: 22 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  const lamp = new T.PointLight('#ffca83', 12, 6);
  lamp.position.set(3.34, 1.13, 0.76);
  scene.add(lamp);
  const marker = round(scene, new T.RingGeometry(0.21, 0.27, 36),
    new T.MeshBasicMaterial({ color: '#f8cd83', side: T.DoubleSide }), 0, 0.049, 0);
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;

  let angle = 0.61, desiredAngle = angle, zoom = 1, desiredZoom = 1;
  const target = new T.Vector3(0, 0.35, -0.25);
  const blocked = [
    [-3.5, -1.48, -3.07, -2.12], [-1.28, 0.60, -3.07, -2.12],
    [0.83, 2.03, -3.06, -2.25], [2.29, 3.94, -2.46, 0.27],
    [2.88, 3.79, 0.38, 1.14], [-4.1, -3.1, 0.73, 1.69],
    [-4.1, -3.19, -1.27, -0.38], [-3.82, -3.17, 2.22, 2.82],
  ];
  const officeBlocks = [[4.6, 5.38, -2.2, -1.32], [5.55, 8.34, -2.15, -1.10]];
  const allBlocks = [...blocked, ...officeBlocks];
  function canWalk(x, z) {
    const inside = x > -3.86 && x < 3.86 && z > -2.88 && z < 2.87;
    const extension = officeRoom.visible && x >= 3.86 && x < 8.46 && z > -2.06 && z < 2.87;
    return (inside || extension) && !(venue === 'agency' ? agencyBlocks : allBlocks).some(([left, right, back, front]) =>
      x > left - 0.14 && x < right + 0.14 && z > back - 0.14 && z < front + 0.14);
  }
  let baseSpan = 9;
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const aspect = width / height;
    baseSpan = Math.max(8.9, 9.5 / aspect);
    Object.assign(camera, { left: -baseSpan * aspect / 2, right: baseSpan * aspect / 2,
      top: baseSpan / 2, bottom: -baseSpan / 2, near: 0.1, far: 60 });
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  new ResizeObserver(resize).observe(canvas);

  const input = { x: 0, y: 0 };
  const velocity = new T.Vector2();
  const ray = new T.Raycaster();
  const point = new T.Vector3();
  const floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const projected = new T.Vector3();
  const hits = new Map();
  const waypoints = [];
  const hitMaterial = new T.MeshBasicMaterial();
  for (const station of [...commerceStations, ...agencyStations]) {
    const [x, y, z, w, h, d] = station.prop;
    const hit = new T.Mesh(cube, hitMaterial);
    hit.position.set(x, y, z);
    hit.scale.set(w, h, d);
    hit.updateMatrixWorld();
    hits.set(hit, station);
  }

  const destination = round(scene, new T.RingGeometry(0.12, 0.16, 24),
    new T.MeshBasicMaterial({ color: '#9fc9b5', side: T.DoubleSide }), 0, 0.055, 0);
  destination.rotation.x = -Math.PI / 2;
  destination.visible = false;
  let plannedStation, action = '', actionLeft = 0, facingStation;
  let previous = performance.now();
  function cancelWalk() {
    waypoints.length = 0;
    plannedStation = undefined;
    destination.visible = false;
  }

  function walkTo(x, z, station) {
    if (action && action !== 'laptop') return;
    cancelWalk();
    const { position } = character;
    const path = walkPath([position.x, position.z], [x, z], canWalk);
    if (!path.length) return;
    waypoints.push(...path);
    plannedStation = station;
    destination.position.set(x, 0.055, z);
    destination.visible = true;
  }

  const posePositions = {
    laptop: [-2.53, -1.92, Math.PI],
    pack: [-0.43, -1.91, Math.PI],
    ship: [1.34, -1.93, Math.PI],
    greet: [2.70, -0.74, 0.9],
    sign: [0.02, -0.86, Math.PI],
  };
  function animate(mode, duration, station) {
    cancelWalk();
    action = mode;
    actionLeft = duration;
    facingStation = station;
  }
  function clearAction() {
    action = '';
    actionLeft = 0;
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const seconds = Math.min(0.09, (now - previous) / 1000);
    previous = now;
    const ease = 1 - Math.exp(-seconds * 10);
    const { position } = character;
    angle += (desiredAngle - angle) * ease;
    zoom += (desiredZoom - zoom) * ease;
    if (Math.abs(camera.zoom - zoom) > 0.001) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }

    let x = input.x * Math.cos(angle) + input.y * Math.sin(angle);
    let z = -input.x * Math.sin(angle) + input.y * Math.cos(angle);
    if (Math.hypot(x, z) > 0.06) cancelWalk();
    if (action) {
      x = z = 0;
      const [px, pz, heading] = action === 'laptop' && facingStation === officeDesk
        ? [officeDesk.x, officeDesk.z, Math.PI] : posePositions[action];
      position.x += (px - position.x) * ease;
      position.z += (pz - position.z) * ease;
      const delta = heading - character.rotation.y;
      character.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * ease;
      actionLeft -= seconds;
      if (actionLeft <= 0) clearAction();
    } else if (waypoints.length) {
      const [wx, wz] = waypoints[0];
      const length = Math.hypot(wx - position.x, wz - position.z);
      if (length < 0.13) waypoints.shift();
      if (!waypoints.length) {
        const arrived = plannedStation;
        cancelWalk();
        if (arrived) onArrival(arrived);
      } else {
        const [nextX, nextZ] = waypoints[0];
        const distance = Math.hypot(nextX - position.x, nextZ - position.z);
        x = (nextX - position.x) / Math.max(0.24, distance);
        z = (nextZ - position.z) / Math.max(0.24, distance);
      }
    }
    velocity.x += (x * 2.7 - velocity.x) * ease;
    velocity.y += (z * 2.7 - velocity.y) * ease;
    let speed = 0;
    if (!action) {
      const nx = velocity.x * seconds, nz = velocity.y * seconds;
      if (canWalk(position.x + nx, position.z)) { position.x += nx; speed += Math.abs(velocity.x); }
      if (canWalk(position.x, position.z + nz)) { position.z += nz; speed += Math.abs(velocity.y); }
      if (speed > 0.10) {
        const delta = Math.atan2(velocity.x, velocity.y) - character.rotation.y;
        character.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * ease;
      }
    }
    pose(seconds, now, speed, action, actionLeft);
    if (action || speed > 0.04 || agency.root.visible) renderer.shadowMap.needsUpdate = true;
    const focus = officeRoom.visible && position.x > 3.65 ? 5.45 : (zoom - 1) * position.x * 1.25;
    target.x += (focus - target.x) * ease * 0.55;
    target.z += ((zoom - 1) * position.z * 1.1 - 0.23 - target.z) * ease * 0.55;
    camera.position.set(target.x + Math.sin(angle) * 12, 9.4, target.z + Math.cos(angle) * 12);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const available = activeStations();
    if (agency.root.visible) agency.animate(seconds, now);
    const near = available.find(item => Math.hypot(item.x - position.x, item.z - position.z) <= 0.64);
    marker.visible = Boolean(near) && !action;
    if (near) marker.position.set(near.x, 0.051, near.z);
    onFrame(action ? undefined : near, available.map(station => {
      projected.set(station.x, 0.1, station.z).project(camera);
      return { station, x: (projected.x + 1) * 50, y: (1 - projected.y) * 50 };
    }), seconds, Boolean(action));
    renderer.render(scene, camera);
  }
  function update(state) {
    const officeVisible = state.office && state.venue === 'commerce';
    if (officeRoom.visible !== officeVisible || venue !== state.venue) renderer.shadowMap.needsUpdate = true;
    if (venue !== state.venue) {
      cancelWalk();
      clearAction();
      velocity.set(0, 0);
      character.position.set(-0.45, 0.027, 1);
    }
    venue = state.venue;
    room.visible = venue !== 'agency';
    agency.root.visible = venue === 'agency';
    agency.update(state);
    officeRoom.visible = officeVisible;
    lamp.visible = room.visible;
    if (!state.office && character.position.x > 3.86) character.position.set(-0.45, 0.027, 1.0);
    const daylight = Math.max(0, Math.sin((state.minute - 350) / 810 * Math.PI));
    ambient.intensity = 0.85 + daylight * 0.92;
    sun.intensity = 0.24 + daylight * 2.28;
    lamp.intensity = 12 - daylight * 8;
    sky.emissiveIntensity = 0.07 + daylight * 0.68;
    sky.color.set(daylight > 0.19 ? '#a3c9d6' : '#344563');
    const stock = [];
    const counts = Object.keys(products).map(id => [id, stockOf(state, id)]);
    for (let row = 0; row < packages.length + officeStock.length; row++) {
      for (const [id, quantity] of counts) if (quantity > row) stock.push(products[id].color);
    }
    const packed = state.orders.filter(order => order.packed).length;
    parcel.visible = tape.visible = packed > 0;
    packages.forEach((item, i) => {
      item.visible = i < stock.length;
      if (item.visible) item.userData.stock.material = material(stock[i]);
    });
    officeStock.forEach((item, i) => {
      item.visible = i < Math.max(0, stock.length - packages.length);
      if (item.visible) item.material = material(stock[i + packages.length]);
    });
  }

  requestAnimationFrame(loop);
  return {
    input,
    cancelWalk, animate, clearAction, update,
    rotate(delta) { desiredAngle = T.MathUtils.clamp(desiredAngle + delta, 0.12, 1.17); },
    zoom(delta) { desiredZoom = T.MathUtils.clamp(desiredZoom + delta, 0.84, 1.57); },
    goTo(station) { walkTo(station.x, station.z, station); },
    pick(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2((clientX - rect.left) / rect.width * 2 - 1,
        1 - (clientY - rect.top) / rect.height * 2), camera);
      const proxies = [...hits.keys()].filter(hit => activeStations().includes(hits.get(hit)));
      const first = ray.intersectObjects(proxies, false)[0];
      if (first) {
        const station = hits.get(first.object);
        walkTo(station.x, station.z, station);
      } else if (ray.ray.intersectPlane(floor, point)) walkTo(point.x, point.z);
    },
  };
}
