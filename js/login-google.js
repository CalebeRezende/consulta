// Botão oficial "Fazer login com o Google" (Google Identity Services).
import { entrarComTokenGoogle, modoEmulador } from './firebase.js?v=5';
import { googleClientId } from './firebase-config.js?v=5';

const URL_GIS = 'https://accounts.google.com/gsi/client';

function carregarScript() {
  return new Promise((ok, falha) => {
    if (window.google?.accounts?.id) return ok();
    const s = document.createElement('script');
    s.src = URL_GIS;
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => falha(new Error('gis'));
    document.head.append(s);
  });
}

// Mostra o botão oficial em `alvo`. Retorna false se não for possível (aí fica o botão antigo).
export async function prepararBotaoGoogle(alvo, aoErro) {
  if (modoEmulador || !googleClientId) return false;
  try { await carregarScript(); } catch { return false; }
  google.accounts.id.initialize({
    client_id: googleClientId,
    callback: async ({ credential }) => {
      try { await entrarComTokenGoogle(credential); } catch (e) { aoErro(e); }
    },
    auto_select: false,
    cancel_on_tap_outside: true,
    use_fedcm_for_prompt: true,
    context: 'signin',
    itp_support: true,
  });
  const largura = Math.min(320, Math.max(200, alvo.clientWidth || 300));
  google.accounts.id.renderButton(alvo, {
    type: 'standard', theme: 'filled_black', size: 'large', shape: 'pill',
    text: 'signin_with', locale: 'pt-BR', width: largura,
  });
  return true;
}

export function desativarSelecaoAutomatica() {
  window.google?.accounts?.id?.disableAutoSelect();
}
