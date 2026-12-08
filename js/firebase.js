// Inicialização do Firebase. Com ?emulador=1 conecta aos emuladores locais (testes).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, connectAuthEmulator, onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache, connectFirestoreEmulator,
  terminate, clearIndexedDbPersistence,
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js?v=7';

export const modoEmulador = new URLSearchParams(location.search).has('emulador')
  && ['localhost', '127.0.0.1'].includes(location.hostname);

const app = initializeApp(modoEmulador ? { apiKey: 'demo', projectId: 'demo-consulta', authDomain: 'localhost' } : firebaseConfig);
export const auth = getAuth(app);
// Cache no aparelho: ao reabrir em até ~30 min, o Firebase só cobra leituras do que mudou.
// Só é ativado em aparelhos onde um usuário aprovado já entrou; é apagado ao sair ou perder o acesso.
export const db = initializeFirestore(app, {
  localCache: cacheEmUso()
    ? persistentLocalCache({ tabManager: persistentMultipleTabManager() })
    : memoryLocalCache(),
});

if (modoEmulador) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  // Login simulado, disponível apenas no modo emulador.
  window.__entrarTeste = async (sub, email, nome) => {
    const cred = GoogleAuthProvider.credential(JSON.stringify({ sub, email, email_verified: true, name: nome }));
    return (await signInWithCredential(auth, cred)).user.uid;
  };
}

// Login com o token do botão oficial do Google (Google Identity Services).
// Não depende da janela do domínio firebaseapp.com, que o iPhone bloqueia.
export function entrarComTokenGoogle(idToken) {
  return signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
}

export function entrarComGoogle() {
  const provedor = new GoogleAuthProvider();
  provedor.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provedor);
}

// Apaga os dados guardados no aparelho (veículos em cache). A página precisa recarregar depois.
export async function limparCacheLocal() {
  localStorage.removeItem('consulta-cache');
  await terminate(db);
  await clearIndexedDbPersistence(db);
}

export async function sair() {
  await signOut(auth);
  await limparCacheLocal();
  location.reload();
}

export function marcarCacheEmUso() {
  localStorage.setItem('consulta-cache', '1');
}

export function cacheEmUso() {
  return localStorage.getItem('consulta-cache') === '1';
}

export function observarLogin(cb) {
  return onAuthStateChanged(auth, cb);
}
