import * as T from 'three';

export function createCharacter(round, box) {
  const root = new T.Group();
  const body = new T.Group();
  root.add(body);
  const skin = '#b98161', dark = '#323a46', shirt = '#43726d';
  const joint = (parent, x, y, z) => {
    const group = new T.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  };
  function oval(parent, x, y, z, w, h, d, color) {
    const mesh = round(parent, new T.SphereGeometry(1, 14, 10), color, x, y, z);
    mesh.scale.set(w, h, d);
    return mesh;
  }
  function limb(parent, length, top, bottom, color) {
    round(parent, new T.CylinderGeometry(top, bottom, length, 12), color, 0, -length / 2, 0);
    oval(parent, 0, 0, 0, top, top, top, color);
  }

  const pelvis = joint(body, 0, 0.89, 0);
  oval(pelvis, 0, 0, 0, 0.155, 0.135, 0.105, dark);
  const torso = joint(pelvis, 0, 0.05, 0);
  oval(torso, 0, 0.17, 0, 0.18, 0.26, 0.104, shirt);
  box(torso, 0.08, 0.21, 0.096, 0.066, 0.067, 0.012, '#59857c');
  oval(torso, 0, 0.375, 0.008, 0.071, 0.041, 0.072, '#2b5451');
  round(torso, new T.CylinderGeometry(0.048, 0.052, 0.10, 12), skin, 0, 0.405, 0.012);
  const head = joint(torso, 0, 0.53, 0.01);
  oval(head, 0, 0.014, 0, 0.102, 0.131, 0.104, skin);
  oval(head, 0, -0.053, 0.021, 0.082, 0.071, 0.081, skin);
  oval(head, 0, 0.038, -0.035, 0.103, 0.112, 0.082, '#312821');
  oval(head, -0.019, 0.111, 0.007, 0.102, 0.048, 0.102, '#382c24').rotation.z = -0.12;
  oval(head, 0, -0.009, 0.099, 0.019, 0.035, 0.028, skin);
  oval(head, 0, -0.053, 0.101, 0.029, 0.006, 0.005, '#77483e');
  for (const side of [-1, 1]) {
    oval(head, side * 0.102, -0.012, -0.003, 0.018, 0.033, 0.022, skin);
    oval(head, side * 0.042, 0.025, 0.095, 0.019, 0.008, 0.008, '#e1d5c6');
    oval(head, side * 0.042, 0.025, 0.102, 0.008, 0.008, 0.004, '#352a24');
    oval(head, side * 0.044, 0.045, 0.096, 0.024, 0.005, 0.005, '#413027');
  }

  const arms = [], legs = [];
  for (const side of [-1, 1]) {
    const shoulder = joint(torso, side * 0.159, 0.282, 0);
    limb(shoulder, 0.278, 0.067, 0.044, shirt);
    const elbow = joint(shoulder, 0, -0.27, 0);
    limb(elbow, 0.218, 0.045, 0.03, skin);
    oval(elbow, 0, -0.246, 0.009, 0.036, 0.065, 0.025, skin);
    const hip = joint(pelvis, side * 0.087, -0.04, 0);
    limb(hip, 0.403, 0.076, 0.058, dark);
    const knee = joint(hip, 0, -0.403, 0);
    limb(knee, 0.367, 0.055, 0.039, dark);
    const foot = joint(knee, 0, -0.37, 0);
    oval(foot, 0, -0.017, 0.047, 0.062, 0.05, 0.119, '#c6c4ae');
    oval(foot, 0, -0.052, 0.047, 0.064, 0.02, 0.123, '#e0d8c2');
    arms.push([shoulder, elbow]);
    legs.push([hip, knee, foot]);
  }

  const sandwich = box(arms[1][1], 0.006, -0.25, 0.042, 0.084, 0.038, 0.065, '#d9aa65');
  box(sandwich, 0, 0, 0, 1.03, 0.25, 1.05, '#719456');
  const boxInHands = new T.Group();
  torso.add(boxInHands);
  box(boxInHands, 0, -0.09, 0.30, 0.27, 0.16, 0.23, '#af8054');
  box(boxInHands, 0, -0.008, 0.30, 0.062, 0.007, 0.23, '#e1c699');
  box(boxInHands, 0.067, 0.0, 0.32, 0.062, 0.008, 0.10, '#e8ddc0');
  let stride = 0, walk = 0;
  function pose(dt, now, speed, mode, phase) {
    const ease = 1 - Math.exp(-dt * 14);
    const mix = (object, axis, value) => { object[axis] += (value - object[axis]) * ease; };
    stride += dt * (6 + speed * 3.1);
    walk += ((mode ? 0 : Math.min(speed / 2, 1)) - walk) * ease;
    const sitting = mode === 'laptop';
    const sleeping = mode === 'sleep';
    const reach = mode === 'pack' || mode === 'ship';
    const eating = mode === 'meal';
    mix(body.position, 'y', (sleeping ? 0.88 : sitting ? -0.40 : 0) + Math.sin(now * 0.003) * 0.007);
    mix(body.rotation, 'x', sleeping ? -Math.PI / 2 : 0);
    mix(pelvis.position, 'y', 0.89 + Math.abs(Math.sin(stride)) * walk * 0.025);
    mix(torso.rotation, 'x', sitting ? 0.15 : reach ? 0.23 + Math.sin(phase * 7) * 0.08 : walk * 0.075);
    mix(head.rotation, 'x', sitting ? 0.19 : reach ? 0.20 : 0);
    mix(head.rotation, 'y', mode ? 0 : Math.sin(now * 0.0017) * (1 - walk) * 0.14);
    sandwich.visible = eating;
    boxInHands.visible = mode === 'ship' || (mode === 'pack' && phase < 0.62);
    boxInHands.position.y = mode === 'ship' ? Math.sin(phase * 2.7) * 0.13 : 0;
    boxInHands.rotation.x = mode === 'ship' ? 0.16 - phase * 0.26 : -0.20;

    for (let i = 0; i < 2; i++) {
      const swing = Math.sin(stride + i * Math.PI) * walk;
      const [shoulder, elbow] = arms[i];
      const [hip, knee, foot] = legs[i];
      mix(hip.rotation, 'x', sitting ? -1.50 : swing * 0.48);
      mix(knee.rotation, 'x', sitting ? 1.48 : Math.max(0, -swing) * 0.9);
      mix(foot.rotation, 'x', sitting ? 0 : -Math.max(0, -swing) * 0.33);
      mix(shoulder.rotation, 'z', (i ? 1 : -1) * (sitting || reach ? 0.15 : 0.09));
      mix(shoulder.rotation, 'x', sitting ? -0.77 + Math.sin(now / 55 + i) * 0.09
        : reach ? -0.87 + Math.sin(phase * 8 + i) * 0.34 : eating && i ? -0.50 : -swing * 0.43);
      mix(elbow.rotation, 'x', sitting ? -0.72 : reach ? -0.48 : eating && i ? -1.9 + Math.cos(phase * 7) * 0.19 : -0.16 - Math.max(0, swing) * 0.35);
    }
  }
  return { root, pose };
}
