function keyFor(recipeId) {
  return `chefpete:checklist:${recipeId}`;
}

export function getChecked(recipeId) {
  const raw = localStorage.getItem(keyFor(recipeId));
  if (!raw) return new Set();
  try {
    return new Set(JSON.parse(raw));
  } catch {
    return new Set();
  }
}

export function setChecked(recipeId, rowId, checked) {
  const checkedSet = getChecked(recipeId);
  if (checked) {
    checkedSet.add(rowId);
  } else {
    checkedSet.delete(rowId);
  }
  localStorage.setItem(keyFor(recipeId), JSON.stringify([...checkedSet]));
}
