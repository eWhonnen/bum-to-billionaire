import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const loader = new GLTFLoader();
const cache = new Map();
export const media = name => new URL('../media/' + name, import.meta.url).href;
export function model(name) {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(media(name)));
  return cache.get(name);
}

export function placeModel(parent, name, { x = 0, y = 0, z = 0, width, height, depth, yaw = 0, shadow = true } = {}) {
  const root = new T.Group();
  root.position.set(x, y, z);
  root.rotation.y = yaw;
  parent.add(root);
  root.ready = model(name).then(({ scene }) => {
    const item = scene.clone();
    const bounds = new T.Box3().setFromObject(item);
    const size = bounds.getSize(new T.Vector3());
    const center = bounds.getCenter(new T.Vector3());
    const factor = (height ?? size.y) / size.y;
    root.scale.set(width ? width / size.x : factor, factor, depth ? depth / size.z : factor);
    item.position.sub(new T.Vector3(center.x, bounds.min.y, center.z));
    item.traverse(obj => {
      if (!obj.isMesh) return;
      obj.castShadow = shadow;
      obj.receiveShadow = true;
    });
    root.add(item);
  }).catch(error => console.error('Unable to load model', name, error));
  return root;
}

export function rig(parent, asset, modes, height = 1.73, tint) {
  const root = new T.Group();
  parent.add(root);
  let mixer, current, actions, hand;

  root.ready = model(asset).then(({ scene, animations }) => {
    const bounds = new T.Box3().setFromObject(scene);
    const mesh = clone(scene);
    const center = bounds.getCenter(new T.Vector3());
    const size = bounds.getSize(new T.Vector3());
    const uniform = height / size.y;
    mesh.position.set(-center.x * uniform, -bounds.min.y * uniform, -center.z * uniform);
    mesh.scale.setScalar(uniform);
    let renderable = false;
    mesh.traverse(node => {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = true;
      node.frustumCulled = false;
      if (tint && !/head|feet/i.test(node.name)) {
        const recolor = source => {
          const material = source.clone();
          if (material.color && asset === 'associate.glb' && material.name === 'Skin') material.color.set('#805844');
          else if (material.color && !/skin|face|hair|eyes/i.test(material.name)) material.color.lerp(new T.Color(tint), 0.31);
          return material;
        };
        node.material = Array.isArray(node.material) ? node.material.map(recolor) : recolor(node.material);
      }
      renderable = true;
    });
    root.add(mesh);
    mesh.traverse(node => {
      if (node.isBone && /^(hand[._]?r|r[._]?hand|wrist[._]?r|fist[._]?r)$/i.test(node.name)) hand = node;
    });
    mixer = new T.AnimationMixer(mesh);
    actions = Object.fromEntries(Object.entries(modes).map(([mode, suffix]) => {
      const clip = animations.find(item => item.name.split('|').at(-1) === suffix);
      return [mode, clip ? mixer.clipAction(clip) : null];
    }));
    return renderable;
  }).catch(error => {
    console.error('Unable to load character', asset, error);
    return false;
  });
  return {
    root,
    handPosition(target) {
      if (!hand) return false;
      hand.getWorldPosition(target);
      return true;
    },
    update(dt, mode) {
      if (!mixer) return;
      const action = actions[mode] ?? actions.idle;
      if (current !== action) {
        current?.fadeOut(0.16);
        action.reset().fadeIn(0.16).play();
        current = action;
      }
      mixer.update(dt);
    },
  };
}
