import * as T from 'three';

const modes = new Set(['typing', 'pack', 'carry', 'handoff', 'talk', 'equipment']);
const radians = Math.PI * 2;

export function taskPose(root, mesh) {
  const bones = new Map();
  mesh.traverse(node => { if (node.isBone) bones.set(node.name.toLowerCase(), node); });
  const joint = (...names) => names.map(name => bones.get(name.toLowerCase())).find(Boolean);

  const arm = side => [joint(`UpperArm.${side}`), joint(`LowerArm.${side}`), joint(`Wrist.${side}`, `Fist.${side}`, `Hand.${side}`)];
  const leg = side => [joint(`UpperLeg.${side}`), joint(`LowerLeg.${side}`), joint(`Foot.${side}`)];
  const arms = [arm('L'), arm('R')];
  const legs = [leg('L'), leg('R')];
  const saved = new Map();
  const a = new T.Vector3(), b = new T.Vector3(), goal = new T.Vector3(), direction = new T.Vector3();
  const wanted = new T.Vector3(), world = new T.Quaternion(), parent = new T.Quaternion(), delta = new T.Quaternion();
  const baseY = mesh.position.y;
  let current = '', weight = 0, phase = 0, seat = 0;

  function aim(bone, hand, target, amount) {
    if (!bone || !hand) return;
    bone.getWorldPosition(a);
    hand.getWorldPosition(b);
    direction.subVectors(b, a);
    wanted.subVectors(target, a);
    if (direction.lengthSq() < 0.00001 || wanted.lengthSq() < 0.00001) return;
    delta.setFromUnitVectors(direction.normalize(), wanted.normalize());
    bone.getWorldQuaternion(world);
    bone.parent.getWorldQuaternion(parent).invert();
    bone.quaternion.slerp(parent.multiply(delta.multiply(world)), amount);
    bone.updateWorldMatrix(false, true);
  }

  function reach(chain, target, influence) {
    if (!chain.every(Boolean)) return;
    const [upper, lower, end] = chain;
    saved.set(upper, upper.quaternion.clone());
    saved.set(lower, lower.quaternion.clone());
    // A short, bounded IK pass refines the broad pose from the source clip.
    aim(upper, end, target, influence * 0.63);
    aim(lower, end, target, influence * 0.87);
  }

  return {
    restore() {
      for (const [bone, orientation] of saved) bone.quaternion.copy(orientation);
      saved.clear();
    },
    apply(dt, mode) {
      const next = modes.has(mode) ? mode : '';
      if (next && current !== next) { current = next; phase = 0; }
      phase += dt;
      const blend = 1 - Math.exp(-dt * 13);
      weight += ((next ? 1 : 0) - weight) * blend;
      seat += ((next === 'typing' ? 0.37 : 0) - seat) * blend;
      mesh.position.y = baseY - seat;
      if (weight < 0.015 || !current) return;
      mesh.updateWorldMatrix(true, true);
      const swing = Math.sin(phase * radians * 1.35);
      for (const [i, chain] of arms.entries()) {
        const shoulder = chain[0];
        if (!shoulder) continue;
        const side = root.worldToLocal(shoulder.getWorldPosition(a)).x < 0 ? -1 : 1;
        const tap = Math.sin(phase * radians * (i ? 5.3 : 4.1));
        const guides = {
          typing: [side * 0.16, 0.83 + tap * 0.025, 0.43 + tap * 0.025],
          pack: [side * (i ? 0.18 + 0.09 * swing : 0.22), 0.91 + (i ? swing * 0.11 : 0.01), 0.38 + swing * 0.045],
          carry: [side * 0.17, 0.95 + swing * 0.018, 0.40],
          handoff: [side * 0.17, 0.98, 0.49 + Math.sin(Math.min(phase, 1.2) / 1.2 * Math.PI) * 0.16],
          equipment: [side * 0.20, 0.94 + (i ? swing * 0.06 : 0), 0.44],
          talk: [side * (i ? 0.32 : 0.21), i ? 1.19 + swing * 0.13 : 0.77, i ? 0.33 : 0.13],
        };
        goal.set(...guides[current]);
        reach(chain, root.localToWorld(goal), weight);
      }
      if (seat > 0.04) {
        for (const chain of legs) {
          if (!chain[0]) continue;
          const side = root.worldToLocal(chain[0].getWorldPosition(a)).x < 0 ? -1 : 1;
          goal.set(side * 0.12, 0.07, 0.40);
          reach(chain, root.localToWorld(goal), seat / 0.37);
        }
      }
    },
    hands(target) {
      const left = arms[0][2], right = arms[1][2];
      if (!left || !right) return false;
      left.getWorldPosition(target);
      right.getWorldPosition(a);
      target.lerp(a, 0.5);
      return true;
    },
  };
}
