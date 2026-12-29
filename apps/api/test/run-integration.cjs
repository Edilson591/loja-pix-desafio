const { spawn, spawnSync } = require('node:child_process');
const { setTimeout: sleep } = require('node:timers/promises');
const net = require('node:net');

const databaseUrl = process.env.DATABASE_URL;
let databaseName;
try { databaseName = new URL(databaseUrl).pathname.slice(1); } catch { throw new Error('DATABASE_URL de teste inválida'); }
if (!databaseName.endsWith('_test')) throw new Error('A suíte exige nome de banco terminado em _test');

const env = { ...process.env, NODE_ENV: 'test', TEST_API_PORT: process.env.TEST_API_PORT || '3301', MOCK_WEBHOOK_SECRET: process.env.MOCK_WEBHOOK_SECRET || 'integration-only-not-real' };
const node = process.execPath;
function run(args) {
  const result = spawnSync(node, args, { stdio: 'inherit', env });
  if (result.status !== 0) throw new Error(`Comando de teste falhou: ${args[0]}`);
}

async function main() {
  await new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', () => reject(new Error('Porta da API de teste já está em uso')));
    probe.listen(Number(env.TEST_API_PORT), '127.0.0.1', () => probe.close(resolve));
  });
  run(['node_modules/prisma/build/index.js', 'migrate', 'deploy']);
  const { PrismaClient } = require('@prisma/client');
  const db = new PrismaClient();
  try {
    await db.webhookEvent.deleteMany();
    await db.paymentAttempt.deleteMany();
    await db.order.deleteMany();
  } finally { await db.$disconnect(); }
  run(['prisma/seed.cjs']);
  const server = spawn(node, ['dist/main.js'], { env, stdio: 'inherit' });
  let serverExited = false;
  server.on('exit', () => { serverExited = true; });
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      if (serverExited) throw new Error('API de teste não iniciou');
      try {
        const response = await fetch(`http://127.0.0.1:${env.TEST_API_PORT}/api/v1/health`);
        if (response.ok) { ready = true; break; }
      } catch { /* Aguardar a API iniciar. */ }
      await sleep(100);
    }
    if (!ready) throw new Error('API de teste não ficou pronta');
    run(['--test', 'test/webhook.integration.cjs']);
    run(['--test', 'test/juntosefaz.integration.cjs']);
    run(['node_modules/vitest/vitest.mjs', 'run', 'test/api.integration.spec.mjs']);
  } finally {
    server.kill();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
