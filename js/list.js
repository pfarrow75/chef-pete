export function filterRecipes(recipes, { query, tag } = {}) {
  const q = (query || '').trim().toLowerCase();
  return recipes.filter((recipe) => {
    const matchesQuery = q === '' || recipe.title.toLowerCase().includes(q) ||
      recipe.tags.some((t) => t.toLowerCase().includes(q));
    const matchesTag = !tag || recipe.tags.includes(tag);
    return matchesQuery && matchesTag;
  });
}

export function uniqueTags(recipes) {
  const tags = new Set();
  for (const recipe of recipes) {
    for (const tag of recipe.tags) tags.add(tag);
  }
  return [...tags].sort();
}
