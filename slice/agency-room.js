import * as T from 'three';
import { createCharacter } from './character.js';

export const agencyStations = [
  { id: 'agencyDesk', name: 'Listing desk', x: -2.53, z: -1.90, prop: [-2.53, 0.8, -2.55, 1.8, 1.35, 0.88] },
  { id: 'showing', name: 'Showing terrace', x: 2.70, z: -0.74, prop: [2.75, 0.6, -1.58, 1.9, 1.20, 0.82] },
  { id: 'closing', name: 'Closing table', x: 0.02, z: -0.86, prop: [0, 0.58, -1.67, 1.55, 1.19, 0.96] },
];

export const agencyBlocks = [[-3.48, -1.59, -2.99, -2.11], [-0.74, 0.74, -2.17, -1.14], [1.84, 3.75, -2.0, -1.17]];

export function buildAgency(box, round, chair, texture) {
  const root = new T.Group();
  const terrazzo = new T.MeshStandardMaterial({ color: '#ddd6c0', map: texture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#ded3bd';
    ctx.fillRect(0, 0, w, h);
    for (let n = 0; n < 235; n++) {
      ctx.fillStyle = ['#c8ac98', '#ad9f8d', '#f8ecd5', '#9ba5a0'][n % 4];
      ctx.fillRect(n * 67 % w, n * 37 % h, 1 + n % 4, 1 + n % 3);
    }
  }, 5, 4) });
  box(root, 0, -0.16, 0, 8.4, 0.30, 6.35, terrazzo);
  box(root, -4.1, 1.47, 0, 0.17, 2.94, 6.28, '#b0a088');
  box(root, 0, 0.35, -3.12, 8.35, 0.70, 0.19, '#5e7776');
  box(root, 0, 2.80, -3.12, 8.35, 0.18, 0.19, '#566767');
  for (const x of [-4.06, -1.98, 0, 1.98, 4.06]) {
    box(root, x, 1.68, -3.12, 0.12, 2.28, 0.16, '#4f6565');
  }
  const skyline = new T.MeshStandardMaterial({ color: '#bad3d7', emissive: '#7890a2', emissiveIntensity: 0.36 });
  box(root, 0, 1.68, -3.16, 8.17, 2.08, 0.015, skyline);
  for (let i = 0; i < 17; i++) {
    const height = 0.18 + (i * 7 % 12) * 0.073;
    box(root, -3.85 + i * 0.46, 0.71 + height / 2, -3.13, 0.32, height, 0.016, i % 2 ? '#738b8d' : '#829ba0');
  }

  function table(x, z, w, d, color) {
    box(root, x, 0.79, z, w, 0.105, d, color);
    for (const dx of [-w / 2 + 0.11, w / 2 - 0.11]) {
      for (const dz of [-d / 2 + 0.1, d / 2 - 0.1]) {
        box(root, x + dx, 0.38, z + dz, 0.09, 0.76, 0.09, '#454945');
      }
    }
  }
  table(-2.53, -2.57, 1.83, 0.82, '#8b6e53');
  chair(root, -2.53, -1.9);
  box(root, -2.53, 1.13, -2.7, 0.73, 0.42, 0.07, '#26393d');
  box(root, -2.53, 1.14, -2.65, 0.66, 0.36, 0.028, '#8aa9a7');
  box(root, -2.53, 0.86, -2.46, 0.48, 0.026, 0.18, '#394548');
  table(0, -1.67, 1.55, 0.98, '#aa875e');
  box(root, 0.16, 0.852, -1.51, 0.34, 0.02, 0.25, '#e8dfc8').rotation.y = -0.17;
  box(root, -0.16, 0.85, -1.58, 0.023, 0.02, 0.21, '#33534c').rotation.y = 0.4;
  chair(root, 0.12, -2.37).rotation.y = Math.PI;
  box(root, 2.75, 0.011, -1.02, 2.27, 0.035, 2.22, '#738f83');
  for (const x of [2.12, 3.39]) {
    box(root, x, 0.30, -1.60, 0.60, 0.53, 0.69, '#bac9b3');
    box(root, x, 0.68, -1.87, 0.58, 0.58, 0.17, '#95aa96');
  }
  round(root, new T.CylinderGeometry(0.29, 0.25, 0.53, 18), '#6d5847', 2.75, 0.27, -1.56);
  for (const x of [-3.60, 3.58]) {
    round(root, new T.CylinderGeometry(0.19, 0.15, 0.34, 12), '#92694d', x, 0.17, 2.28);
    for (let i = 0; i < 5; i++) {
      const leaf = round(root, new T.SphereGeometry(0.14, 8, 6), i % 2 ? '#587959' : '#749172',
        x + Math.sin(i * 2.4) * 0.16, 0.39 + i * 0.05, 2.28);
      leaf.scale.y = 1.7;
    }
  }
  const model = new T.Group();
  model.position.set(2.75, 0.54, -1.56);
  root.add(model);
  box(model, 0, 0.022, 0, 0.48, 0.04, 0.42, '#86977a');
  const house = box(model, 0, 0.12, 0, 0.27, 0.17, 0.23, '#deccad');
  box(model, 0, 0.21, 0, 0.33, 0.045, 0.29, '#6f554a');
  box(model, 0.055, 0.11, 0.119, 0.08, 0.08, 0.009, '#638a8b');
  const brokerage = new T.Group();
  root.add(brokerage);
  box(brokerage, -4, 1.86, -1.12, 0.06, 0.43, 1.22, '#526364');
  box(brokerage, -3.96, 1.86, -1.12, 0.035, 0.37, 1.14, '#c2a275');
  box(brokerage, -3.938, 1.88, -1.12, 0.009, 0.08, 0.81, '#586761');
  const buyer = createCharacter(round, box, '#976751');
  buyer.root.visible = false;
  root.add(buyer.root);
  let activeBuyer = false;
  return {
    root,
    update(state) {
      brokerage.visible = state.agency.brokerage;
      house.material.color.set({ studio: '#deccad', terrace: '#cbaa90', duplex: '#a8b7a3' }[state.agency.listing] ?? '#deccad');
      const visible = state.agency.stage === 'showing' || state.agency.stage === 'offer';
      if (visible && !activeBuyer) buyer.root.position.set(3.3, 0.028, 2.3);
      activeBuyer = visible;
      buyer.root.visible = visible;
    },
    animate(seconds, now) {
      if (!activeBuyer) return;
      const { position } = buyer.root;
      const dz = Math.max(-1.25 * seconds, -0.89 - position.z);
      position.z += dz;
      buyer.root.rotation.y = Math.PI + (position.z < -0.80 ? -0.88 : 0);
      buyer.pose(seconds, now, Math.abs(dz) / Math.max(seconds, 0.001), '', 0);
    },
  };
}
