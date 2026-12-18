// Task 8 one-time porting script: reads the 14 saved raw recipe pages and
// writes recipes/<id>.json in the Task 2 schema. Not shipped to the browser.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { validateRecipe } from '../js/schema.js';

const SRC_DIR =
  '/home/pfarr/.claude/projects/-home-pfarr-chefpete/d703c4bc-a87f-4e0c-891e-59bd097c16ed/tool-results';

// file, explicit id (older-template pages have none in their data), tags (not present in any source page — assigned here)
const RECIPES = [
  { file: 'artifact-b8a38a1e-1797481166-e0a7.html', id: 'duck-breast-cherry', tags: ['duck', 'bonus', 'date-night'] },
  { file: 'artifact-abcbb604-1797479827-9ded.html', id: 'jambalaya', tags: ['chicken', 'cajun', 'meal-prep'] },
  { file: 'artifact-a3aec39d-1797469943-1e63.html', id: 'kasespatzle', tags: ['vegetarian', 'german', 'comfort'] },
  { file: 'artifact-57ebe19b-1797481164-b979.html', id: 'shoyu-ramen-chashu', tags: ['pork', 'japanese', 'wildcard', 'make-ahead'] },
  { file: 'artifact-9fb7a55a-1797479824-bb8c.html', id: 'garlic-lime-steak', tags: ['beef', 'meal-prep', 'under-45-minutes'] },
  { file: 'artifact-38aba33e-1797469941-aebc.html', id: 'carnitas', tags: ['pork', 'mexican', 'meal-prep'] },
  { file: 'artifact-adf3e406-1797481165-dc7f.html', id: 'braciole-sunday-gravy', tags: ['beef', 'italian', 'wildcard'] },
  { file: 'artifact-7ce552a8-1797481163-9d3f.html', id: 'santa-maria-tri-tip', tags: ['beef', 'grill', 'backyard'] },
  { file: 'artifact-d43206b5-1797481161-0328.html', id: 'garlic-butter-steak', tags: ['beef', 'grill', 'backyard'] },
  { file: 'artifact-54546eea-1797481160-0396.html', id: 'parmesan-risotto', tags: ['vegetarian', 'italian', 'date-night'] },
  { file: 'artifact-5bbbadcb-1797481159-2b16.html', id: 'chicken-piccata', tags: ['chicken', 'italian', 'under-45-minutes'] },
  { file: 'artifact-63756771-1797479826-66e9.html', id: 'swedish-meatballs', tags: ['beef', 'pork', 'comfort', 'meal-prep'] },
  { file: 'artifact-dc89352b-1797479825-2594.html', id: 'hibachi', tags: ['beef', 'japanese-inspired', 'meal-prep'] },
  { file: 'artifact-4ca09419-1797469942-3ea2.html', id: 'cast-iron-chicken-corn', tags: ['chicken', 'under-45-minutes'] },
];

function stripTags(html) {
  // keep data-s/data-n spans as literal placeholders the runtime resolves;
  // strip every other tag, decoding the handful of entities these pages use.
  return html
    .replace(/<span([^>]*data-s=[^>]*)><\/span>/g, (_m, attrs) => {
      const m = attrs.match(/data-s=['"]([^'"]*)['"]/);
      return `<span data-s="${m[1]}"></span>`;
    })
    .replace(/<span([^>]*data-n[^>]*)><\/span>/g, '<span data-n></span>')
    .replace(/<\/(b|i|em|strong)>(?=\S)/g, ' ')
    .replace(/<\/?(b|i|em|strong)>/g, '')
    .replace(/&deg;/g, '°')
    .replace(/&amp;/g, '&')
    .replace(/&#8217;/g, '’');
}

function nameWords(name) {
  return name.toLowerCase().match(/[a-z]{4,}/g) || [];
}

function wordOverlapScore(candidateName, context) {
  const contextWords = new Set(nameWords(context));
  return nameWords(candidateName).filter((w) => contextWords.has(w)).length;
}

function normalizeStepPlaceholders(stepHtml, ingredientRows) {
  // existing data-s values are "amount|unit" (2-part); add the 3rd field
  // (roundingRule). Prefer an exact amount+unit match against a real
  // ingredient row — matching by unit alone can pick an unrelated
  // ingredient that happens to share a unit (review finding I5). When more
  // than one row shares the same amount+unit (e.g. two "1 cup" rows), break
  // the tie by which row's name shares the most words with the step text
  // the placeholder sits in — the step almost always names the ingredient.
  return stepHtml.replace(/data-s="([^"]*)"/g, (_m, spec, offset, whole) => {
    const parts = spec.split('|');
    if (parts.length === 3) return `data-s="${spec}"`;
    const [amountStr, unit] = parts;
    const amount = Number(amountStr);
    const exactMatches = ingredientRows.filter((r) => r.unit === unit && r.amount === amount);
    let byRow;
    if (exactMatches.length > 1) {
      const context = whole; // the whole step text — short enough to score directly
      byRow = exactMatches
        .map((r) => ({ r, score: wordOverlapScore(r.name, context) }))
        .sort((a, b) => b.score - a.score)[0].r;
    } else {
      byRow = exactMatches[0] || ingredientRows.find((r) => r.unit === unit);
    }
    const rule = byRow ? byRow.roundingRule : unit === '' ? 'whole' : 'frac';
    return `data-s="${amountStr}|${unit}|${rule}"`;
  });
}

function extractMethodSteps(html, ingredientRows) {
  const block = html.match(/<ol class="m">([\s\S]*?)<\/ol>/)[1];
  const items = [...block.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  return items.map((item) => normalizeStepPlaceholders(stripTags(item), ingredientRows));
}

function extractHeroAccent(html) {
  const hero = html.match(/--hero:(#[0-9a-fA-F]{6})/);
  const accent = html.match(/--acc:(#[0-9a-fA-F]{6})/);
  return { heroColor: hero[1], accentColor: accent[1] };
}

function parseBalancedObject(src, startIdx) {
  let depth = 0;
  let inString = false;
  let stringChar = '';
  for (let i = startIdx; i < src.length; i++) {
    const ch = src[i];
    if (inString) {
      if (ch === '\\') { i++; continue; }
      if (ch === stringChar) inString = false;
      continue;
    }
    if (ch === '"' || ch === "'") { inString = true; stringChar = ch; continue; }
    if (ch === '{') depth++;
    if (ch === '}') {
      depth--;
      if (depth === 0) return src.slice(startIdx, i + 1);
    }
  }
  throw new Error('unbalanced object literal');
}

function extractRawData(html) {
  const newer = html.match(/<script type="application\/json" id="recipe-data">/);
  if (newer) {
    const start = newer.index + newer[0].length;
    const end = html.indexOf('</script>', start);
    return { raw: JSON.parse(html.slice(start, end)), isOlder: false };
  }
  const olderIdx = html.indexOf('const D=');
  const objStr = parseBalancedObject(html, olderIdx + 'const D='.length);
  return { raw: JSON.parse(objStr), isOlder: true };
}

function canonicalShoppingKey(name, roundingRule) {
  if (roundingRule === 'fixed' || roundingRule === 'ref') return null;
  return name.split(',')[0].split('(')[0].trim().toLowerCase();
}

function buildIngredientRows(raw, isOlder) {
  return raw.ing.map((row) => {
    const [amount, unit, name, roundingRule, section, shoppingKeyFromSource] = row;
    const shoppingKey = isOlder
      ? canonicalShoppingKey(name, roundingRule)
      : shoppingKeyFromSource ?? null;
    return { amount, unit, name, roundingRule, section, shoppingKey };
  });
}

function buildSections(ingredientRows) {
  const order = [];
  const bySection = new Map();
  for (const row of ingredientRows) {
    if (!bySection.has(row.section)) {
      bySection.set(row.section, []);
      order.push(row.section);
    }
    bySection.get(row.section).push(row);
  }
  return order.map((name) => ({ name, ingredients: bySection.get(name) }));
}

function buildWarnings(raw) {
  return (raw.warn || []).map((entry) => {
    // newer template: [minServings, maxServingsOrNull, message] (3 elements)
    // older template: [minServings, message] (2 elements, no maxServings)
    if (entry.length === 2) {
      const [minServings, message] = entry;
      return { minServings, maxServings: null, message };
    }
    const [minServings, maxServings, message] = entry;
    return { minServings, maxServings: maxServings ?? null, message };
  });
}

function buildBuyingHints(raw) {
  const hints = {};
  for (const [name, [unit, perUnit, itemName]] of Object.entries(raw.notes || {})) {
    hints[name] = { unit, perUnit, itemName };
  }
  return hints;
}

function titleFromHtml(html) {
  return html.match(/<title>([^<]*)<\/title>/)[1];
}

function extractLede(html) {
  const m = html.match(/<p class="lede">([^<]*)<\/p>/);
  return m ? m[1] : '';
}

function extractMeta(html) {
  // newer template: <ul class="meta"><li>...</li>...</ul>
  // older template: <div class="meta"><span>...</span>...</div>
  const ul = html.match(/<ul class="meta">([\s\S]*?)<\/ul>/);
  const block = ul ? ul[1] : (html.match(/<div class="meta">([\s\S]*?)<\/div>/) || [])[1];
  if (!block) return [];
  return [...block.matchAll(/<(?:li|span)>([^<]*)<\/(?:li|span)>/g)].map((m) => m[1]);
}

mkdirSync('recipes', { recursive: true });
const indexEntries = [];
let anyInvalid = false;

for (const entry of RECIPES) {
  const html = readFileSync(`${SRC_DIR}/${entry.file}`, 'utf8');
  const { raw, isOlder } = extractRawData(html);
  const { heroColor, accentColor } = extractHeroAccent(html);
  const ingredientRows = buildIngredientRows(raw, isOlder);
  const sections = buildSections(ingredientRows);
  const steps = extractMethodSteps(html, ingredientRows);

  const recipe = {
    id: raw.id || entry.id,
    title: titleFromHtml(html),
    lede: extractLede(html),
    meta: extractMeta(html),
    heroColor,
    accentColor,
    tags: entry.tags,
    baseServings: raw.base,
    startServings: raw.start ?? raw.base,
    presets: raw.presets || [2, 3, 4, 6],
    optionalSections: raw.opt || [],
    buyingHints: buildBuyingHints(raw),
    warnings: buildWarnings(raw),
    sections,
    steps,
  };

  const { valid, errors } = validateRecipe(recipe);
  if (!valid) {
    anyInvalid = true;
    console.error(`INVALID ${recipe.id}:`, errors);
  }

  writeFileSync(`recipes/${recipe.id}.json`, JSON.stringify(recipe, null, 2) + '\n');
  indexEntries.push({
    id: recipe.id,
    title: recipe.title,
    tags: recipe.tags,
    heroColor: recipe.heroColor,
    baseServings: recipe.baseServings,
  });
  console.log(`ported ${recipe.id} (${steps.length} steps, ${sections.length} sections, valid=${valid})`);
}

writeFileSync('recipes/index.json', JSON.stringify(indexEntries, null, 2) + '\n');
console.log(`\nindex.json written with ${indexEntries.length} entries`);
if (anyInvalid) {
  console.error('\nSome recipes failed validation — see above.');
  process.exit(1);
}
