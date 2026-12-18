import {
  doc,
  getDoc,
  setDoc,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  arrayUnion,
  arrayRemove,
} from '@firebase/firestore';

function recipeDocRef(db, uid, recipeId) {
  return doc(db, `users/${uid}/recipes/${recipeId}`);
}

export async function getChecked(db, uid, recipeId) {
  const snap = await getDoc(recipeDocRef(db, uid, recipeId));
  return new Set(snap.data()?.checked ?? []);
}

export async function setChecked(db, uid, recipeId, rowId, checked) {
  await setDoc(
    recipeDocRef(db, uid, recipeId),
    { checked: checked ? arrayUnion(rowId) : arrayRemove(rowId) },
    { merge: true }
  );
}

export async function getNotes(db, uid, recipeId) {
  const notesCol = collection(db, `users/${uid}/recipes/${recipeId}/notes`);
  const snap = await getDocs(query(notesCol, orderBy('date', 'desc')));
  return snap.docs.map((d) => d.data());
}

export async function addNote(db, uid, recipeId, text) {
  const notesCol = collection(db, `users/${uid}/recipes/${recipeId}/notes`);
  await addDoc(notesCol, { text, date: new Date().toISOString() });
}

export async function getCookLog(db, uid, recipeId) {
  const logCol = collection(db, `users/${uid}/recipes/${recipeId}/cookLog`);
  const snap = await getDocs(query(logCol, orderBy('date', 'desc')));
  return snap.docs.map((d) => d.data());
}

export async function logCookedToday(db, uid, recipeId, people) {
  const logCol = collection(db, `users/${uid}/recipes/${recipeId}/cookLog`);
  await addDoc(logCol, { date: new Date().toISOString(), people });
}
