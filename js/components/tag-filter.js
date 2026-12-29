export function renderTagFilter(doc, tags, active, onPick) {
  const container = doc.createElement('div');
  container.className = 'tag-filter';
  const select = doc.createElement('select');
  select.setAttribute('aria-label', 'Filter by category');

  const allOption = doc.createElement('option');
  allOption.value = '';
  allOption.textContent = 'All categories';
  select.appendChild(allOption);

  for (const tag of tags) {
    const option = doc.createElement('option');
    option.value = tag;
    option.textContent = tag;
    select.appendChild(option);
  }

  select.value = active ?? '';
  select.addEventListener('change', () => {
    onPick(select.value || null);
  });

  container.appendChild(select);
  return container;
}
