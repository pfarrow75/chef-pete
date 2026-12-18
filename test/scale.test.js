import test from 'node:test';
import assert from 'node:assert/strict';
import { scaleAmount, formatAmount } from '../js/scale.js';

test('"frac" scales up normally', () => {
  assert.equal(scaleAmount(2, 4, 8, 'frac'), 4);
});

test('"quarter" rounds a non-exact lb amount to the nearest 0.25', () => {
  // raw = 1 * (2/3) = 0.6667 -> nearer to 0.75 than 0.5
  assert.equal(scaleAmount(1, 3, 2, 'quarter'), 0.75);
  // raw = 1.5 * (2/3) = 1.0, already a quarter
  assert.equal(scaleAmount(1.5, 3, 2, 'quarter'), 1);
});

test('"fixed" never scales', () => {
  assert.equal(scaleAmount(1, 4, 4, 'fixed'), 1);
  assert.equal(scaleAmount(1, 4, 100, 'fixed'), 1);
});

test('"ref" never scales', () => {
  assert.equal(scaleAmount(1, 4, 2, 'ref'), 1);
});

test('floors to the smallest non-zero step instead of rounding to 0', () => {
  assert.equal(scaleAmount(0.1, 4, 2, 'whole'), 1);
  assert.equal(scaleAmount(0.01, 4, 2, 'quarter'), 0.25);
});

test('formatAmount renders eighths as fraction glyphs', () => {
  assert.equal(formatAmount(1.25, 'cup'), '1¼ cup');
  assert.equal(formatAmount(0.125, 'tsp'), '⅛ tsp');
  assert.equal(formatAmount(2, 'tbsp'), '2 tbsp');
});

test('formatAmount falls back to a 2-decimal number for non-eighth values', () => {
  assert.equal(formatAmount(0.33, 'cup'), '0.33 cup');
});

test('formatAmount appends nothing extra for an empty unit', () => {
  assert.equal(formatAmount(3, ''), '3');
});
