export function renderIngredientRow(doc, row, onToggle) {
  const item = doc.createElement('li');
  item.className = row.checked ? 'done' : '';
  const label = doc.createElement('label');
  const checkbox = doc.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = row.checked;
  // toggle in place rather than re-rendering the whole list from inside its
  // own change handler — re-rendering here destroys the element that
  // dispatched the event, a known source of swallowed taps on iOS
  // (review finding I9).
  checkbox.addEventListener('change', () => {
    item.className = checkbox.checked ? 'done' : '';
    onToggle(checkbox.checked);
  });
  label.appendChild(checkbox);
  label.appendChild(doc.createTextNode(` ${row.displayAmount} ${row.name}`));
  item.appendChild(label);
  return item;
}
