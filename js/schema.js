const ROUNDING_RULES = new Set(['frac', 'whole', 'half', 'quarter', 'oz', 'fixed', 'ref']);
const REQUIRED_STRINGS = ['id', 'title', 'lede', 'heroColor', 'accentColor'];

export function validateRecipe(recipe) {
  const errors = [];

  if (!recipe || typeof recipe !== 'object') {
    return { valid: false, errors: ['recipe must be an object'] };
  }

  for (const field of REQUIRED_STRINGS) {
    if (typeof recipe[field] !== 'string' || recipe[field].length === 0) {
      errors.push(`missing or invalid ${field}`);
    }
  }

  if (!Array.isArray(recipe.tags)) errors.push('tags must be an array');
  if (!Array.isArray(recipe.meta) || recipe.meta.some((m) => typeof m !== 'string')) {
    errors.push('meta must be an array of strings');
  }
  if (typeof recipe.baseServings !== 'number') errors.push('baseServings must be a number');
  if (typeof recipe.startServings !== 'number') errors.push('startServings must be a number');
  if (!Array.isArray(recipe.presets)) errors.push('presets must be an array');
  if (!Array.isArray(recipe.optionalSections)) errors.push('optionalSections must be an array');
  if (!recipe.buyingHints || typeof recipe.buyingHints !== 'object') errors.push('buyingHints must be an object');
  if (!Array.isArray(recipe.steps)) errors.push('steps must be an array');

  const sections = Array.isArray(recipe.sections) ? recipe.sections : [];
  if (!Array.isArray(recipe.sections)) errors.push('sections must be an array');
  const sectionNames = new Set(sections.map((s) => s && s.name));

  for (const section of sections) {
    if (!section || typeof section.name !== 'string') {
      errors.push('each section needs a string name');
      continue;
    }
    if (!Array.isArray(section.ingredients)) {
      errors.push(`section "${section.name}" must have an ingredients array`);
      continue;
    }
    for (const row of section.ingredients) {
      if (!row || typeof row.name !== 'string') {
        errors.push(`ingredient row in section "${section.name}" needs a string name`);
        continue;
      }
      if (typeof row.amount !== 'number') errors.push(`ingredient "${row.name}" needs a numeric amount`);
      if (typeof row.unit !== 'string') errors.push(`ingredient "${row.name}" needs a string unit`);
      if (!ROUNDING_RULES.has(row.roundingRule)) {
        errors.push(`ingredient "${row.name}" has invalid roundingRule "${row.roundingRule}"`);
      }
      if (typeof row.section !== 'string' || !sectionNames.has(row.section)) {
        errors.push(`ingredient "${row.name}" references unknown section "${row.section}"`);
      }
      if (row.shoppingKey !== null && typeof row.shoppingKey !== 'string') {
        errors.push(`ingredient "${row.name}" shoppingKey must be a string or null`);
      }
    }
  }

  const warnings = Array.isArray(recipe.warnings) ? recipe.warnings : [];
  if (!Array.isArray(recipe.warnings)) errors.push('warnings must be an array');
  for (const warning of warnings) {
    if (!warning || typeof warning.minServings !== 'number') {
      errors.push('each warnings entry needs a numeric minServings');
      continue;
    }
    if (warning.maxServings !== null && typeof warning.maxServings !== 'number') {
      errors.push('warnings entry maxServings must be a number or null');
    } else if (typeof warning.maxServings === 'number' && warning.maxServings < warning.minServings) {
      errors.push('warnings entry has maxServings less than minServings');
    }
    if (typeof warning.message !== 'string') {
      errors.push('warnings entry needs a string message');
    }
  }

  return { valid: errors.length === 0, errors };
}
