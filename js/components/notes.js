export function renderNoteList(doc, notes) {
  const list = doc.createElement('ul');
  list.className = 'notes-list';
  for (const note of notes) {
    const li = doc.createElement('li');
    li.textContent = note.text;
    list.appendChild(li);
  }
  return list;
}

export function renderNoteForm(doc, onSubmit) {
  const form = doc.createElement('form');
  form.className = 'note-form';
  const input = doc.createElement('input');
  input.type = 'text';
  input.className = 'note-input';
  input.placeholder = 'Add a note…';
  input.setAttribute('aria-label', 'Add a note');
  const button = doc.createElement('button');
  button.type = 'submit';
  button.textContent = 'Add note';
  form.append(input, button);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    onSubmit(text);
    input.value = '';
  });

  return form;
}
