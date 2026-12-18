import { filterRecipes, uniqueTags } from './list.js';

async function loadRecipes() {
  const res = await fetch('recipes/index.json');
  return res.json();
}

function renderTags(tags, container, onPick, active) {
  container.innerHTML = '';
  const allBtn = document.createElement('button');
  allBtn.textContent = 'All';
  allBtn.setAttribute('aria-pressed', String(!active));
  allBtn.addEventListener('click', () => onPick(null));
  container.appendChild(allBtn);
  for (const tag of tags) {
    const btn = document.createElement('button');
    btn.textContent = tag;
    btn.setAttribute('aria-pressed', String(tag === active));
    btn.addEventListener('click', () => onPick(tag));
    container.appendChild(btn);
  }
}

function renderCards(recipes, container) {
  container.innerHTML = '';
  if (recipes.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'No recipes match.';
    container.appendChild(empty);
    return;
  }
  for (const recipe of recipes) {
    const card = document.createElement('a');
    card.href = `recipe.html?id=${encodeURIComponent(recipe.id)}`;
    card.className = 'card';
    card.style.setProperty('--hero', recipe.heroColor);
    card.innerHTML = `
      <span class="swatch"></span>
      <span class="title">${recipe.title}</span>
      <span class="tags">${recipe.tags.join(', ')}</span>
    `;
    container.appendChild(card);
  }
}

async function main() {
  const recipes = await loadRecipes();
  const listEl = document.getElementById('list');
  const searchEl = document.getElementById('search');
  const tagsEl = document.getElementById('tags');

  let activeTag = null;

  function refresh() {
    const filtered = filterRecipes(recipes, { query: searchEl.value, tag: activeTag });
    renderCards(filtered, listEl);
    renderTags(uniqueTags(recipes), tagsEl, (tag) => {
      activeTag = tag;
      refresh();
    }, activeTag);
  }

  searchEl.addEventListener('input', refresh);
  refresh();
}

main();
