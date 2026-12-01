// The real cube dialog, driven in Node: a DOM stand-in that can click and submit, a `fetch` that
// records what is sent. It holds what the form logic alone cannot: the order that goes to the
// server, and that a refusal stays in the dialog with the input kept.

import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.Node = class {};
class El extends globalThis.Node {
  constructor(tag) { super(); this.tag = tag; this.children = []; this.listeners = {}; this.className = ''; this.classList = { add() {}, remove() {}, toggle() {} }; this.value = ''; this.textContent = ''; this.attrs = {}; this.closed = false; this.disabled = false; }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
  append(...n) { this.children.push(...n); }
  appendChild(n) { this.children.push(n); return n; }
  replaceChildren(...n) { this.children = n; }
  remove() { this.removed = true; }
  focus() {}
  showModal() { this.open = true; }
  close() { if (this.closed) return; this.closed = true; this.open = false; (this.listeners.close || []).forEach((f) => f()); }
  /** All descendants (and self) matching `pred`. */
  find(pred, out = []) { if (pred(this)) out.push(this); this.children.forEach((c) => c instanceof El && c.find(pred, out)); return out; }
  text() { return (this.textContent || '') + this.children.map((c) => (c instanceof El ? c.text() : c?.text ?? '')).join(''); }
}
globalThis.document = { createElement: (t) => new El(t), createTextNode: (t) => ({ text: t }), body: new El('body') };
globalThis.FormData = class {};

let sent;
function fetchStub(handler) {
  sent = [];
  globalThis.fetch = async (url, init) => {
    const body = init?.body ? JSON.parse(init.body) : undefined;
    sent.push({ url: String(url), method: init?.method, body });
    const [status, json] = handler(body);
    return { ok: status === 200, status, json: async () => json };
  };
}

const model = {
  cubes: [{ name: 'sales' }],
  dimensions: [{ name: 'years' }, { name: 'regions' }, { name: 'measures' }],
};
const tick = () => new Promise((r) => setTimeout(r, 0));
const click = (b) => (b.listeners.click || []).forEach((f) => f({}));
const buttonWith = (dlg, label) => dlg.find((e) => e.tag === 'button' && (e.attrs['aria-label'] === label || e.text() === label))[0];
const dialogOf = () => document.body.children.filter((c) => c.tag === 'dialog' && !c.removed).at(-1);
async function submit(dlg) {
  const form = dlg.find((e) => e.tag === 'form')[0];
  await Promise.all((form.listeners.submit || []).map((f) => f({ preventDefault() {} })));
  await tick();
}

test('the dimensions go to the server in the order they were chosen and moved to', async () => {
  fetchStub(() => [200, { name: 'Plan' }]);
  const { createCubeDialog } = await import('../dialog-cube.js');
  const result = createCubeDialog(model);
  const dlg = dialogOf();
  dlg.find((e) => e.tag === 'input')[0].value = '  Plan  ';
  for (const d of ['measures', 'years', 'regions']) click(buttonWith(dlg, `+ ${d}`));
  click(buttonWith(dlg, 'regions nach oben')); // measures, regions, years
  click(buttonWith(dlg, 'years nach oben')); //   measures, years, regions
  click(buttonWith(dlg, 'measures nach unten')); // years, measures, regions
  await submit(dlg);
  assert.equal(await result, 'Plan');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, 'api/v1/cubes');
  assert.deepEqual(sent[0].body, { name: 'Plan', dimensions: ['years', 'measures', 'regions'] });
  assert.equal(dlg.closed, true);
});

test('a form that cannot work is stopped before anything is sent', async () => {
  fetchStub(() => [200, {}]);
  const { createCubeDialog } = await import('../dialog-cube.js');
  const result = createCubeDialog(model);
  const dlg = dialogOf();
  await submit(dlg); // no name, no dimension
  assert.equal(sent.length, 0);
  assert.match(dlg.find((e) => e.attrs.role === 'alert')[0].textContent, /Name/);
  dlg.find((e) => e.tag === 'input')[0].value = 'sales'; // exists already
  click(buttonWith(dlg, '+ years'));
  await submit(dlg);
  assert.equal(sent.length, 0);
  assert.match(dlg.find((e) => e.attrs.role === 'alert')[0].textContent, /gibt es schon/);
  click(buttonWith(dlg, 'Abbrechen'));
  assert.equal(await result, null);
});

test('a refusal of the server is shown and the dialog keeps name and choice', async () => {
  fetchStub(() => [409, { error: 'conflict: cube \'Plan\' already exists' }]);
  const { createCubeDialog } = await import('../dialog-cube.js');
  const result = createCubeDialog(model);
  const dlg = dialogOf();
  const name = dlg.find((e) => e.tag === 'input')[0];
  name.value = 'Plan';
  click(buttonWith(dlg, '+ regions'));
  await submit(dlg);
  assert.equal(sent.length, 1);
  assert.equal(dlg.closed, false, 'still open');
  assert.match(dlg.find((e) => e.attrs.role === 'alert')[0].textContent, /already exists/);
  assert.equal(name.value, 'Plan', 'the name is kept');
  assert.equal(dlg.find((e) => e.tag === 'li').length, 1, 'the chosen dimension is kept');
  assert.equal(dlg.find((e) => e.attrs.type === 'submit')[0].disabled, false, 'the user can try again');
  click(buttonWith(dlg, 'Abbrechen'));
  assert.equal(await result, null);
});

test('a dimension that is chosen is offered no more, and is offered again when removed', async () => {
  fetchStub(() => [200, {}]);
  const { createCubeDialog } = await import('../dialog-cube.js');
  const result = createCubeDialog(model);
  const dlg = dialogOf();
  const offered = () => dlg.find((e) => e.tag === 'button' && e.text().startsWith('+ ')).map((b) => b.text());
  assert.deepEqual(offered(), ['+ years', '+ regions', '+ measures']);
  click(buttonWith(dlg, '+ regions'));
  assert.deepEqual(offered(), ['+ years', '+ measures']);
  click(buttonWith(dlg, 'regions entfernen'));
  assert.deepEqual(offered(), ['+ years', '+ regions', '+ measures']);
  click(buttonWith(dlg, 'Abbrechen'));
  await result;
});
