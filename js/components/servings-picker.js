export function renderServingsPicker(doc, presets, current, onPick) {
  const container = doc.createElement('div');
  container.className = 'presets';
  for (const preset of presets) {
    const btn = doc.createElement('button');
    btn.textContent = String(preset);
    btn.setAttribute('aria-pressed', String(preset === current));
    btn.addEventListener('click', () => onPick(preset));
    container.appendChild(btn);
  }
  return container;
}
