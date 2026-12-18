export async function getRecipeIndex(fetchImpl) {
  const res = await fetchImpl('recipes/index.json');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function getRecipe(fetchImpl, id) {
  const res = await fetchImpl(`recipes/${id}.json`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
