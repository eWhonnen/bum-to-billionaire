import { addTransaction } from './economy.js';
import { productId, products, stockOf, occupied, capacity, unitCost } from './catalog.js';

const names = ['Avery Chen', 'Jordan Brooks', 'Samira Patel', 'Theo Reyes', 'Maya Flores', 'Riley Park',
  'Casey Morgan', 'Morgan Bell', 'Noor Hassan', 'Ellis Reed', 'Jules Walker', 'River Okafor'];
const traits = ['Steady', 'Ambitious', 'Methodical', 'Outgoing'];
const roles = ['Associate', 'Specialist', 'Supervisor', 'Manager'];
export const jobs = {
  pack: { label: 'Pack orders', minutes: 49, station: 'pack' },
  ship: { label: 'Dispatch parcels', minutes: 38, station: 'dock' },
  stock: { label: 'Restock organizers', minutes: 35, station: 'desk' },
  care: { label: 'Help customers', minutes: 34, station: 'desk' },
  train: { label: 'Training', minutes: 60, station: 'desk' },
};
export const shifts = { day: [480, 960], late: [840, 1320] };
export const teamSize = state => state.office ? 3 : 1;
export const reserved = (state, id) => state.workers.some(worker => worker.active?.order === id);
export const scheduled = (worker, minute) => minute >= shifts[worker.shift][0] && minute < shifts[worker.shift][1];

export function candidates(state) {
  const cycle = Math.floor((state.day - 1) / 3);
  return roles.map((role, i) => {
    const n = (cycle * 7 + i * 3) % names.length;
    return {
      id: cycle * 4 + i + 1, name: names[n], role, rank: i,
      trait: traits[(cycle + i * 3) % 4], years: [0, 2, 4, 7][i] + cycle % 2,
      avatar: n % 2 ? 'associate.glb' : 'founder.glb', color: ['#d4b68e', '#7eaeaa', '#b86355', '#9c90ca'][n % 4],
      skill: [42, 62, 74, 84][i] + cycle % 6, wage: [900, 1300, 1700, 2300][i],
    };
  });
}

export function workstationLimit(state, job) {
  if (job === 'pack') return state.office ? 2 : 1;
  return 1;
}

export function workerStatus(worker, minute) {
  if (worker.active) return jobs[worker.active.kind].label;
  if (!scheduled(worker, minute)) return 'Off shift';
  if (!worker.queue.length) return 'Needs an assignment';
  return 'Waiting for work or equipment';
}

function pay(state, worker) {
  const due = Math.round(worker.wage * worker.worked / 60);
  if (due) addTransaction(state, 'business', -due, `Payroll · ${worker.name}`, 'operations', 'commerce');
  worker.paid += due;
  worker.worked = 0;
  return due;
}

export function teamAction(state, action, payload = {}) {
  const say = message => { state.lastMessage = message; };
  if (!state.ventures.includes('commerce')) return;
  if (action === 'team-interview' || action === 'team-hire') {
    const candidate = candidates(state).find(item => item.id === payload.id);
    if (!candidate || state.workers.some(worker => worker.id === candidate.id)) return;
    if (action === 'team-interview') {
      if (!state.interviews.includes(candidate.id)) state.interviews.push(candidate.id);
      state.interviews = state.interviews.slice(-12);
      say(`Interview complete · ${candidate.name} requests ${(candidate.wage / 100).toFixed(0)} dollars per hour.`);
      return;
    }
    if (!state.interviews.includes(candidate.id)) { say('Interview this candidate first.'); return; }
    if (state.workers.length >= teamSize(state)) { say('No free employee space. Lease the annex to hire more.'); return; }
    if (state.business < candidate.wage * 3) { say('Keep at least three hours of wages in business cash before hiring.'); return; }
    state.workers.push({ ...candidate, morale: 76, xp: 0, completed: 0, paid: 0, worked: 0,
      shift: 'day', queue: [], active: null, lowDays: 0 });
    say(`${candidate.name} joined First Mile. Assign a task from Team.`);
    return;
  }
  const index = state.workers.findIndex(worker => worker.id === payload.id);
  if (index < 0) return;
  const worker = state.workers[index];
  switch (action) {
    case 'team-assign': {
      if (!Object.hasOwn(jobs, payload.kind) || payload.kind === 'train') return;
      if (payload.kind === 'stock' && worker.rank < 2) { say('Restocking requires a supervisor or manager.'); return; }
      const existing = worker.queue.find(item => item.kind === payload.kind);
      if (existing) { existing.repeat = Boolean(payload.repeat); }
      else worker.queue.push({ kind: payload.kind, repeat: Boolean(payload.repeat) });
      say(`Assignment saved for ${worker.name}.`);
      break;
    }
    case 'team-priority': {
      const task = worker.queue.findIndex(item => item.kind === payload.kind);
      if (task > 0) worker.queue.unshift(worker.queue.splice(task, 1)[0]);
      break;
    }
    case 'team-remove':
      worker.queue = worker.queue.filter(item => item.kind !== payload.kind);
      break;
    case 'team-clear':
      worker.queue = [];
      worker.active = null;
      break;
    case 'team-auto':
      if (worker.rank < 2) { say('Automatic assignment requires a supervisor or manager.'); return; }
      worker.queue = (worker.rank === 3 ? ['ship', 'pack', 'stock', 'care'] : ['ship', 'pack', 'care'])
        .map(kind => ({ kind, repeat: true }));
      if (worker.rank === 3) {
        const unassigned = state.workers.filter(other => other.id !== worker.id && !other.active && !other.queue.length);
        for (let i = 0; i < unassigned.length; i++) {
          unassigned[i].queue = (i % 2 ? ['ship', 'care'] : ['pack', 'ship']).map(kind => ({ kind, repeat: true }));
        }
      }
      say(worker.rank === 3 ? `${worker.name} will run fulfillment and brief unassigned staff.`
        : `${worker.name} will handle available work in priority order.`);
      break;
    case 'team-shift':
      if (!Object.hasOwn(shifts, payload.shift) || worker.shift === payload.shift) return;
      if (worker.worked) { say('Change schedules after this shift is paid.'); return; }
      worker.shift = payload.shift;
      worker.active = null;
      break;
    case 'team-train':
      if (worker.active || worker.queue.some(item => item.kind === 'train') || worker.skill >= 100) {
        say('Training requires an idle employee with room to improve.'); return;
      }
      if (state.business < 1800) { say('Insufficient business funds for training.'); return; }
      addTransaction(state, 'business', -1800, `Training · ${worker.name}`, 'operations', 'commerce');
      worker.queue.unshift({ kind: 'train', repeat: false });
      say('Training booked at the computer on the next available shift.');
      break;
    case 'team-promote':
      if (worker.rank >= 3 || worker.xp < (worker.rank + 1) * 3) { say('More completed work is needed for promotion.'); return; }
      if (worker.worked) { say('Promote after this shift is paid.'); return; }
      worker.rank++;
      worker.role = roles[worker.rank];
      worker.wage += 400;
      worker.skill = Math.min(100, worker.skill + 5);
      worker.morale = Math.min(100, worker.morale + 15);
      say(`${worker.name} promoted to ${worker.role.toLowerCase()}.`);
      break;
    case 'team-fire':
      pay(state, worker);
      state.workers.splice(index, 1);
      say(`${worker.name} left the team. Any earned wages were paid.`);
      break;
    default:
      return;
  }
}

export function assignWork(state) {
  if (state.failed) return;
  for (const worker of state.workers) {
    if (worker.active || !scheduled(worker, state.minute)) continue;
    for (const task of worker.queue) {
      const { kind } = task;
      if (kind === 'ship' && state.dispatchOrder) continue;
      const slot = jobs[kind].station;
      const busy = state.workers.filter(other => other.active && jobs[other.active.kind].station === slot);
      const bay = Array.from({ length: workstationLimit(state, kind) }, (_, i) => i)
        .find(i => busy.every(other => other.active.bay !== i));
      if (bay === undefined) continue;
      let order = 0;
      if (kind === 'pack' || kind === 'ship') {
        const candidate = state.orders.find(item => item.packed === (kind === 'ship') &&
          item.id !== state.dispatchOrder && !reserved(state, item.id) &&
          (kind === 'ship' ? state.business >= products[productId(item)].postage : stockOf(state, productId(item)) > 0));
        if (!candidate) continue;
        order = candidate.id;
      }
      if (kind === 'stock' && !canRestock(state)) continue;
      if (kind === 'care' && !state.orders.some(item => !item.assisted)) continue;
      const speed = (0.76 + worker.skill / 115) * (0.80 + worker.morale / 300);
      const total = kind === 'train' ? jobs.train.minutes : Math.max(20, Math.round(jobs[kind].minutes / speed));
      worker.active = { kind, order, bay, total, remaining: total };
      break;
    }
  }
}

const canRestock = state => stockOf(state, 'organizer') < 6 && occupied(state) + 5 <= capacity(state) &&
  !state.deliveries.some(item => item.product === 'organizer') && state.business >= unitCost('organizer', 'local', state) * 5 + 1800;

export function workforceStep(state, remaining) {
  for (const worker of state.workers) {
    if (worker.active) remaining = Math.min(remaining, worker.active.remaining);
  }
  return remaining;
}

export function elapseWork(state, step, minuteBefore, finishOrder, addStock) {
  for (const worker of state.workers) {
    if (!scheduled(worker, minuteBefore)) continue;
    worker.worked += step;
    if (worker.active) worker.active.remaining -= step;
    const job = worker.active;
    if (job?.remaining === 0) {
      const order = state.orders.find(item => item.id === job.order);
      let completed = false;
      if (job.kind === 'pack' && order && !order.packed && stockOf(state, productId(order)) > 0) {
        order.packed = true;
        addStock(state, productId(order), -1);
        completed = true;
      } else if (job.kind === 'ship' && order?.packed && order.id !== state.dispatchOrder) {
        completed = finishOrder(state, order.id, worker.name);
      } else if (job.kind === 'stock' && canRestock(state)) {
        addTransaction(state, 'business', -unitCost('organizer', 'local', state) * 5, `Restock · ${worker.name}`, 'operations', 'commerce');
        state.deliveries.push({ product: 'organizer', quantity: 5, remaining: 30 });
        completed = true;
      } else if (job.kind === 'care') {
        const awaiting = state.orders.find(item => !item.assisted);
        if (awaiting) {
          awaiting.assisted = true;
          state.reputation = Math.min(100, state.reputation + 1);
          completed = true;
        }
      } else if (job.kind === 'train') {
        worker.skill = Math.min(100, worker.skill + 10);
        worker.morale = Math.min(100, worker.morale + 12);
        completed = true;
      }
      if (completed) {
        worker.xp++;
        worker.completed++;
        worker.lastDone = job.kind;
        worker.morale = Math.max(0, worker.morale - (worker.trait === 'Steady' ? 1 : 2));
        worker.queue = worker.queue.filter(task => task.kind !== job.kind || task.repeat);
      }
      worker.active = null;
    }
  }
}

export function settleShifts(state, random) {
  for (const worker of [...state.workers]) {
    if (state.minute !== shifts[worker.shift][1]) continue;
    const due = pay(state, worker);
    if (worker.active) worker.active = null;
    worker.morale = Math.min(100, worker.morale + (worker.trait === 'Ambitious' ? 7 : 10));
    worker.lowDays = worker.morale < 36 ? worker.lowDays + 1 : 0;
    if (worker.lowDays >= 2 && random() < 0.35) {
      state.workers = state.workers.filter(other => other.id !== worker.id);
      state.lastMessage = `${worker.name} resigned after two low-morale shifts.`;
    } else if (due) state.lastMessage = `Shift closed · ${worker.name} paid ${(due / 100).toFixed(2)} dollars.`;
  }
}

export function validWorker(worker) {
  return worker && Number.isSafeInteger(worker.id) && typeof worker.name === 'string' &&
    roles.includes(worker.role) && Number.isInteger(worker.rank) && worker.rank >= 0 && worker.rank <= 3 &&
    traits.includes(worker.trait) && ['founder.glb', 'associate.glb'].includes(worker.avatar) &&
    /^#[a-f0-9]{6}$/i.test(worker.color) && Object.hasOwn(shifts, worker.shift) &&
    ['wage', 'skill', 'morale', 'years', 'worked', 'paid', 'xp', 'completed', 'lowDays'].every(key =>
      Number.isSafeInteger(worker[key]) && worker[key] >= 0) &&
    Array.isArray(worker.queue) && worker.queue.every(task => task && Object.hasOwn(jobs, task.kind) && typeof task.repeat === 'boolean') &&
    (worker.active === null || (worker.active && Object.hasOwn(jobs, worker.active.kind) &&
      ['order', 'bay', 'total', 'remaining'].every(key => Number.isSafeInteger(worker.active[key])) &&
      worker.active.bay >= 0 && worker.active.bay < 2 && worker.active.remaining > 0 && worker.active.remaining <= worker.active.total));
}
