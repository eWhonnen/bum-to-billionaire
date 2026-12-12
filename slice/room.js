import { teamScene } from './team-scene.js';
import { agencyBlocks, agencyStations, buildAgency } from './agency-room.js';
import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { media, placeModel, rig } from './assets.js';
import { buildStorefront, founderClips, storefrontBlocks } from './storefront.js';
import { createCharacter } from './character.js';
import { walkPath } from './navigation.js';

export const stations = [
  { id: 'laptop', name: 'Laptop', x: -2.53, z: -1.93, prop: [-2.53, 0.85, -2.57, 1.72, 1.3, 0.84] },
  { id: 'pack', name: 'Packing desk', x: -0.45, z: -1.92, prop: [-0.33, 0.55, -2.58, 1.77, 1.1, 0.85] },
  { id: 'dock', name: 'Loading bay', x: 0.64, z: 3.32, prop: [0.56, 0.03, 3.35, 1.54, 0.31, 0.80] },
  { id: 'storage', name: 'Shipping shelf', x: 1.34, z: -1.86, prop: [1.43, 0.83, -2.59, 1.1, 1.68, 0.65] },
];

export const officeDesk = { id: 'officeLaptop', name: 'Office computer', x: 6.95, z: -0.85,
    prop: [6.95, 0.77, -1.61, 2.65, 1.5, 0.99] };

export function createRoom(canvas, onFrame, onArrival, onWorker) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.4));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color('#151d24');
  scene.environmentIntensity = 0.42;
  scene.environmentRotation.y = 0.72;
  const pmrem = new T.PMREMGenerator(renderer);
  new HDRLoader().loadAsync(media('living/harbor-light.hdr')).then(map => {
    scene.environment = pmrem.fromEquirectangular(map).texture;
    map.dispose();
    pmrem.dispose();
  }).catch(error => {
    pmrem.dispose();
    console.error('Unable to load harbor lighting', error);
  });
  const camera = new T.OrthographicCamera();


  const materials = new Map();
  const cube = new T.BoxGeometry(1, 1, 1);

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

  function chair(host, x, z) {
    const parent = new T.Group();
    host.add(parent);
    parent.position.set(x, 0, z);
    box(parent, 0, 0.47, 0, 0.48, 0.08, 0.47, '#57655d');
    box(parent, 0, 0.71, 0.21, 0.46, 0.44, 0.068, '#65766d');
    for (const dx of [-0.19, 0.19]) {
      for (const dz of [-0.18, 0.18]) box(parent, dx, 0.22, dz, 0.049, 0.44, 0.049, '#676057');
    }
    return parent;
  }
  const storefront = buildStorefront({ box, round, texture });
  const officeRoom = storefront.annex;
  scene.add(storefront.root);
  const agency = buildAgency(box, round, chair, texture);
  scene.add(agency.root);
  agency.root.visible = false;
  let venue = '';
  const commerceStations = [...stations, officeDesk];
  const activeStations = () => venue === 'agency' ? agencyStations : officeRoom.visible ? commerceStations : stations;
  const character = new T.Group();
  character.position.set(-0.45, 0.027, 1.0);
  scene.add(character);
  const fallback = createCharacter(round, box);
  character.add(fallback.root);
  const founder = rig(character, 'living/operations.glb', founderClips, 1.73, '#d8b276');
  founder.root.ready.then(loaded => {
    if (loaded) fallback.root.visible = false;
    renderer.shadowMap.needsUpdate = true;
  });
  storefront.ready.then(() => { renderer.shadowMap.needsUpdate = true; });
  const carried = placeModel(scene, 'parcel.glb', { height: 0.20 });
  carried.visible = false;
  const hand = new T.Vector3();

  const ambient = new T.HemisphereLight('#ddedf9', '#8d6e58', 1.5);
  scene.add(ambient);
  const sun = new T.DirectionalLight('#ffe0a9', 2.6);
  sun.position.set(-3.1, 8.5, 6.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -10, right: 8, top: 8, bottom: -7, near: 0.5, far: 22 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);

  const marker = round(scene, new T.RingGeometry(0.21, 0.27, 36),
    new T.MeshBasicMaterial({ color: '#f8cd83', side: T.DoubleSide }), 0, 0.049, 0);
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;

  let angle = 0.57, desiredAngle = angle, zoom = 1, desiredZoom = 1;
  const target = new T.Vector3(0, 0.35, -0.25);
  const officeBlocks = [[4.6, 5.38, -2.2, -1.32], [5.55, 8.34, -2.15, -1.10], [7.57, 8.42, -1.11, -0.66]];
  const allBlocks = [...storefrontBlocks, ...officeBlocks];
  function canWalk(x, z) {
    const inside = x > -3.86 && x < 3.86 && z > -2.88 && z < 2.87;
    const extension = officeRoom.visible && x >= 3.86 && x < 8.46 && z > -2.06 && z < 2.87;
    const storefrontEntrance = venue !== 'agency' && Math.abs(x) < 1.12 && z >= 2.87 && z < 3.60;
    return (inside || extension || storefrontEntrance) && !(venue === 'agency' ? agencyBlocks : allBlocks).some(([left, right, back, front]) =>
      x > left - 0.14 && x < right + 0.14 && z > back - 0.14 && z < front + 0.14);
  }
  const team = teamScene(storefront.root, canWalk);
  let baseSpan = 9;
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const aspect = width / height;
    baseSpan = Math.max(11.8, 10.3 / aspect);
    Object.assign(camera, { left: -baseSpan * aspect / 2, right: baseSpan * aspect / 2,
      top: baseSpan / 2, bottom: -baseSpan / 2, near: 0.1, far: 60 });
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  new ResizeObserver(resize).observe(canvas);

  const input = { x: 0, y: 0, sprint: false };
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
  let daylight = 0.55, speedMode = 1, cinematic = true, panelVisible = false;
  let shadowTime = 0, parcelInHand = false, feature;
  const shots = {
    ship: { x: 0.56, z: 2.56, zoom: 1.17, seconds: 1.75 },
    hire: { x: 0, z: 1.88, zoom: 1.17, seconds: 1.9 },
    lease: { x: 4.18, z: 0.24, zoom: 1.09, seconds: 2.30 },
    close: { x: 0.10, z: -0.82, zoom: 1.19, seconds: 1.75 },
  };
  function spotlight(name) {
    if (!shots[name] || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    feature = { ...shots[name], age: 0 };
  }
  const nightSky = new T.Color('#142231');
  const daySky = new T.Color('#4d6e76');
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
    ship: [0.64, 3.32, 0],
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
    if (feature && !panelVisible) {
      feature.age += seconds;
      if (feature.age >= feature.seconds) feature = undefined;
    }
    const shot = panelVisible ? undefined : feature;
    zoom += ((shot ? Math.max(desiredZoom, shot.zoom) : desiredZoom) - zoom) * ease * 0.48;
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
    const pace = input.sprint && !waypoints.length && !parcelInHand ? 3.7 : 2.7;
    velocity.x += (x * pace - velocity.x) * ease;
    velocity.y += (z * pace - velocity.y) * ease;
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
    if (fallback.root.visible) fallback.pose(seconds, now, speed, action, actionLeft);
    position.y = venue !== 'agency' ? 0.027 - T.MathUtils.smoothstep(position.z, 2.9, 3.6) * 0.14 : 0.027;
    const posture = { laptop: 'typing', pack: 'pack', ship: 'handoff', sign: 'equipment', greet: 'talk' }[action]
      ?? (parcelInHand ? 'carry' : '');
    const clip = action === 'greet' ? 'cheer' : action === 'pack' || action === 'ship' ? 'work'
      : speed > 0.15 ? (pace > 3 && speed > 2.9 ? 'run' : 'walk') : 'idle';
    founder.update(seconds, clip, posture);
    carried.visible = (parcelInHand || action === 'pack' || action === 'ship') && founder.parcelPosition(hand);
    if (carried.visible) {
      carried.position.copy(hand);
      carried.position.y -= 0.09;
      carried.rotation.y = character.rotation.y;
    }
    shadowTime += seconds;
    if (shadowTime > (action || speed > 0.04 ? 0.085 : 0.25) && (action || speed > 0.04 || speedMode > 0)) {
      renderer.shadowMap.needsUpdate = true;
      shadowTime = 0;
    }
    const focus = shot ? shot.x : officeRoom.visible && position.x > 3.65 ? 5.45 : (zoom - 1) * position.x * 1.25;
    target.x += (focus - target.x) * ease * 0.55;
    const zCenter = shot?.z ?? (venue === 'agency' ? -0.18 : parcelInHand && position.z > 1.6 ? 2.22 : 1.02);
    target.z += ((zoom - 1) * position.z * 0.95 + zCenter - target.z) * ease * 0.55;
    const heading = angle + (cinematic ? Math.sin(now / 3500) * 0.071 : 0);
    camera.position.set(target.x + Math.sin(heading) * 12, 10.9, target.z + Math.cos(heading) * 12);
    target.y = venue === 'agency' ? 0.45 : 0.95;
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const available = activeStations();
    if (agency.root.visible) agency.animate(seconds, now);
    else {
      storefront.animate(seconds, daylight, speedMode, position, action);
      team.animate(seconds);
    }
    const near = available.find(item => Math.hypot(item.x - position.x, item.z - position.z) <= 0.64);
    marker.visible = Boolean(near) && !action;
    if (near) marker.position.set(near.x, 0.051, near.z);
    onFrame(action ? undefined : near, available.map(station => {
      projected.set(station.x, 0.1, station.z).project(camera);
      return { station, x: (projected.x + 1) * 50, y: (1 - projected.y) * 50 };
    }), seconds, Boolean(action), speed > 0.45, venue !== 'agency' && position.z > 2.6);
    renderer.render(scene, camera);
  }
  function update(state) {
    const officeVisible = state.office && state.venue === 'commerce';
    if (officeRoom.visible !== officeVisible || venue !== state.venue) renderer.shadowMap.needsUpdate = true;
    if (venue !== state.venue) {
      feature = undefined;
      cancelWalk();
      clearAction();
      velocity.set(0, 0);
      character.position.set(-0.45, 0.027, 1);
    }
    venue = state.venue;
    parcelInHand = venue === 'commerce' && Boolean(state.dispatchOrder);
    storefront.root.visible = venue !== 'agency';
    agency.root.visible = venue === 'agency';
    agency.update(state);
    officeRoom.visible = officeVisible;
    storefront.update(state);
    team.update(state);
    if (!officeVisible && character.position.x > 3.86) character.position.set(-0.45, 0.027, 1.0);
    daylight = Math.max(0, Math.sin((state.minute - 290) / 930 * Math.PI));
    ambient.intensity = 0.64 + daylight * 0.76;
    sun.intensity = 0.28 + daylight * 2.33;
    sun.color.set(daylight < 0.2 ? '#9cb8e2' : '#ffe0b2');
    scene.environmentIntensity = 0.26 + daylight * 0.24;
    scene.background.copy(nightSky).lerp(daySky, daylight * 0.59);
    renderer.toneMappingExposure = 1.10;

  }

  requestAnimationFrame(loop);
  return {
    input,
    cancelWalk, animate, clearAction, update, spotlight,
    setPresentation(title, speed, panel) { cinematic = title; speedMode = speed; panelVisible = panel; },
    rotate(delta) { desiredAngle = T.MathUtils.clamp(desiredAngle + delta, 0.12, 1.17); },
    zoom(delta) { desiredZoom = T.MathUtils.clamp(desiredZoom + delta, 0.84, 1.57); },
    carrierReady: () => storefront.carrierReady(),
    goTo(station) { walkTo(station.x, station.z, station); },
    pick(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2((clientX - rect.left) / rect.width * 2 - 1,
        1 - (clientY - rect.top) / rect.height * 2), camera);
      const proxies = [...hits.keys()].filter(hit => activeStations().includes(hits.get(hit)));
      const first = ray.intersectObjects(proxies, false)[0];
      const employee = venue === 'commerce' ? team.pick(ray.ray, first?.distance ?? Infinity) : undefined;
      if (employee) { onWorker(employee); return; }
      if (first) {
        const station = hits.get(first.object);
        walkTo(station.x, station.z, station);
      } else if (ray.ray.intersectPlane(floor, point)) walkTo(point.x, point.z);
    },
  };
}
