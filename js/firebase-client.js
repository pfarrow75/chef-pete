import { initializeApp } from '@firebase/app';
import { getAuth } from '@firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentSingleTabManager,
} from '@firebase/firestore';
import firebaseConfig from './firebase-config.js';

let app;
let auth;
let db;

export function getFirebaseApp() {
  if (!app) {
    app = initializeApp(firebaseConfig);
  }
  return app;
}

export function getFirebaseAuth() {
  if (!auth) {
    auth = getAuth(getFirebaseApp());
  }
  return auth;
}

export function getFirebaseDb() {
  if (!db) {
    db = initializeFirestore(getFirebaseApp(), {
      localCache: persistentLocalCache({
        tabManager: persistentSingleTabManager(),
      }),
    });
  }
  return db;
}
