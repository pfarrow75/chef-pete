import test from 'node:test';
import assert from 'node:assert/strict';
import { scaleAmount, formatAmount } from '../js/scale.js';

test('"frac" scales up normally', () => {
  assert.equal(scaleAmount(2, 4, 8, 'frac'), 4);
});

test('"frac" snaps to the nearest quarter or third, never distorting a 1x (no-op) scale', () => {
  // review finding I3: 0.333 cup written at base servings must stay ~1/3,
  // not get dragged onto an eighths grid (it used to become 0.375).
  assert.equal(scaleAmount(1 / 3, 4, 4, 'frac'), 1 / 3);
  assert.equal(scaleAmount(2 / 3, 4, 4, 'frac'), 2 / 3);
  // raw = 1 * (2/3) = 0.667 -> nearest candidate is 2/3
  assert.equal(scaleAmount(1, 3, 2, 'frac'), 2 / 3);
  // raw lands past the last candidate (0.75) -> rounds up into the next whole
  assert.equal(scaleAmount(0.95, 4, 4, 'frac'), 1);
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
  assert.equal(scaleAmount(0.01, 4, 2, 'frac'), 0.25); // smallest "frac" candidate is now a quarter, not an eighth
});

test('formatAmount renders quarters, thirds and halves as fraction glyphs', () => {
  assert.equal(formatAmount(1.25, 'cup'), '1¼ cups');
  assert.equal(formatAmount(1 / 3, 'cup'), '⅓ cup');
  assert.equal(formatAmount(2 + 2 / 3, 'cup'), '2⅔ cups');
  assert.equal(formatAmount(0.5, 'cup'), '½ cup');
  assert.equal(formatAmount(2, 'tbsp'), '2 tbsp');
});

test('formatAmount falls back to a 2-decimal number for a value matching no glyph', () => {
  assert.equal(formatAmount(0.2, 'cup'), '0.2 cup');
});

test('formatAmount appends nothing extra for an empty unit', () => {
  assert.equal(formatAmount(3, ''), '3');
});

test('formatAmount pluralizes known countable units above 1, never below or equal to 1', () => {
  assert.equal(formatAmount(3, 'clove'), '3 cloves');
  assert.equal(formatAmount(1, 'clove'), '1 clove');
  assert.equal(formatAmount(0.5, 'clove'), '½ clove');
});

test('formatAmount never pluralizes abbreviation-style units', () => {
  assert.equal(formatAmount(3, 'tbsp'), '3 tbsp');
  assert.equal(formatAmount(3, 'lb'), '3 lb');
  assert.equal(formatAmount(3, 'oz'), '3 oz');
});
