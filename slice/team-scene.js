import * as T from 'three';
import { placeModel, rig } from './assets.js';
import { jobs, scheduled } from './team.js';
import { walkPath } from './navigation.js';

const positions = {
  pack: [[-0.43, -1.88, Math.PI], [7.99, -0.48, Math.PI]],
  dock: [[0.34, 3.27, 0]],
  desk: [[2.86, -1.05, Math.PI]],
};
const standby = [[-2.05, 0.45, 0], [2.16, 0.37, -0.20], [5.83, 1.18, -0.1]];
const exit = [0.08, 3.32, 0];
const clips = { idle: 'Idle', walk: 'Walk', work: 'Interact' };

export function teamScene(root, canWalk) {
  const people = new Map();
  const hand = new T.Vector3();
  const center = new T.Vector3(), hitPoint = new T.Vector3();
  const sphere = new T.Sphere(center, 0.54);
  let visible = true;

  function update(state) {
    visible = state.venue !== 'agency';
    const present = new Set(state.workers.map(worker => worker.id));
    for (const [id, person] of people) {
      if (!present.has(id)) {
        person.actor.root.removeFromParent();
        person.parcel.removeFromParent();
        people.delete(id);
      }
    }

    for (const [index, worker] of state.workers.entries()) {
      let person = people.get(worker.id);
      if (!person) {
        const asset = worker.rank >= 3 ? 'living/director.glb' :
          worker.avatar === 'associate.glb' ? 'living/commuter2.glb' : 'living/operations.glb';
        const actor = rig(root, asset, clips, 1.66 + index * 0.035, worker.color);
        actor.root.position.set(exit[0], -0.10, exit[1]);
        const parcel = placeModel(root, 'parcel.glb', { height: 0.20, shadow: false });
        parcel.visible = false;
        person = { actor, parcel, route: [], target: exit, off: false };
        people.set(worker.id, person);
      }
      person.worker = worker;
      const onShift = scheduled(worker, state.minute) && !state.failed;
      const site = worker.active && jobs[worker.active.kind].station;
      const target = !onShift ? exit : site ? (positions[site][worker.active.bay] ?? positions[site][0]) : standby[index];
      if (target !== person.target || person.off === onShift) {
        person.target = target;
        const { x, z } = person.actor.root.position;
        person.route = walkPath([x, z], target.slice(0, 2), canWalk);
        person.off = !onShift;
      }
      person.actor.root.visible = visible && (onShift || person.route.length > 0);
    }
  }

  function animate(dt) {
    if (!visible) return;
    for (const person of people.values()) {
      const { actor, worker, target, route, parcel } = person;
      if (!actor.root.visible) {
        parcel.visible = false;
        continue;
      }
      const point = route[0];
      const { position } = actor.root;
      let heading = worker.active?.kind === 'care' ? -0.84 : target[2];
      let walking = false;
      if (point) {
        const dx = point[0] - position.x, dz = point[1] - position.z;
        const distance = Math.hypot(dx, dz);
        const step = Math.min(distance, dt * 1.88);
        if (distance > 0.001) {
          position.x += dx * step / distance;
          position.z += dz * step / distance;
          heading = Math.atan2(dx, dz);
          walking = true;
        }
        if (distance - step < 0.04) route.shift();
      }
      const turn = heading - actor.root.rotation.y;
      actor.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 13));
      position.y = 0.027 - T.MathUtils.smoothstep(position.z, 2.9, 3.6) * 0.14;
      const atWork = !walking && !person.off && worker.active;
      const job = worker.active?.kind;
      const posture = walking && job === 'ship' ? 'carry' : atWork
        ? { pack: 'pack', ship: 'handoff', care: 'talk', stock: 'typing', train: 'typing' }[job] : '';
      actor.update(dt, walking ? 'walk' : atWork && ['pack', 'ship'].includes(job) ? 'work' : 'idle', posture);
      parcel.visible = Boolean(!person.off && (worker.active?.kind === 'ship' || (atWork && worker.active.kind === 'pack')) && actor.parcelPosition(hand));
      if (parcel.visible) {
        parcel.position.copy(hand);
        parcel.position.y -= 0.06;
        parcel.rotation.y = actor.root.rotation.y;
      }
      if (person.off && !route.length) actor.root.visible = false;
    }
  }

  function pick(ray, maximumDistance) {
    let selected, distance = maximumDistance;
    for (const [id, { actor }] of people) {
      if (!actor.root.visible) continue;
      center.copy(actor.root.position);
      center.y += 0.83;
      const hit = ray.intersectSphere(sphere, hitPoint);
      if (!hit) continue;
      const depth = ray.origin.distanceTo(hit);
      if (depth < distance) { selected = id; distance = depth; }
    }
    return selected;
  }

  return { animate, update, pick };
}
