import { candidates, jobs, shifts, teamSize, workerStatus } from './team.js';

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function control(action, label, id, kind = '', options = {}) {
  return `<button type="button" data-action="team-${action}" data-id="${id}" data-kind="${kind}"
    ${options.disabled ? 'disabled' : ''}>${label}</button>`;
}

function roster(state, selection, money) {
  if (!state.workers.length) return '<p class="staff-empty">Your floor is unstaffed. Interview a candidate from Recruitment to open your first shift.</p>';
  const worker = state.workers.find(item => item.id === selection) ?? state.workers[0];
  const status = workerStatus(worker, state.minute);
  const progress = worker.active ? Math.round((worker.active.total - worker.active.remaining) / worker.active.total * 100) : 0;
  const duty = Object.entries(shifts).map(([id, range]) => control('shift', `${range[0] / 60}:00–${range[1] / 60}:00`,
    worker.id, id, { disabled: worker.shift === id })).join('');
  const tasks = Object.entries(jobs).filter(([key]) => key !== 'train' && (key !== 'stock' || worker.rank >= 2));
  const queue = worker.queue.map((task, i) => `<li><div><strong>${jobs[task.kind].label}</strong><small>${task.repeat ? 'Repeats while on shift' : 'One task'}</small></div>
    <div>${control('priority', 'Move first', worker.id, task.kind, { disabled: !i })}${control('remove', 'Remove', worker.id, task.kind)}</div></li>`).join('');
  return `<div class="team-roster-tabs" aria-label="Employees">${state.workers.map(item =>
    `<button data-action="team-select" data-id="${item.id}" aria-pressed="${item.id === worker.id}">${escape(item.name)}</button>`).join('')}</div>
  <section class="staff-profile">
    <div><small>${worker.role} · ${worker.trait}</small><h3>${escape(worker.name)}</h3><p>${status}${worker.active?.order ? ` · #${worker.active.order}` : ''}</p>
      ${worker.active ? `<progress max="100" value="${progress}" aria-label="Task progress"></progress>` : ''}</div>
    <dl><div><dt>Skill</dt><dd>${worker.skill}</dd></div><div><dt>Morale</dt><dd>${worker.morale}</dd></div>
      <div><dt>Completed</dt><dd>${worker.completed}</dd></div><div><dt>Paid</dt><dd>${money(worker.paid)}</dd></div></dl>
  </section>
  <div class="staff-line"><span>${money(worker.wage)}/hr · Shift</span><div>${duty}</div></div>
  <div class="staff-line"><h3>Assign work</h3>${worker.rank >= 2 ? control('auto', 'Run fulfillment', worker.id) : ''}</div>
  <form id="assignment-form" data-id="${worker.id}">
    <label>Task<select name="kind" aria-label="Task">${tasks.map(([key, job]) => `<option value="${key}">${job.label}</option>`).join('')}</select></label>
    <label class="staff-repeat"><input name="repeat" type="checkbox" checked> Repeat</label>
    <button>Add assignment</button>
  </form>
  <h3>Priority queue</h3>${queue ? `<ol class="staff-queue">${queue}</ol>` : '<p class="hint">Assign a task to start work. The top available task has priority.</p>'}
  <div class="actions">
    ${control('train', 'Train · $18', worker.id)}
    ${control('promote', worker.rank >= 3 ? 'Top rank' : `Promote · ${(worker.rank + 1) * 3} work XP`, worker.id, '', { disabled: worker.rank >= 3 })}
    ${control('clear', 'Stop all assignments', worker.id)}
    ${control('fire', 'Dismiss', worker.id)}
  </div>`;
}

function recruit(state, money) {
  return `<div class="recruit-grid">${candidates(state).map(candidate => {
    const interviewed = state.interviews.includes(candidate.id);
    const hired = state.workers.some(worker => worker.id === candidate.id);
    return `<article class="candidate">
      <div class="candidate-badge" style="--candidate:${candidate.color}">${candidate.name.split(' ').map(name => name[0]).join('')}</div>
      <div><small>${candidate.role}</small><h3>${candidate.name}</h3><p>${candidate.years} yr experience · ${money(candidate.wage)}/hr</p>
      ${interviewed ? `<p>Skill ${candidate.skill} · ${candidate.trait} · ${candidate.avatar === 'associate.glb' ? 'Casual jacket' : 'Workshop uniform'}</p>`
        : '<p>Interview to reveal skill and working style.</p>'}
      ${hired ? '<strong>On staff</strong>' : interviewed ? control('hire', `Hire ${candidate.name}`, candidate.id)
        : control('interview', `Interview ${candidate.name}`, candidate.id)}</div>
    </article>`;
  }).join('')}</div>`;
}

export function teamPanel(state, tab, selection, money) {
  const hours = state.workers.reduce((sum, worker) => sum + worker.wage * 8, 0);
  const due = state.workers.reduce((sum, worker) => sum + Math.round(worker.wage * worker.worked / 60), 0);
  return `<div class="team-shell"><div class="team-summary"><div><small>FLOOR CAPACITY</small><strong>${state.workers.length}/${teamSize(state)} hired</strong></div>
    <div><small>FULL SHIFTS</small><strong>${money(hours)}</strong></div><div><small>ACCRUED PAY</small><strong>${money(due)}</strong></div></div>
  <div class="team-roster-tabs" role="tablist" aria-label="Team applications">
    ${['Roster', 'Recruitment'].map(item => `<button role="tab" aria-selected="${item === tab}" data-team-tab="${item}">${item}</button>`).join('')}</div>
  ${tab === 'Recruitment' ? recruit(state, money) : roster(state, selection, money)}
  <div class="actions"><button data-action="wait">Advance 2 hours</button></div>
  <p class="hint">Employees earn pay for scheduled time, including downtime. Active work reserves a workstation. The annex adds two hiring slots and a second packing bench.</p></div>`;
}
