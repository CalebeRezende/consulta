// Mensagens de erro do login com Google.
const NAVEGADOR_INTERNO = /Instagram|FBAN|FBAV|FB_IAB|Telegram|WhatsApp|Line\/|; wv\)/i;

export function mensagemErroLogin(codigo, userAgent = '') {
  if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') return '';
  if (NAVEGADOR_INTERNO.test(userAgent)) {
    return 'O Google não permite entrar por este navegador interno. Abra o link no Chrome ou Safari (menu ⋮ → "Abrir no navegador").';
  }
  if (codigo === 'auth/popup-blocked') return 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente de novo.';
  if (codigo === 'auth/network-request-failed') return 'Sem conexão. Verifique a internet e tente de novo.';
  return 'Não foi possível entrar. Tente novamente.';
}
