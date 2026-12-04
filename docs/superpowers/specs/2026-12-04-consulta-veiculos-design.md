# Consulta de Veículos do Pelotão — Design

## Intenção
O pelotão acompanha veículos de interesse em planilhas. Este app substitui as planilhas
por uma página única, usada no dia a dia (principalmente no celular), onde membros
aprovados cadastram, editam e consultam veículos. Ideia do Bruce, que deve aparecer
como autor; o símbolo do pelotão identifica o app.

## Objetivos
- Cadastrar veículo: placa, modelo (lista ou digitado), cor, situação, artigo (opcional).
- Situação como opção fixa, cada uma com cor própria, visível na lista.
- Consultar rápido por placa (busca parcial) e filtrar por situação.
- Entrada: login Google → informar código de acesso → aguardar aprovação do admin.
- Permissões: admin aprova/recusa/bloqueia usuários, troca o código, exclui registros.
  Membros só adicionam e editam; não excluem nem convidam.

## Não-objetivos (por agora)
- Fotos de veículos, integração com bases oficiais, app de loja (Play Store/App Store).
- Vários admins com níveis diferentes; múltiplos pelotões.
- Importação automática das planilhas (pode vir depois).

## Anti-objetivos
- Segurança só na tela: tudo precisa ser barrado no servidor (regras do Firestore).
- Código de acesso visível no código-fonte ou legível por não-admins.
- Custo mensal de infraestrutura acima do gratuito na escala de um pelotão.

## Abordagens consideradas
1. **GitHub Pages + Firebase (Auth Google + Firestore + regras)** — escolhida.
   Gratuito, login Google pronto, regras no servidor conferem código, aprovação e
   proibição de exclusão sem precisar de servidor próprio.
2. GitHub Pages + Supabase — equivalente, mas o plano gratuito pausa após 7 dias sem uso.
3. Google Planilhas + Apps Script — mantém planilhas, mas interface lenta/limitada,
   permissões frágeis e não fica no GitHub.

## Decisões do usuário
- App real de uso diário, não só esboço.
- Página HTML hospedada no GitHub; área de admin na mesma página.
- Abordagem 1 (Firebase).

## Design

### Estrutura
Página estática sem etapa de build: `index.html`, `css/`, `js/` (módulos ES),
Firebase JS SDK modular via CDN. `js/firebase-config.js` recebe a configuração
pública do projeto Firebase (essas chaves são públicas por natureza; a proteção
está nas regras). `firestore.rules` versionado no repositório.
Símbolo em `assets/simbolo.png` (placeholder até o Bruce enviar). Rodapé:
"Idealizado por Bruce".

### Dados (Firestore)
- `config/acesso` → `{ codigo }`. Só admin lê/escreve.
- `usuarios/{uid}` → `{ nome, email, foto, papel: "admin"|"membro",
  status: "pendente"|"aprovado"|"recusado"|"bloqueado", codigoInformado,
  criadoEm, aprovadoPor, aprovadoEm }`.
- `veiculos/{PLACA}` → `{ placa, modelo, cor, situacao, artigo, observacoes,
  criadoPor, criadoPorNome, criadoEm, atualizadoPor, atualizadoPorNome, atualizadoEm }`.
  ID do documento = placa normalizada (maiúsculas, sem hífen/espaço), o que impede
  placa duplicada.

### Regras (resumo)
- Usuário logado pode criar **apenas o próprio** `usuarios/{uid}` com
  `status=="pendente"`, `papel=="membro"` e `codigoInformado ==
  get(config/acesso).codigo`. Código errado → criação negada.
- Usuário lê o próprio documento; não altera `status` nem `papel`.
- Admin (papel admin + status aprovado) lê/atualiza/exclui qualquer usuário e o config.
- `veiculos`: leitura, criação e edição para aprovados; exclusão só admin.
  Campos validados (placa no formato antigo `AAA9999` ou Mercosul `AAA9A99`,
  situação dentro da lista, `atualizadoPor == request.auth.uid`).
- Primeiro admin: criado manualmente no console do Firebase (instrução no README).

### Fluxo de telas (mesma página, seções trocadas por estado)
1. Não logado → símbolo + "Entrar com Google".
2. Logado sem cadastro (ou recusado e removido) → campo "Código de acesso".
3. Pendente → "Aguardando aprovação do administrador".
4. Recusado/bloqueado → mensagem de acesso negado.
5. Aprovado → consulta: busca por placa, chips de filtro por situação, lista em
   cartões com faixa colorida; botão "+ Veículo"; tocar no cartão abre edição.
6. Admin → aba extra "Administração": pedidos pendentes (aprovar/recusar),
   usuários (bloquear/reativar), código de acesso (ver/gerar novo), e botão
   excluir na edição de veículo.

### Situações e cores (configuráveis em `js/constantes.js`)
Procurado (vermelho), Roubado (laranja), Furtado (âmbar), Abordado (azul),
Localizado/Recuperado (verde).

### Modelo
Campo com `<datalist>` de modelos comuns no Brasil; aceita texto livre.

## Escolhas minhas (corrigíveis)
- Placa única por registro (ID = placa).
- Campo opcional "Observações".
- Registrar quem criou/editou por último e quando (sem histórico completo).
- Situação "Localizado/Recuperado" adicionada à lista.
- Código de acesso único e trocável pelo admin.
- Usuário recusado: admin pode remover o cadastro para permitir nova tentativa.
- Interface pensada primeiro para celular, tema escuro.

## Testes
- Regras do Firestore testadas no emulador (`@firebase/rules-unit-testing`):
  código certo/errado, autoaprovação proibida, membro não exclui, não-aprovado não lê.
- Funções puras (normalização/validação de placa) com testes unitários.
- Verificação visual da página com Playwright usando o emulador.

## Configuração pelo dono (README)
Criar projeto Firebase, ativar login Google, autorizar o domínio `*.github.io`,
criar Firestore, publicar `firestore.rules`, colar config em `js/firebase-config.js`,
criar `config/acesso` e o primeiro admin, ativar GitHub Pages.

## Deixado para o construtor
Layout e visual exatos, lista inicial de modelos, mensagens de erro, ordenação da lista
(padrão: atualizados mais recentemente primeiro).
