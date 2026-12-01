// The dialog that creates a cube: a name and the dimensions in the order of the cube's addresses.

import * as api from './api.js';
import { h } from './dom.js';
import { addDimension, removeDimension, moveDimension, checkCube } from './cube-form.js';

/**
 * Asks for name and dimensions and creates the cube. Resolves with the name of the new cube, or
 * `null` if the dialog was closed or the server refused (the reason is shown in the dialog, so
 * the input is not lost).
 */
export function createCubeDialog(model) {
  return new Promise((resolve) => {
    const all = model.dimensions.map((d) => d.name);
    const taken = model.cubes.map((c) => c.name);
    let chosen = [];
    let created = null;
    const name = h('input', { type: 'text', name: 'name', autocomplete: 'off', 'aria-label': 'Name des Cubes' });
    const message = h('div', { class: 'error', role: 'alert' });
    const available = h('div', { class: 'chips', 'aria-label': 'Verfügbare Dimensionen' });
    const picked = h('ol', { 'aria-label': 'Gewählte Dimensionen in der Reihenfolge der Adressen' });
    const submit = h('button', { type: 'submit', class: 'primary' }, 'Anlegen');
    const dlg = h('dialog', { 'aria-labelledby': 'dlg-title' });

    const redraw = () => {
      available.replaceChildren(...all.filter((d) => !chosen.includes(d)).map((d) =>
        h('button', { type: 'button', class: 'chip', title: 'Zum Cube hinzufügen', onclick: () => { chosen = addDimension(chosen, d); redraw(); } }, `+ ${d}`)));
      picked.replaceChildren(...chosen.map((d, i) => h('li', {},
        h('span', { class: 'row' }, h('span', {}, d),
          h('button', { type: 'button', 'aria-label': `${d} nach oben`, disabled: i === 0, onclick: () => { chosen = moveDimension(chosen, d, -1); redraw(); } }, '↑'),
          h('button', { type: 'button', 'aria-label': `${d} nach unten`, disabled: i === chosen.length - 1, onclick: () => { chosen = moveDimension(chosen, d, 1); redraw(); } }, '↓'),
          h('button', { type: 'button', 'aria-label': `${d} entfernen`, onclick: () => { chosen = removeDimension(chosen, d); redraw(); } }, '×')))));
      if (!chosen.length) picked.replaceChildren(h('li', { class: 'muted' }, 'Noch keine Dimension gewählt.'));
      message.textContent = '';
    };

    const form = h('form', { class: 'form', method: 'dialog', onsubmit: async (e) => {
      e.preventDefault();
      const problem = checkCube(name.value, chosen, taken);
      if (problem) { message.textContent = problem; return; }
      submit.disabled = true;
      try {
        const r = await api.post('/cubes', { name: name.value.trim(), dimensions: chosen });
        created = r.name;
        dlg.close();
      } catch (err) {
        message.textContent = err.message; // stays open: name and choice are kept
        submit.disabled = false;
      }
    } },
      h('label', {}, 'Name', name),
      h('div', {}, h('p', { class: 'muted' }, 'Dimensionen (die Reihenfolge bestimmt die Adressen; die erste liegt im Pivot auf den Zeilen, die letzte auf den Spalten):'), picked),
      h('div', {}, h('p', { class: 'muted' }, 'Verfügbar:'), available),
      message,
      h('div', { class: 'actions' }, h('button', { type: 'button', onclick: () => dlg.close() }, 'Abbrechen'), submit));
    dlg.append(h('h2', { id: 'dlg-title' }, 'Neuer Cube'), form);
    dlg.addEventListener('close', () => { dlg.remove(); resolve(created); });
    document.body.append(dlg);
    redraw();
    dlg.showModal();
    name.focus();
  });
}
