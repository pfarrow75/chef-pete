const STEP_FOR_RULE = {
  frac: 0.125,
  whole: 1,
  half: 0.5,
  quarter: 0.25,
  oz: 0.5,
};

const FRACTION_GLYPHS = {
  0.125: '⅛',
  0.25: '¼',
  0.375: '⅜',
  0.5: '½',
  0.625: '⅝',
  0.75: '¾',
  0.875: '⅞',
};

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function scaleAmount(amount, baseServings, targetServings, roundingRule) {
  if (roundingRule === 'fixed' || roundingRule === 'ref') {
    return amount;
  }

  const step = STEP_FOR_RULE[roundingRule];
  const raw = amount * (targetServings / baseServings);
  let rounded = roundTo(Math.round(raw / step) * step, 4);

  if (rounded === 0 && raw > 0) {
    rounded = step;
  }

  return rounded;
}

export function formatAmount(value, unit) {
  const whole = Math.floor(value);
  const frac = roundTo(value - whole, 3);
  let numberPart;

  if (frac === 0) {
    numberPart = `${whole}`;
  } else if (FRACTION_GLYPHS[frac] !== undefined) {
    numberPart = whole > 0 ? `${whole}${FRACTION_GLYPHS[frac]}` : FRACTION_GLYPHS[frac];
  } else {
    numberPart = `${roundTo(value, 2)}`;
  }

  return unit ? `${numberPart} ${unit}` : numberPart;
}
