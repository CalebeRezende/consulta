// Inicialização do Firebase. Com ?emulador=1 conecta aos emuladores locais (testes).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, connectAuthEmulator, onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
import { getFirestore, connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

export const modoEmulador = new URLSearchParams(location.search).has('emulador')
  && ['localhost', '127.0.0.1'].includes(location.hostname);

const app = initializeApp(modoEmulador ? { apiKey: 'demo', projectId: 'demo-consulta', authDomain: 'localhost' } : firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

if (modoEmulador) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  // Login simulado, disponível apenas no modo emulador.
  window.__entrarTeste = async (sub, email, nome) => {
    const cred = GoogleAuthProvider.credential(JSON.stringify({ sub, email, email_verified: true, name: nome }));
    return (await signInWithCredential(auth, cred)).user.uid;
  };
}

export function entrarComGoogle() {
  const provedor = new GoogleAuthProvider();
  provedor.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provedor);
}

export function sair() {
  return signOut(auth);
}

export function observarLogin(cb) {
  return onAuthStateChanged(auth, cb);
}
