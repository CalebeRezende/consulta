# Consulta de Veículos do Pelotão

Página única para registrar e consultar veículos de interesse do pelotão
(procurado, roubado, furtado, abordado, localizado/recuperado), substituindo as planilhas.

*Idealizado por Bruce.*

- Entrada com conta Google → código de acesso → aprovação do administrador.
- Membros aprovados consultam, cadastram e editam. Só o administrador exclui veículos,
  aprova/bloqueia pessoas e vê/troca o código.
- Tudo isso é garantido no servidor pelas regras em `firestore.rules`, não só na tela.

Hospedagem: GitHub Pages (a página) + Firebase (login e dados), ambos no plano gratuito.

---

## Colocando no ar (uma vez só)

### 1. Criar o projeto Firebase
1. Acesse <https://console.firebase.google.com> com a conta que será dona do sistema
   (de preferência uma conta do pelotão, não pessoal) e clique em **Criar projeto**.
   O Google Analytics pode ficar desligado.
2. **Authentication → Começar → Método de login → Google → Ativar.** Salve.
3. **Authentication → Configurações → Domínios autorizados → Adicionar domínio:**
   `SEU-USUARIO.github.io` (o endereço onde a página ficará).
4. **Firestore Database → Criar banco de dados →** modo **produção**, local
   `southamerica-east1 (São Paulo)`.
5. **Firestore Database → Regras:** apague o conteúdo, cole todo o arquivo
   `firestore.rules` deste repositório e clique em **Publicar**.

### 2. Ligar a página ao projeto
1. **Configurações do projeto (engrenagem) → Seus apps → ícone `</>` (Web)**, dê um nome e registre.
2. Copie os valores `apiKey`, `authDomain`, `projectId` e `appId` para `js/firebase-config.js`
   e faça commit. Esses valores **não são segredo**; quem protege os dados são as regras.

### 3. Criar o código de acesso e o primeiro administrador
1. No **Firestore → Dados**, clique em **Iniciar coleção**: ID `config`; documento com ID
   `acesso` e um campo `codigo` (string) com um código provisório, ex.: `PRIMEIRO1`
   (use só letras maiúsculas e números).
2. Abra a página publicada, entre com o Google do administrador e digite `PRIMEIRO1`.
   Aparecerá "Aguardando aprovação".
3. No Firestore, abra `usuarios` → o documento recém-criado (com o seu e-mail) e altere:
   `status` = `aprovado` e `papel` = `admin`. A página muda sozinha.
4. Na aba **Administração**, clique em **Gerar novo código**. A partir daí o código
   só é visto por você, na própria página.

### 4. Publicar no GitHub Pages
**Settings → Pages → Build and deployment → Deploy from a branch →** escolha a branch
principal e a pasta `/ (root)`. Em alguns minutos a página estará em
`https://SEU-USUARIO.github.io/consulta/`.

> No plano gratuito do GitHub o repositório precisa ser público para usar o Pages.
> Isso não expõe dados: o código não contém segredos e o banco só responde a usuários aprovados.

### 5. Símbolo do pelotão
O símbolo do 2º Pelotão já está em `assets/` (cabeçalho, telas de entrada, formulário,
marca-d'água, rodapé, ícone da aba, ícone ao "Adicionar à tela inicial" e prévia do link
no WhatsApp). Para trocar, substitua `simbolo.png` (512×512, fundo transparente) e os ícones
`favicon.png`, `icone-192.png`, `icone-512.png` e `apple-touch-icon.png`.

---

## Uso no dia a dia
- **Membros:** buscar pela placa (aceita com ou sem hífen, maiúsculas ou minúsculas),
  filtrar por situação, tocar num veículo para editar, botão **+ Veículo** para cadastrar.
  Uma placa só pode ter um cadastro; se já existir, o app avisa.
- **Administrador:** aba **Administração** para aprovar/recusar pedidos, bloquear ou
  reativar pessoas, remover cadastros recusados (a pessoa pode pedir de novo) e trocar o código.
  Para excluir um veículo, abra-o e use **Excluir**.
- **Pedidos de exclusão:** qualquer membro pode tocar na lixeira pequena ao lado da placa
  (**Reportar exclusão**) e informar o motivo. O cartão mostra "Exclusão solicitada" e o pedido aparece na aba
  **Administração**, onde o administrador escolhe **Excluir veículo** ou **Manter**.
- **Veículos excluídos:** toda exclusão guarda uma cópia do veículo, o motivo, quem pediu, quem
  excluiu e quando. O histórico (últimos 100) fica na aba **Administração**, só para o administrador,
  e não pode ser alterado nem apagado pelo app.

Para mudar a lista de situações ou cores, edite `js/constantes.js` **e** a lista em
`firestore.rules` (função `situacaoValida`), e publique as regras de novo.

### Limites do plano gratuito
O plano gratuito do Firestore permite 50 mil leituras por dia. Cada abertura da página lê
todos os veículos uma vez. Com 1.000 veículos, isso dá folga para cerca de 50 aberturas por dia
somando todos os membros. Se o pelotão crescer além disso, o projeto pode passar para o plano
pago (cobrança por uso, normalmente centavos) ou a página pode ser ajustada para carregar menos.

---

### Cache no aparelho
Depois que um usuário aprovado entra, o app guarda os veículos no aparelho. Assim, ao reabrir
em até ~30 minutos, o Firebase só cobra a leitura do que mudou. O cache é apagado ao tocar em
**Sair** e automaticamente quando a pessoa é bloqueada ou recusada.

### Publicando uma alteração
Sempre que mudar algum arquivo da página, rode `./versao.sh N` com um número maior que o atual
(veja em `index.html`, `?v=`). Isso força os celulares a baixarem a versão nova em vez de usar
cópias antigas guardadas.

## Desenvolvimento e testes
Requisitos: Node 20+, Java 11+ (para os emuladores do Firebase) e Playwright.

```bash
npm install
npm test             # placas e listas
npm run test:regras  # regras de segurança no emulador do Firestore
npm run test:e2e     # página completa no navegador, com emuladores de login e banco
```

Para abrir a página localmente contra os emuladores, sirva a pasta e acesse com
`?emulador=1` (ex.: `http://localhost:8000/?emulador=1`), com
`npx firebase emulators:start --only auth,firestore` rodando.
