// "frac" candidates: quarters + thirds within one whole unit, plus 1 itself
// (meaning "round up into the next whole"). Deliberately no eighths — see
// FRACTION_GLYPHS below for why.
const FRAC_CANDIDATES = [0, 0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1];
const FRAC_SMALLEST_NONZERO = 0.25;

const STEP_FOR_RULE = {
  whole: 1,
  half: 0.5,
  quarter: 0.25,
  oz: 0.5,
};

// Only glyphs the self-hosted font subset actually contains (U+00BC-00BE,
// U+2153-2154) — eighths (U+215B-215E) are not in that subset and would
// silently fall back to a system font mid-token.
const FRACTION_GLYPHS = [
  [0.25, '¼'],
  [1 / 3, '⅓'],
  [0.5, '½'],
  [2 / 3, '⅔'],
  [0.75, '¾'],
];
const GLYPH_MATCH_TOLERANCE = 1e-6;

// Units that have an irregular/non-"+s" plural, or where pluralizing an
// abbreviation would read wrong (tbsp/tsp/lb/oz don't change).
const PLURAL_UNITS = {
  cup: 'cups',
  clove: 'cloves',
  stalk: 'stalks',
  sprig: 'sprigs',
  can: 'cans',
  slice: 'slices',
  head: 'heads',
  bunch: 'bunches',
  piece: 'pieces',
};

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function closestFracCandidate(frac) {
  let best = FRAC_CANDIDATES[0];
  let bestDiff = Math.abs(frac - best);
  for (const candidate of FRAC_CANDIDATES) {
    const diff = Math.abs(frac - candidate);
    if (diff < bestDiff) {
      best = candidate;
      bestDiff = diff;
    }
  }
  return best;
}

function roundFrac(raw) {
  const whole = Math.floor(raw);
  const frac = raw - whole;
  const candidate = closestFracCandidate(frac);
  return candidate === 1 ? whole + 1 : whole + candidate;
}

export function scaleAmount(amount, baseServings, targetServings, roundingRule) {
  if (roundingRule === 'fixed' || roundingRule === 'ref') {
    return amount;
  }

  const raw = amount * (targetServings / baseServings);
  let rounded;

  if (roundingRule === 'frac') {
    rounded = roundFrac(raw);
    if (rounded === 0 && raw > 0) rounded = FRAC_SMALLEST_NONZERO;
    return rounded;
  }

  const step = STEP_FOR_RULE[roundingRule];
  rounded = roundTo(Math.round(raw / step) * step, 4);
  if (rounded === 0 && raw > 0) rounded = step;
  return rounded;
}

function matchFractionGlyph(frac) {
  for (const [value, glyph] of FRACTION_GLYPHS) {
    if (Math.abs(frac - value) < GLYPH_MATCH_TOLERANCE) return glyph;
  }
  return null;
}

function pluralize(unit, value) {
  if (value > 1.01 && PLURAL_UNITS[unit]) return PLURAL_UNITS[unit];
  return unit;
}

export function formatAmount(value, unit) {
  const whole = Math.floor(value);
  const frac = roundTo(value - whole, 6);
  const glyph = frac === 0 ? null : matchFractionGlyph(frac);

  let numberPart;
  if (frac === 0) {
    numberPart = `${whole}`;
  } else if (glyph !== null) {
    numberPart = whole > 0 ? `${whole}${glyph}` : glyph;
  } else {
    numberPart = `${roundTo(value, 2)}`;
  }

  const displayUnit = pluralize(unit, value);
  return displayUnit ? `${numberPart} ${displayUnit}` : numberPart;
}
