// Infraestrutura dos testes de ponta a ponta: servidor estático, SDK local e sementes no emulador.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { build } from 'esbuild';

const RAIZ = new URL('..', import.meta.url).pathname;
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
export const PROJETO = 'demo-consulta';

export async function iniciarServidor() {
  const srv = http.createServer(async (req, res) => {
    const caminho = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    try {
      const arq = join(RAIZ, caminho.endsWith('/') ? caminho + 'index.html' : caminho);
      const corpo = await readFile(arq);
      res.writeHead(200, { 'content-type': TIPOS[extname(arq)] ?? 'application/octet-stream' });
      res.end(corpo);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${srv.address().port}/`, fechar: () => srv.close() };
}

export async function pacoteSdk() {
  const r = await build({ entryPoints: [join(RAIZ, 'test/sdk-entrada.js')], bundle: true, format: 'esm', write: false, logLevel: 'error' });
  return r.outputFiles[0].text;
}

// Redireciona os módulos gstatic para o pacote local.
export async function prepararContexto(ctx, sdk) {
  await ctx.route(/gstatic\.com\/firebasejs\/.*\.js$/, rota => {
    const url = rota.request().url();
    if (url.endsWith('/sdk-local.js')) return rota.fulfill({ contentType: 'text/javascript', body: sdk });
    const base = url.slice(0, url.lastIndexOf('/'));
    return rota.fulfill({ contentType: 'text/javascript', body: `export * from '${base}/sdk-local.js';` });
  });
}

function valor(v) {
  if (v === null) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return { integerValue: String(v) };
  return { stringValue: String(v) };
}

export async function semear(caminho, dados) {
  const fields = Object.fromEntries(Object.entries(dados).map(([k, v]) => [k, valor(v)]));
  const r = await fetch(`http://127.0.0.1:8080/v1/projects/${PROJETO}/databases/(default)/documents/${caminho}`, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner', 'content-type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
  if (!r.ok) throw new Error(`semear ${caminho}: ${r.status} ${await r.text()}`);
}

export async function limparEmulador() {
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJETO}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJETO}/accounts`, { method: 'DELETE' });
}

export async function entrar(pagina, url, uid, nome) {
  await pagina.goto(url + '?emulador=1');
  await pagina.waitForFunction(() => typeof window.__entrarTeste === 'function');
  return pagina.evaluate(([u, n]) => window.__entrarTeste(u, `${u}@x.com`, n), [uid, nome]);
}
