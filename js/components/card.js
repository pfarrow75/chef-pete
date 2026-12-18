export function renderRecipeCard(doc, recipe) {
  const card = doc.createElement('a');
  card.href = `recipe.html?id=${encodeURIComponent(recipe.id)}`;
  card.className = 'card';
  card.style.setProperty('--hero', recipe.heroColor);
  const swatch = doc.createElement('span');
  swatch.className = 'swatch';
  const title = doc.createElement('span');
  title.className = 'title';
  title.textContent = recipe.title;
  const tags = doc.createElement('span');
  tags.className = 'tags';
  tags.textContent = recipe.tags.join(', ');
  card.append(swatch, title, tags);
  return card;
}
