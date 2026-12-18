import { scaleAmount, formatAmount } from './scale.js';
import { getChecked } from './store.js';

function scaleRow(row, baseServings, servings, checkedSet, rowId) {
  // "fixed"/"ref" rows carry their whole display quantity in `unit` (e.g.
  // unit:"Pinch" name:"of nutmeg", or unit:"1" name:"bay leaf" for a literal
  // count) — `amount` there is a dummy value, never shown on its own.
  if (row.roundingRule === 'fixed' || row.roundingRule === 'ref') {
    return {
      ...row,
      _amount: row.amount,
      displayAmount: row.unit,
      checked: checkedSet.has(rowId),
      rowIds: [rowId],
    };
  }

  const amount = scaleAmount(row.amount, baseServings, servings, row.roundingRule);
  return {
    ...row,
    _amount: amount,
    displayAmount: formatAmount(amount, row.unit),
    checked: checkedSet.has(rowId),
    rowIds: [rowId],
  };
}

export function groupBySection(recipe, servings) {
  const checkedSet = getChecked(recipe.id);
  return recipe.sections.map((section, sectionIndex) => ({
    name: section.name,
    rows: section.ingredients.map((row, ingredientIndex) =>
      scaleRow(row, recipe.baseServings, servings, checkedSet, `${sectionIndex}:${ingredientIndex}`)
    ),
  }));
}

export function flattenCombined(recipe, servings) {
  const checkedSet = getChecked(recipe.id);
  const rows = [];
  const mergedIndexByKey = new Map();

  recipe.sections.forEach((section, sectionIndex) => {
    section.ingredients.forEach((row, ingredientIndex) => {
      const rowId = `${sectionIndex}:${ingredientIndex}`;
      const scaled = scaleRow(row, recipe.baseServings, servings, checkedSet, rowId);

      if (row.shoppingKey) {
        const mergeKey = `${row.shoppingKey}|${row.unit}|${row.roundingRule}`;
        if (mergedIndexByKey.has(mergeKey)) {
          const existing = rows[mergedIndexByKey.get(mergeKey)];
          existing._amount += scaled._amount;
          existing.displayAmount = formatAmount(existing._amount, row.unit);
          existing.checked = existing.checked && scaled.checked;
          existing.rowIds.push(rowId);
          return;
        }
        mergedIndexByKey.set(mergeKey, rows.length);
      }

      rows.push(scaled);
    });
  });

  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

export function renderSteps(recipe, servings) {
  return recipe.steps
    .filter((step) => !step.includes('data-n'))
    .map((step) =>
      step.replace(/<span data-s="([^"]*)"><\/span>/g, (_match, spec) => {
        const [amountStr, unit, roundingRule] = spec.split('|');
        const amount = scaleAmount(Number(amountStr), recipe.baseServings, servings, roundingRule);
        return formatAmount(amount, unit);
      })
    );
}
