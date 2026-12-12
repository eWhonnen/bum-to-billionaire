import { studioMotion } from './studio-motion.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { media, placeModel, rig } from './assets.js';
import { products, stockOf } from './catalog.js';

export const storefrontBlocks = [
  [-3.54, -1.56, -3.03, -2.16], [-1.35, 0.52, -3.03, -2.16],
  [0.77, 2.04, -3.05, -2.20], [2.58, 3.85, -2.27, -1.34],
  [-3.88, -2.63, 0.52, 1.57], [2.91, 3.78, 0.76, 1.66],
];

export const founderClips = { idle: 'Idle', walk: 'Walk', run: 'Run', work: 'Interact', cheer: 'Wave' };

function batchFixtures(group) {
  const batches = new Map();
  for (const mesh of group.children) {
    if (!mesh.isMesh || mesh.geometry.type !== 'BoxGeometry' || mesh.material.transparent) continue;
    const batch = batches.get(mesh.material) ?? [];
    batch.push(mesh);
    batches.set(mesh.material, batch);
  }
  for (const [material, meshes] of batches) {
    if (meshes.length < 3) continue;
    const parts = meshes.map(mesh => {
      mesh.updateMatrix();
      return mesh.geometry.clone().applyMatrix4(mesh.matrix);
    });
    const combined = new T.Mesh(mergeGeometries(parts), material);
    combined.castShadow = combined.receiveShadow = true;
    group.add(combined);
    for (const part of parts) part.dispose();
    for (const mesh of meshes) group.remove(mesh);
  }
}

export function buildStorefront({ box, round, texture }) {
  const root = new T.Group();
  const annex = new T.Group();
  root.add(annex);
  annex.visible = false;
  const pending = [];
  const prop = (...args) => {
    const result = placeModel(...args);
    pending.push(result.ready);
    return result;
  };
  const loader = new T.TextureLoader();
  function tiled(file, x, y, color = true) {
    const map = loader.load(media(file));
    if (color) map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(x, y);
    map.anisotropy = 4;
    return map;
  }

  const concrete = new T.MeshStandardMaterial({
    map: tiled('living/concrete.webp', 2.6, 2.2), normalMap: tiled('living/concrete-normal.webp', 2.6, 2.2, false),
    normalScale: new T.Vector2(0.20, 0.20), color: '#a9b7ba', roughness: 0.66,
  });
  const steel = new T.MeshStandardMaterial({
    map: tiled('living/steel.webp', 2, 2), normalMap: tiled('living/steel-normal.webp', 2, 2, false),
    color: '#96b4b9', roughness: 0.49, metalness: 0.42,
  });
  const brickMap = tiled('brick_wall_001.webp', 3, 1.9);
  const brick = new T.MeshStandardMaterial({ map: brickMap, bumpMap: brickMap, bumpScale: 0.034, color: '#d2b8a3' });
  const plaster = '#263e48';
  const metal = '#152a36';
  const brass = '#baa571';
  const warm = new T.MeshStandardMaterial({ color: '#ffe6b7', emissive: '#ffbb6d', emissiveIntensity: 1.15 });
  const cyan = new T.MeshStandardMaterial({ color: '#9ae1d6', emissive: '#5aa8a7', emissiveIntensity: 0.53 });

  box(root, 0, -0.18, 0, 8.40, 0.33, 6.34, concrete);
  const guidePaint = new T.MeshStandardMaterial({ color: '#caa26d', roughness: 0.94 });
  for (const x of [-1.26, 1.26]) {
    box(root, x, -0.006, 2.11, 0.043, 0.009, 1.37, guidePaint);
    box(root, x * 1.45, -0.006, -1.58, 0.044, 0.009, 0.83, guidePaint);
  }
  box(root, -0.11, -0.006, -1.23, 2.14, 0.009, 0.034, guidePaint);
  box(root, -4.13, 1.55, 0.02, 0.18, 3.10, 6.32, brick);
  box(root, 0, 1.53, -3.15, 8.42, 3.06, 0.16, plaster);
  box(root, 0, 0.12, -3.03, 8.09, 0.20, 0.08, metal);
  box(root, -4.0, 0.14, 0, 0.08, 0.18, 6.10, metal);
  box(root, 0, 3.08, -3.15, 8.45, 0.13, 0.30, '#556161');
  box(root, -4.1, 3.08, 0, 0.26, 0.13, 6.34, '#556161');

  const sign = texture(768, 288, (ctx, width, height) => {
    ctx.fillStyle = '#172d31';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#5d8b85';
    ctx.lineWidth = 3;
    ctx.strokeRect(11, 11, width - 22, height - 22);
    ctx.fillStyle = '#f3d49b';
    ctx.font = '900 115px sans-serif';
    ctx.fillText('FIRST MILE', 54, 142);
    ctx.fillStyle = '#add0c2';
    ctx.font = '700 31px sans-serif';
    ctx.letterSpacing = '10px';
    ctx.fillText('FULFILLMENT STUDIO', 63, 215);
  });
  for (const x of [-3.94, -1.83, 1.73, 3.92]) {
    box(root, x, 1.47, -2.986, 0.092, 2.9, 0.10, '#4d6b6e');
  }
  box(root, 0.0, 2.94, -2.92, 7.94, 0.05, 0.074, cyan);
  box(root, -4.008, 1.14, -0.44, 0.085, 0.54, 2.89, '#3a5155');
  box(root, -3.96, 1.49, -0.44, 0.09, 0.028, 2.92, cyan);
  const signMaterial = new T.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: '#dce6d1', emissiveIntensity: 0.39 });
  box(root, -0.18, 2.27, -3.035, 2.98, 1.1, 0.06, signMaterial);
  const glass = new T.MeshPhysicalMaterial({ color: '#9baeb6', metalness: 0.21, roughness: 0.21,
    transparent: true, opacity: 0.31, depthWrite: false });
  for (const x of [-2.73, 2.78]) {
    box(root, x, 1.92, -3.02, 1.52, 1.75, 0.055, metal);
    box(root, x, 1.92, -2.975, 1.40, 1.62, 0.020,
      new T.MeshStandardMaterial({ color: '#5e8292', emissive: '#466271', emissiveIntensity: 0.43, roughness: 0.25 }));
    for (let i = 0; i < 4; i++) {
      const h = 0.18 + (i * 7 % 5) * 0.16;
      box(root, x - 0.51 + i * 0.32, 1.11 + h / 2, -2.956, 0.27, h, 0.012, '#587280');
    }
    box(root, x, 1.92, -2.944, 0.029, 1.62, 0.030, metal);
    box(root, x, 1.86, -2.944, 1.45, 0.036, 0.032, metal);
    box(root, x, 1.92, -2.925, 1.39, 1.62, 0.013, glass);
    box(root, x, 1.06, -2.88, 1.65, 0.06, 0.25, '#69706b');
  }

  // The open front leaves the work floor readable at phone scale.
  for (const x of [-3.20, 2.88]) {
    box(root, x, 0.20, 2.91, 1.59, 0.39, 0.13, plaster);
    box(root, x, 0.40, 2.91, 1.63, 0.08, 0.18, brass);
  }
  box(root, 0.09, 0.008, 2.62, 1.72, 0.034, 0.65, '#50675c');
  box(root, 0.06, -0.19, 3.20, 2.44, 0.16, 0.46, '#96988e');
  box(root, -0.15, -0.51, 2.30, 72.0, 0.26, 56.0, '#495c5e');
  box(root, -0.15, -0.30, 3.99, 32.50, 0.16, 1.40, '#7e8a87');
  box(root, -0.15, -0.37, 6.33, 35.00, 0.16, 3.32, '#27363d');
  box(root, -0.15, -0.30, 4.71, 16.60, 0.16, 0.09, '#adb4a2');
  for (let i = -13; i <= 13; i++) {
    box(root, i * 1.22, -0.214, 4.03, 0.014, 0.008, 1.35, '#576663');
    if (i % 2 === 0) box(root, i * 1.24, -0.28, 6.40, 0.97, 0.014, 0.046, '#bca77d');
  }
  for (let i = 0; i < 6; i++) box(root, 3.34 + i * 0.26, -0.274, 5.76, 0.15, 0.012, 1.81, '#a2b1a8');
  for (const x of [-3.42, 3.43]) {
    round(root, new T.CylinderGeometry(0.043, 0.071, 2.88, 10), metal, x, 1.23, 4.42);
    box(root, x, 2.61, 4.14, 0.10, 0.08, 0.63, metal);
    box(root, x, 2.55, 3.90, 0.39, 0.11, 0.32, warm);
  }
  prop(root, 'planter.glb', { x: 4.58, y: -0.21, z: 3.66, width: 1.83, height: 0.80, depth: 0.61, yaw: 0.11 });
  prop(root, 'planter.glb', { x: -5.14, y: -0.21, z: 3.67, width: 1.66, height: 0.77, depth: 0.62, yaw: -0.10 });
  prop(root, 'pallet.glb', { x: 3.29, y: 0.02, z: 1.28, width: 0.86, height: 0.116, depth: 0.75 });
  prop(root, 'parcel.glb', { x: 3.30, y: 0.136, z: 1.28, height: 0.34, yaw: 0.12 });
  // Neighboring façades frame the playable lot and stay outside its collision map.
  const stone = '#59665f';
  box(root, -6.85, 1.33, 0.55, 4.67, 3.29, 4.24, '#647371');
  box(root, -6.85, 3.00, 0.55, 4.88, 0.16, 4.44, '#4e6564');
  box(root, -6.85, 2.13, 2.707, 4.71, 0.13, 0.13, brass);
  box(root, -6.85, 0.31, 2.68, 4.70, 0.28, 0.13, stone);
  for (const x of [-8.11, -6.77, -5.45]) {
    box(root, x, 1.21, 2.69, 1.09, 1.51, 0.13, metal);
    box(root, x, 1.21, 2.768, 0.92, 1.32, 0.018, '#74898a');
    box(root, x, 1.42, 2.79, 0.98, 0.028, 0.031, metal);
  }
  box(root, 6.53, 1.19, -4.80, 4.52, 3.00, 2.73, '#657575');
  box(root, 6.53, 2.74, -4.80, 4.62, 0.14, 2.89, stone);
  for (const x of [5.05, 6.56, 8.04]) {
    box(root, x, 1.83, -3.413, 1.23, 0.77, 0.11, '#293e44');
    box(root, x, 1.83, -3.343, 1.10, 0.63, 0.014, '#82999b');
  }
  const dockDeck = steel;
  box(root, 0.05, -0.17, 3.36, 2.22, 0.14, 0.69, dockDeck);
  for (let i = 0; i < 11; i++) {
    box(root, -0.94 + i * 0.195, -0.095, 3.61, 0.10, 0.008, 0.11,
      i % 2 ? '#163a40' : '#e2b55e').rotation.y = 0.25;
  }
  for (const x of [-1.42, 1.42]) {
    prop(root, 'cone.glb', { x, y: -0.21, z: 4.47, height: 0.43 });
  }
  prop(root, 'pallet-truck.glb', { x: 3.14, z: 1.93, width: 0.67, height: 0.80, yaw: -0.29 });
  const route = texture(512, 192, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#ecc679'; ctx.lineWidth = 7;
    ctx.setLineDash([40, 14]); ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = '#f5cf80'; ctx.textAlign = 'center';
    ctx.font = '900 56px sans-serif'; ctx.fillText('LOADING BAY', w / 2, 111);
  });
  const routePaint = new T.Mesh(new T.PlaneGeometry(2.9, 0.96),
    new T.MeshStandardMaterial({ map: route, transparent: true, depthWrite: false, roughness: 1 }));
  routePaint.rotation.x = -Math.PI / 2;
  routePaint.position.set(0.08, -0.216, 4.05);
  root.add(routePaint);
  const signal = new T.MeshStandardMaterial({ color: '#f1a84c', emissive: '#f7a34e', emissiveIntensity: 0.25 });
  box(root, -1.39, 0.66, 3.23, 0.13, 1.35, 0.13, metal);
  box(root, -1.39, 1.32, 3.23, 0.19, 0.13, 0.19, signal);
  const bayRing = new T.Mesh(new T.RingGeometry(0.29, 0.34, 36),
    new T.MeshBasicMaterial({ color: '#a8ecc1', transparent: true }));
  bayRing.rotation.x = -Math.PI / 2;
  bayRing.position.set(0.64, -0.082, 3.32);
  bayRing.visible = false;
  root.add(bayRing);
  const exteriorLamp = new T.PointLight('#ffd39a', 8, 6);
  exteriorLamp.position.set(-3.42, 2.35, 3.93);
  root.add(exteriorLamp);

  const matTexture = texture(320, 320, (ctx, w, h) => {
    ctx.fillStyle = '#254c51'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#b1a171'; ctx.lineWidth = 3; ctx.strokeRect(11, 11, w - 22, h - 22);
    ctx.strokeStyle = '#557779'; ctx.lineWidth = 1;
    for (let i = -h; i < w + h; i += 14) {
      ctx.beginPath(); ctx.moveTo(i, 16); ctx.lineTo(i + h, h - 16); ctx.stroke();
    }
  });
  box(root, -0.08, 0.007, 0.62, 4.19, 0.025, 2.70,
    new T.MeshStandardMaterial({ map: matTexture, roughness: 0.98 }));
  for (const [x, z, width] of [[-2.53, -2.55, 1.85], [-0.41, -2.58, 1.76], [2.89, -1.74, 1.37]]) {
    prop(root, 'living/desk.glb', { x, z, width, height: 0.81, depth: 0.82 });
  }
  prop(root, 'living/shelf.glb', { x: 1.44, z: -2.67, width: 1.18, height: 2.03, depth: 0.64 });
  prop(root, 'living/chair.glb', { x: -2.53, z: -1.89, height: 0.92, width: 0.51, depth: 0.57, yaw: Math.PI });
  prop(root, 'living/chair.glb', { x: 2.86, z: -1.05, height: 0.91, width: 0.50, depth: 0.55, yaw: Math.PI });
  prop(root, 'living/cooler.glb', { x: -3.60, z: -0.84, height: 1.34, width: 0.40, depth: 0.38 });
  prop(root, 'modern_arm_chair_01/model.gltf', { x: -3.24, z: 0.95, height: 0.89, yaw: Math.PI * 0.51 });
  prop(root, 'coffee_table_round_01/model.gltf', { x: -3.20, z: 1.72, height: 0.44, width: 0.53, depth: 0.54 });
  prop(root, 'parcel.glb', { x: -3.20, y: 0.445, z: 1.72, height: 0.16, yaw: 0.4 });
  prop(root, 'parcel.glb', { x: 2.96, y: 0.812, z: -1.78, height: 0.24, yaw: -0.33 });
  prop(root, 'parcel.glb', { x: -0.73, y: 0.82, z: -2.62, height: 0.20, yaw: 0.18 });
  box(root, -0.15, 0.827, -2.45, 0.74, 0.017, 0.41, '#324f4c');
  box(root, 0.15, 0.862, -2.51, 0.11, 0.06, 0.21, '#dcb568');
  prop(root, 'plant.glb', { x: -3.21, y: 0.812, z: -2.67, height: 0.31 });
  prop(root, 'plant.glb', { x: 3.52, y: 0.812, z: -1.89, height: 0.33, yaw: 0.9 });
  const monitor = box(root, -2.53, 1.18, -2.73, 0.68, 0.43, 0.07, metal);
  monitor.rotation.x = -0.06;
  const motion = studioMotion(root, { box, prop, texture, metal, warm, glass });
  const monitorScreen = motion.display;
  const screen = new T.MeshStandardMaterial({ map: monitorScreen, emissiveMap: monitorScreen,
    emissive: '#b3f2e2', emissiveIntensity: 0.73 });
  box(root, -2.53, 1.18, -2.686, 0.61, 0.35, 0.020, screen).rotation.x = -0.06;
  box(root, -2.53, 0.91, -2.72, 0.058, 0.14, 0.054, metal);
  box(root, -2.53, 0.835, -2.70, 0.38, 0.031, 0.26, metal);
  box(root, -2.54, 0.832, -2.36, 0.48, 0.021, 0.15, '#536b68');
  box(root, 2.95, 1.11, -1.99, 0.54, 0.33, 0.065, metal);
  box(root, 2.95, 1.11, -1.95, 0.48, 0.27, 0.015, screen);
  box(root, 2.93, 0.84, -1.51, 0.39, 0.023, 0.12, metal);
  for (const x of [-2.82, -0.69, 1.56]) {
    round(root, new T.CylinderGeometry(0.018, 0.018, 0.40, 8), metal, x, 2.97, -2.03);
    round(root, new T.ConeGeometry(0.24, 0.24, 18), metal, x, 2.72, -2.03);
    round(root, new T.CylinderGeometry(0.21, 0.22, 0.035, 18), warm, x, 2.59, -2.03);
  }
  const taskLight = new T.PointLight('#ffdfb4', 14, 6);
  taskLight.position.set(-0.91, 2.52, -1.60);
  root.add(taskLight);
  const edge = new T.PointLight('#90d5dc', 7, 5.6);
  edge.position.set(2.10, 1.99, 2.40);
  root.add(edge);

  const packages = [];
  for (let i = 0; i < 12; i++) {
    packages.push(box(root, 1.02 + (i % 4) * 0.27, 0.30 + Math.floor(i / 4) * 0.47, -2.46,
      0.21, 0.19, 0.28, new T.MeshStandardMaterial({ color: '#b58b59' })));
  }
  const ready = Array.from({ length: 3 }, (_, i) =>
    prop(root, 'parcel.glb', { x: 2.61 + i * 0.25, y: 0.817 + i * 0.016, z: -1.67, height: 0.18, yaw: 0.11 * i }));
  const streetParcel = prop(root, 'parcel.glb', { x: 0.77, y: -0.2, z: 4.08, height: 0.29, yaw: 0.2 });
  streetParcel.visible = false;

  box(annex, 6.46, -0.18, 0.42, 4.53, 0.33, 5.47, concrete);
  box(annex, 6.45, 1.55, -2.34, 4.54, 3.1, 0.16, brick);
  box(annex, 6.47, 2.37, -2.235, 3.21, 0.07, 0.065, cyan);
  prop(annex, 'wooden_table_02/model.gltf', { x: 6.97, z: -1.62, width: 2.60, height: 0.83, depth: 0.85 });
  prop(annex, 'wooden_bookshelf_worn/model.gltf', { x: 4.99, z: -1.75, width: 0.71, height: 1.74, depth: 0.63 });
  box(annex, 6.93, 1.14, -1.91, 0.77, 0.47, 0.08, metal);
  box(annex, 6.93, 1.14, -1.859, 0.67, 0.37, 0.016, screen);
  prop(annex, 'parcel.glb', { x: 7.63, y: 0.85, z: -1.58, height: 0.24 });
  prop(annex, 'wooden_table_02/model.gltf', { x: 8.02, z: -0.93, width: 0.87, height: 0.81, depth: 0.54 });
  prop(annex, 'parcel.glb', { x: 8.14, z: -0.97, y: 0.82, height: 0.20 });

  const visitor = rig(root, 'living/commuter2.glb', founderClips, 1.67, '#de8b65');
  const walker = rig(root, 'living/director.glb', founderClips, 1.76, '#487782');
  const courier = rig(root, 'living/operations.glb', founderClips, 1.68, '#778eb6');
  pending.push(visitor.root.ready, walker.root.ready, courier.root.ready);
  const taxi = prop(root, 'taxi.glb', { x: -8, y: -0.28, z: 6.65, height: 1.17, yaw: Math.PI / 2, shadow: false });
  const van = prop(root, 'carrier.glb', { x: -8, y: -0.28, z: 5.28, height: 1.57, yaw: Math.PI / 2, shadow: false });
  van.visible = false;
  courier.root.visible = false;
  let previous, trafficAge = 1, visitAge = 0, serviceAge = 0, event = '';
  let packed = 0, deliveryQueued = false, visitPending = false, visiting = false, customerSupport = false;
  let supportPath = false;
  const courierHand = new T.Vector3();
  const colors = Object.fromEntries(Object.entries(products).map(([id, product]) => [id, new T.Color(product.color)]));

  function update(state) {
    motion.update(state);
    const assisting = state.workers.some(worker => worker.active?.kind === 'care');
    if (assisting && !customerSupport) visitPending = true;
    customerSupport = assisting;
    const stock = Object.keys(products).flatMap(id => Array(Math.min(24, Math.max(0, stockOf(state, id)))).fill(id));
    packed = state.orders.filter(order => order.packed).length;
    if (state.venue === 'commerce' && state.orders.length > (previous?.orders ?? 0)) visitPending = true;
    const activeDispatch = state.venue === 'commerce' && state.dispatchOrder;
    if (activeDispatch && event !== 'pickup') service('pickup');
    else if (!activeDispatch && event === 'pickup') service('departure');
    if (!activeDispatch && state.venue === 'commerce' && state.workers.some(worker => worker.active?.kind === 'ship')) {
      if (!event) service('delivery');
    }
    if (previous?.venue === 'commerce' && state.venue === 'commerce' && stock.length > previous.units) {
      if (event === 'pickup') deliveryQueued = true;
      else service('delivery');
    }
    previous = { venue: state.venue, units: stock.length, orders: state.orders.length };
    packages.forEach((item, i) => {
      item.visible = i < stock.length;
      if (item.visible) item.material.color.copy(colors[stock[i]]);
    });
    ready.forEach((item, i) => { item.visible = i < packed - Number(Boolean(activeDispatch)); });
    annex.visible = state.office && state.venue === 'commerce';
  }
  function service(kind) {
    event = kind;
    serviceAge = 0;
    van.visible = true;
    courier.root.visible = true;
  }
  function animate(dt, daylight, speed = 1, position, action) {
    const time = dt * speed;
    trafficAge += time;
    visitAge += time;
    taxi.position.x = -9 + (trafficAge * 2.55 % 18);
    walker.root.position.set(8 - (trafficAge * 1.12 % 16), -0.212, 4.42);
    walker.root.rotation.y = -Math.PI / 2;
    walker.update(time, 'walk');

    if (visitAge > 18) {
      visitAge = 0;
      visiting = visitPending;
      supportPath = visiting && customerSupport;
      visitPending = false;
    }
    const storefrontProgress = visiting ? Math.max(0, Math.min(1, (visitAge - 5) / 2.3, (13 - visitAge) / 2.3)) : 0;
    const visitorX = visiting ? (visitAge < 5 ? -8 + 1.61 * visitAge : visitAge > 13 ? 0.05 + 1.61 * (visitAge - 13) : 0.05)
      : -8 + visitAge * 0.89;
    const visitorY = -0.21 + T.MathUtils.smoothstep(storefrontProgress, 0.18, 0.38) * 0.237;
    const approachDesk = supportPath ? T.MathUtils.smoothstep(storefrontProgress, 0.56, 1) : 0;
    visitor.root.position.set(visitorX + approachDesk * 2.25, visitorY,
      3.94 - storefrontProgress * 2.66 - approachDesk * 1.63);
    visitor.root.rotation.y = approachDesk > 0.11 ? (visitAge <= 10.7 ? 2.34 : -0.78)
      : storefrontProgress > 0 ? (visitAge < 10.7 ? Math.PI : 0) : Math.PI / 2;
    motion.animate(dt, position, visiting && Math.abs(visitor.root.position.z - 2.88) < 1.36, action === 'pack');
    const conversing = visiting && visitAge > 7.3 && visitAge < 10.7;
    visitor.update(time, conversing ? 'idle' : 'walk', conversing ? 'talk' : '');

    if (event) {
      serviceAge += dt;
      const arrived = carrierReady();
      const live = event === 'pickup';
      const leaving = event === 'departure';
      const stop = leaving ? 1 : T.MathUtils.smoothstep(serviceAge, 0, 2.2);
      const depart = leaving ? T.MathUtils.smoothstep(serviceAge, 1.7, 4.6)
        : live ? 0 : T.MathUtils.smoothstep(serviceAge, 7.4, 11);
      van.position.x = -9 + stop * 9 + depart * 9;
      const out = T.MathUtils.smoothstep(serviceAge, 2.1, 4.0);
      const back = T.MathUtils.smoothstep(serviceAge, leaving ? 0.5 : 5.9, leaving ? 2.0 : 7.6);
      const crossing = leaving ? 1 - back : live ? out : out * (1 - back);
      courier.root.visible = leaving ? serviceAge < 2 : serviceAge > 2.1 && (live || serviceAge < 7.6);
      courier.root.position.set(0.81, -0.22, 4.94 - crossing * 1.22);
      courier.root.rotation.y = leaving || (!live && serviceAge > 6) ? 0 : Math.PI;
      courier.update(dt, leaving && serviceAge < 0.5 ? 'work' : arrived ? 'idle' : 'walk',
        leaving || event === 'delivery' ? 'carry' : arrived ? 'talk' : '');
      streetParcel.visible = (leaving || event === 'delivery') && courier.root.visible && courier.parcelPosition(courierHand);
      if (streetParcel.visible) {
        streetParcel.position.copy(courierHand);
        streetParcel.position.y -= 0.07;
      }
      if ((!live && serviceAge > (leaving ? 4.6 : 11))) {
        event = '';
        van.visible = false;
        streetParcel.visible = false;
        if (deliveryQueued) { deliveryQueued = false; service('delivery'); }
      }
    }
    bayRing.visible = carrierReady();
    bayRing.material.opacity = 0.74 + Math.sin(serviceAge * 4.7) * 0.24;
    signal.emissiveIntensity = event === 'pickup' ? (carrierReady() ? 1.6 : 0.8 + Math.sin(serviceAge * 9) * 0.55) : 0.25;
    signal.color.set(carrierReady() ? '#91dcb2' : '#f1a84c');
    signal.emissive.copy(signal.color);
    cyan.emissiveIntensity = 0.30 + (1 - daylight) * 0.88;
    signMaterial.emissiveIntensity = 0.35 + (1 - daylight) * 0.72;
    taskLight.intensity = 12 + (1 - daylight) * 22;
    exteriorLamp.intensity = 4 + (1 - daylight) * 18;
    edge.intensity = 5 + (1 - daylight) * 14;
    warm.emissiveIntensity = 0.45 + (1 - daylight) * 0.9;
  }

  function carrierReady() { return event === 'pickup' && serviceAge >= 4; }

  batchFixtures(root);
  batchFixtures(annex);
  return { root, annex, animate, update, carrierReady, ready: Promise.all(pending) };
}
