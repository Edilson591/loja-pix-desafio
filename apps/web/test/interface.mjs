import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';

// Standalone browser check: API responses are intercepted in the page.
const browserPath = process.env.BROWSER_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile = await mkdtemp(join(process.cwd(), '.interface-test-'));
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5179', '--strictPort'], { env: { ...process.env, VITE_API_URL: 'http://mock.invalid/api/v1' }, stdio: 'ignore' });
const browser = spawn(browserPath, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=19222', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function waitFor(fn) {
  for (let i = 0; i < 100; i++) { try { const result = await fn(); if (result) return result; } catch { /* Wait for startup/render. */ } await sleep(100); }
  throw new Error('Tempo esgotado aguardando navegador ou interface.');
}
let socket;
try {
  await waitFor(async () => (await fetch('http://127.0.0.1:5179')).ok);
  const page = await waitFor(async () => (await (await fetch('http://127.0.0.1:19222/json/list')).json()).find(target => target.type === 'page'));
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let sequence = 0;
  const requests = new Map();
  socket.onmessage = event => { const message = JSON.parse(event.data); if (!message.id) return; const request = requests.get(message.id); requests.delete(message.id); if (message.error) request.reject(new Error(message.error.message)); else request.resolve(message.result); };
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++sequence; requests.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
  const evaluate = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.fetch = (url) => {
    const mode = new URLSearchParams(location.search).get('mode');
    if (String(url).includes('/orders/')) {
      const status = mode === 'approved' ? 'paid' : mode === 'cancelled' ? 'cancelled' : 'pending';
      const attemptStatus = mode === 'declined' ? 'declined' : mode === 'expired' ? 'expired' : 'pending';
      const order = {id:'1',product_id:'1',amount_cents:2990,status,access_code:mode === 'approved' ? 'TESTE-123' : null,expires_at:'2099-01-01T00:00:00Z',current_attempt:{status:attemptStatus,gateway:'mock',qr_code:null,pix_copy_paste:'SIMULACAO-SEM-VALOR',expires_at:null}};
      return Promise.resolve(new Response(JSON.stringify(order), {headers:{'Content-Type':'application/json'}}));
    }
    if (mode === 'loading') return new Promise(() => {});
    if (mode === 'error') return Promise.resolve(new Response('', {status: 500}));
    if (mode === 'empty') return Promise.resolve(new Response('[]', {headers:{'Content-Type':'application/json'}}));
    return Promise.resolve(new Response(JSON.stringify([{id:'1',slug:'ebook',name:'E-book',description:'Descrição do produto',price_cents:2990}]), {headers:{'Content-Type':'application/json'}}));
  };` });
  const navigate = async mode => { await send('Page.navigate', { url: `http://127.0.0.1:5179/?mode=${mode}` }); await sleep(200); };
  const text = value => evaluate(`document.body.innerText.includes(${JSON.stringify(value)})`);
  await navigate('loading');
  await waitFor(() => text('Carregando produtos'));
  assert.equal(await evaluate('document.querySelectorAll(".skeleton").length'), 3);
  await navigate('error');
  await waitFor(() => text('Não foi possível carregar os produtos'));
  assert.equal(await evaluate('document.querySelector(".notice button").textContent'), 'Tentar novamente');
  await navigate('empty');
  await waitFor(() => text('Nenhum produto disponível'));
  await navigate('ready');
  await waitFor(() => text('R$ 29,90'));
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, 'A vitrine não deve ter rolagem horizontal em 390 px');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  assert.equal(await evaluate('document.activeElement.textContent'), 'Pular para o conteúdo');
  assert.equal(await evaluate('getComputedStyle(document.activeElement).outlineStyle !== "none"'), true, 'O foco por teclado deve ser visível');
  await evaluate('document.querySelector(".product button").focus()');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await waitFor(() => text('Finalizar compra'));
  assert.equal(await evaluate('document.activeElement.tagName'), 'H1');
  await evaluate('document.querySelector(".checkout-form button").click()');
  assert.equal(await evaluate('document.activeElement.id'), 'name');
  assert.equal(await evaluate('document.querySelector("#name").getAttribute("aria-describedby")'), 'name-error');
  assert.equal(await evaluate('document.querySelector("#email").getAttribute("aria-describedby")'), 'email-error');
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, 'O checkout não deve ter rolagem horizontal em 390 px');
  assert.equal(await evaluate('getComputedStyle(document.querySelector("#name")).outlineStyle !== "none"'), true, 'O campo inválido em foco deve ter destaque visível');
  await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 720, deviceScaleFactor: 1, mobile: true });
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, 'O checkout não deve ter rolagem horizontal em 320 px');
  for (const [mode, expected] of [['pending', 'Aguardando pagamento'], ['approved', 'TESTE-123'], ['declined', 'Pagamento recusado'], ['expired', 'Pix expirado'], ['cancelled', 'Pedido cancelado']]) {
    await send('Page.navigate', { url: `http://127.0.0.1:5179/pedidos/1?mode=${mode}` });
    await waitFor(() => text(expected));
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, `Rolagem horizontal no estado ${mode}`);
  }
  assert.equal(await evaluate('document.querySelectorAll("main button").length'), 0, 'Pedido cancelado não oferece nova tentativa');
  console.log('Interface: carregamento, erro, teclado, foco, validação e estados de pedido verificados com respostas simuladas.');
} finally {
  socket?.close();
  browser.kill();
  vite.kill();
  await sleep(500);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
