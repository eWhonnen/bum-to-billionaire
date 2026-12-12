import * as T from 'three';

export function studioMotion(root, { box, prop, texture, metal, warm, glass }) {
  const doors = [-1, 1].map(side => {
    const panel = new T.Group();
    root.add(panel);
    panel.position.set(side * 0.47, 0, 2.88);
    box(panel, 0, 1.01, 0, 0.89, 2.02, 0.042, glass);
    for (const x of [-0.44, 0.44]) box(panel, x, 1.01, 0.004, 0.04, 2.02, 0.067, metal);
    box(panel, 0, 1.05, 0.037, 0.84, 0.085, 0.031, '#9dd3c6');
    box(panel, 0, 0.043, 0.004, 0.88, 0.08, 0.066, metal);
    return panel;
  });
  box(root, 0, 2.06, 2.88, 2.34, 0.19, 0.18, metal);
  box(root, 0, 2.02, 2.96, 1.54, 0.041, 0.033, warm);
  for (const side of [-1, 1]) box(root, side * 0.96, 1.02, 2.88, 0.10, 2.04, 0.13, metal);

  prop(root, 'living/conveyor.glb', { x: -0.39, y: 0.77, z: -2.57, width: 1.37, height: 0.16, depth: 0.48 });
  const boxOnBelt = prop(root, 'parcel.glb', { x: -0.96, y: 0.94, z: -2.56, height: 0.21 });
  boxOnBelt.visible = false;
  const inspection = new T.MeshStandardMaterial({ color: '#86e5bc', emissive: '#38bf9b', emissiveIntensity: 0.18 });
  box(root, 0.05, 1.09, -2.66, 0.026, 0.27, 0.036, metal);
  box(root, 0.05, 1.22, -2.56, 0.17, 0.052, 0.24, metal);
  box(root, 0.05, 1.19, -2.56, 0.12, 0.014, 0.11, inspection);
  prop(root, 'living/printer.glb', { x: -1.12, y: 0.81, z: -2.69, height: 0.20, width: 0.29 });

  let terminal;
  const display = texture(512, 256, ctx => { terminal = ctx; });
  let orderKey = '', packed = 0, shipping = false, packing = false, cycle = 0, open = 0;
  function renderDisplay(orders, staff, shipped) {
    const ctx = terminal;
    ctx.fillStyle = '#102334'; ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#53d4ba'; ctx.fillRect(0, 0, 512, 38);
    ctx.fillStyle = '#0d2637'; ctx.font = '800 23px sans-serif'; ctx.fillText('FIRST MILE  /  OPERATIONS', 16, 27);
    const sections = [['OPEN', orders], ['PACKED', packed], ['SHIPPED', shipped]];
    sections.forEach(([label, number], i) => {
      const x = 17 + i * 164;
      ctx.fillStyle = '#1f414e'; ctx.fillRect(x, 58, 149, 96);
      ctx.fillStyle = '#98cbbb'; ctx.font = '700 18px sans-serif'; ctx.fillText(label, x + 10, 82);
      ctx.fillStyle = '#e5eee0'; ctx.font = '900 43px sans-serif'; ctx.fillText(number, x + 10, 133);
    });
    ctx.fillStyle = '#a1c3c8'; ctx.font = '700 19px sans-serif'; ctx.fillText(staff ? 'TEAM ON TASK' : 'MANUAL FULFILLMENT', 18, 211);
    ctx.fillStyle = staff ? '#66e0a6' : '#ffc67d'; ctx.beginPath(); ctx.arc(464, 204, 9, 0, 7); ctx.fill();
    display.needsUpdate = true;
  }

  function update(state) {
    packed = state.orders.filter(order => order.packed).length;
    shipping = Boolean(state.dispatchOrder || state.workers.some(worker => worker.active?.kind === 'ship'));
    packing = state.workers.some(worker => worker.active?.kind === 'pack');
    const staff = state.workers.filter(worker => worker.active).length;
    const key = [state.orders.length, packed, staff, state.shipped].join(':');
    if (key !== orderKey) {
      orderKey = key;
      renderDisplay(state.orders.length, staff, state.shipped);
    }
  }

  function animate(dt, position, visitorInDoor, ownerPacking) {
    const near = position && Math.abs(position.x) < 1.30 && Math.abs(position.z - 2.88) < 1.17;
    open += ((near || visitorInDoor || shipping ? 1 : 0) - open) * (1 - Math.exp(-dt * 8));
    for (let i = 0; i < doors.length; i++) doors[i].position.x = (i ? 1 : -1) * (0.47 + open * 0.87);
    if (packing || ownerPacking) cycle += dt;
    else cycle = 0;
    boxOnBelt.visible = packing || ownerPacking;
    boxOnBelt.position.x = -0.98 + (cycle % 2.9) / 2.9 * 1.12;
    inspection.emissiveIntensity = boxOnBelt.visible ? 0.75 + Math.sin(cycle * 10) * 0.48 : 0.18;
  }

  renderDisplay(0, 0, 0);
  return { display, update, animate };
}
