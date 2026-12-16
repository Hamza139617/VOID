'use strict';

const orb = document.querySelector('#orb');
const statusLabel = document.querySelector('#status');
const states = [
  {id: 'idle', name: 'Idle'},
  {id: 'listening', name: 'Listening', label: 'Listening'},
  {id: 'thinking', name: 'Thinking', label: 'Thinking'},
  {id: 'speaking', name: 'Speaking'}
];
let stateIndex = 0;

orb.addEventListener('click', () => {
  stateIndex = (stateIndex + 1) % states.length;
  const state = states[stateIndex];
  orb.dataset.phase = state.id;
  statusLabel.textContent = state.label ?? '';
  orb.setAttribute('aria-label', `Preview next orb state. Current state is ${state.name}.`);
});
