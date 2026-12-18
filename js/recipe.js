import { groupBySection, flattenCombined, renderSteps } from './recipe-view.js';
import { setChecked } from './store.js';

function getRecipeId() {
  return new URLSearchParams(location.search).get('id');
}

function applicableWarnings(recipe, servings) {
  return recipe.warnings.filter(
    (w) => servings >= w.minServings && (w.maxServings === null || servings <= w.maxServings)
  );
}

function renderIngredients(recipe, servings, view, container) {
  container.innerHTML = '';
  const rowsList = view === 'shopping'
    ? [{ name: null, rows: flattenCombined(recipe, servings) }]
    : groupBySection(recipe, servings);

  for (const group of rowsList) {
    if (group.name) {
      const heading = document.createElement('div');
      heading.className = 'section-heading';
      heading.textContent = group.name;
      container.appendChild(heading);
    }
    const list = document.createElement('ul');
    list.className = 'ing-list';
    for (const row of group.rows) {
      const item = document.createElement('li');
      item.className = row.checked ? 'done' : '';
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = row.checked;
      checkbox.addEventListener('change', () => {
        for (const rowId of row.rowIds) setChecked(recipe.id, rowId, checkbox.checked);
        renderIngredients(recipe, servings, view, container);
      });
      label.appendChild(checkbox);
      label.appendChild(document.createTextNode(` ${row.displayAmount} ${row.name}`));
      item.appendChild(label);
      list.appendChild(item);
    }
    container.appendChild(list);
  }
}

function renderMethod(recipe, servings, container) {
  container.innerHTML = '';
  const list = document.createElement('ol');
  for (const step of renderSteps(recipe, servings)) {
    const item = document.createElement('li');
    item.textContent = step;
    list.appendChild(item);
  }
  container.appendChild(list);
}

function renderWarnings(recipe, servings, container) {
  const matches = applicableWarnings(recipe, servings);
  container.hidden = matches.length === 0;
  container.textContent = matches.map((w) => w.message).join(' ');
}

async function main() {
  const id = getRecipeId();
  const res = await fetch(`recipes/${id}.json`);
  const recipe = await res.json();

  document.getElementById('title').textContent = recipe.title;
  document.title = recipe.title;
  document.documentElement.style.setProperty('--hero', recipe.heroColor);
  document.documentElement.style.setProperty('--accent', recipe.accentColor);

  let servings = recipe.startServings;
  let view = 'section';

  const presetsEl = document.getElementById('presets');
  const ingEl = document.getElementById('ingredients');
  const methodEl = document.getElementById('method');
  const warnEl = document.getElementById('warnings');
  const sectionBtn = document.getElementById('view-section');
  const shoppingBtn = document.getElementById('view-shopping');

  function refresh() {
    renderIngredients(recipe, servings, view, ingEl);
    renderMethod(recipe, servings, methodEl);
    renderWarnings(recipe, servings, warnEl);
    sectionBtn.setAttribute('aria-pressed', String(view === 'section'));
    shoppingBtn.setAttribute('aria-pressed', String(view === 'shopping'));
  }

  presetsEl.innerHTML = '';
  for (const preset of recipe.presets) {
    const btn = document.createElement('button');
    btn.textContent = String(preset);
    btn.setAttribute('aria-pressed', String(preset === servings));
    btn.addEventListener('click', () => {
      servings = preset;
      for (const b of presetsEl.children) b.setAttribute('aria-pressed', String(Number(b.textContent) === servings));
      refresh();
    });
    presetsEl.appendChild(btn);
  }

  sectionBtn.addEventListener('click', () => { view = 'section'; refresh(); });
  shoppingBtn.addEventListener('click', () => { view = 'shopping'; refresh(); });

  refresh();
}

main();
