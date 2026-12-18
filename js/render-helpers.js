export const OFFLINE_MESSAGE =
  "Can't reach the recipe data — connect once to finish installing, then reload.";

export function renderMessage(doc, container, text) {
  container.innerHTML = '';
  const p = doc.createElement('p');
  p.className = 'empty';
  p.textContent = text;
  container.appendChild(p);
}
