export function isRecipeRequest(url) {
  return new URL(url).pathname.includes('/recipes/');
}

// Shell navigations (recipe.html?id=X) carry a query string the precached
// entry ("recipe.html") doesn't have. Cache.match defaults to an exact
// match including the query, so without this every recipe detail page
// missed the cache and failed offline (review finding C1).
export function shellMatchOptions(_url) {
  return { ignoreSearch: true };
}
