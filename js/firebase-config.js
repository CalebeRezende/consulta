// Configuração do projeto Firebase "consulta-pelotao".
// Estes valores são públicos por natureza; a proteção dos dados está em firestore.rules.
export const firebaseConfig = {
  apiKey: 'AIzaSyCeQN7_ZXgnt9sMV_m32hRhuFeu1Hvlubo',
  authDomain: 'consulta-pelotao.firebaseapp.com',
  projectId: 'consulta-pelotao',
  storageBucket: 'consulta-pelotao.firebasestorage.app',
  messagingSenderId: '165683957112',
  appId: '1:165683957112:web:75fa214a073cbf4ff38c8d',
};

// ID do cliente OAuth "Web client (auto created by Google Service)" do projeto.
// Firebase → Authentication → Método de login → Google → Configuração do SDK da Web → ID do cliente da Web.
// Enquanto vazio, a página usa a janela do Firebase (não funciona no iPhone).
export const googleClientId = '';
