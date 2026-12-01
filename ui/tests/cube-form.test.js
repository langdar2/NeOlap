import test from 'node:test';
import assert from 'node:assert/strict';
import { addDimension, removeDimension, moveDimension, checkCube, MAX_DIMENSIONS } from '../cube-form.js';

test('dimensions are added at the end, once, and removed again', () => {
  let d = [];
  d = addDimension(d, 'years');
  d = addDimension(d, 'regions');
  d = addDimension(d, 'years'); // already in
  assert.deepEqual(d, ['years', 'regions']);
  assert.deepEqual(removeDimension(d, 'years'), ['regions']);
  assert.deepEqual(removeDimension(d, 'nope'), ['years', 'regions']);
});

test('the input list is never changed in place', () => {
  const d = Object.freeze(['a', 'b']);
  assert.deepEqual(addDimension(d, 'c'), ['a', 'b', 'c']);
  assert.deepEqual(moveDimension(d, 'b', -1), ['b', 'a']);
  assert.deepEqual(removeDimension(d, 'a'), ['b']);
});

test('moving up and down keeps the order and stops at the ends', () => {
  const d = ['a', 'b', 'c'];
  assert.deepEqual(moveDimension(d, 'c', -1), ['a', 'c', 'b']);
  assert.deepEqual(moveDimension(d, 'a', 1), ['b', 'a', 'c']);
  assert.deepEqual(moveDimension(d, 'a', -1), ['a', 'b', 'c'], 'the first cannot go up');
  assert.deepEqual(moveDimension(d, 'c', 1), ['a', 'b', 'c'], 'the last cannot go down');
  assert.deepEqual(moveDimension(d, 'zzz', 1), ['a', 'b', 'c'], 'an unknown one changes nothing');
});

test('the form is checked like the server does, with a message in German', () => {
  const taken = ['Plan', 'Ist'];
  assert.equal(checkCube('Neu', ['years'], taken), null);
  assert.match(checkCube('', ['years'], taken), /Name/);
  assert.match(checkCube('   ', ['years'], taken), /Name/);
  assert.match(checkCube('a/b', ['years'], taken), /Name/);
  assert.match(checkCube('a\\b', ['years'], taken), /Name/);
  assert.match(checkCube('.x', ['years'], taken), /Name/);
  assert.match(checkCube('x'.repeat(129), ['years'], taken), /Name/);
  assert.equal(checkCube('x'.repeat(128), ['years'], taken), null);
  assert.match(checkCube('plan', ['years'], taken), /gibt es schon/, 'names are unique regardless of case');
  assert.match(checkCube(' Ist ', ['years'], taken), /gibt es schon/, 'blanks around the name do not count');
  assert.match(checkCube('Neu', [], taken), /mindestens eine/);
  const many = Array.from({ length: MAX_DIMENSIONS + 1 }, (_, i) => `d${i}`);
  assert.match(checkCube('Neu', many, taken), /höchstens 20/);
  assert.equal(checkCube('Neu', many.slice(0, MAX_DIMENSIONS), taken), null);
});

test('the checks of the form are never stricter than the server: what the server takes passes', () => {
  // names with umlauts, blanks inside, dots inside and digits are fine
  for (const ok of ['Umsatzplanung', 'Plan 2026', 'BAB-Planung', 'a.b', 'Größe', '3D', 'x'.repeat(128)]) {
    assert.equal(checkCube(ok, ['d'], []), null, ok);
  }
});
