#!/usr/bin/env node
// Comparação de desempenho: legado original × legado + índices × API nova.
//
// Uso: node docs/desempenho/comparar.mjs [--legado=URL] [--nova=URL] [--cenario=NOME] [--repeticoes=20]
//   --cenario: todos (padrão) | legado-sem-indices | legado-com-indices | api-nova
// Padrão: legado em http://localhost:3300, API nova em http://localhost:3010.
//
// Com "todos" (ou com os cenários de legado), o script mexe nos índices do banco de
// desenvolvimento (container Docker `pgr-postgres`) e SEMPRE termina com os 9 índices
// aplicados. A API nova é iniciada em PORT=3010 (node apps/api/dist/main.js; faça
// `npm run build -w apps/api` antes) e encerrada pelo PID ao final. Se a URL da API
// nova já responder, o script usa a que está de pé e não inicia nem derruba nada.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = (nome, padrao) => {
  const a = process.argv.find((x) => x.startsWith(`--${nome}=`));
  return a ? a.slice(nome.length + 3) : padrao;
};
const LEGADO = arg('legado', 'http://localhost:3300');
const NOVA = arg('nova', 'http://localhost:3010');
const CENARIO = arg('cenario', 'todos');
const REPETICOES = Number(arg('repeticoes', 20));
const AQUECIMENTO = 3;
const TIMEOUT_MS = 120_000;
const CONTAINER = arg('container', 'pgr-postgres');
const DB_USER = process.env.PGR_DB_USER ?? 'pgr_dev';
const DB_NAME = process.env.PGR_DB_NAME ?? 'pgr_teste';
const POOL_MAX = process.env.PGR_DB_POOL_MAX ?? '10';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PASTA_RESULTADOS = path.join(RAIZ, 'docs', 'desempenho', 'resultados');

const INDICES = [
  'ix_reuniao_planta_nivel', 'ix_piap_reuniao', 'ix_plano_acao_reuniao', 'ix_indicador_valor_reuniao',
  'ix_comentario_entidade', 'ix_escalonamento_piap', 'ix_dashboard_snapshot_planta_periodo',
  'ix_indicador_valor_planta_periodo', 'ix_meta_indicador_planta_periodo',
];

// Mesma lista de medir-baseline.mjs, sem as rotas de erro
const ROTAS = [
  ['health', '/health'],
  ['reunioes', '/api/reunioes'],
  ['reunioes-planta1', '/api/reunioes?plantaId=1'],
  ['reunioes-n5-turnoC', '/api/reunioes?nivel=N5&turno=C'],
  ['resumo-1', '/api/reunioes/1/resumo'],
  ['resumo-106', '/api/reunioes/106/resumo'],
  ['dashboard-1', '/api/dashboard/1'],
  ['dashboard-1-dias30', '/api/dashboard/1?dias=30'],
  ['piaps', '/api/piaps'],
  ['piaps-aberto-top3', '/api/piaps?status=ABERTO&top3=true'],
  ['escalonamentos', '/api/escalonamentos'],
  ['escalonamentos-n3', '/api/escalonamentos?nivelOrigem=N3'],
];
const CARGAS = [
  ['/api/dashboard/1', 10], ['/api/dashboard/1', 50], ['/api/dashboard/1', 150],
  ['/api/reunioes', 50], ['/api/reunioes', 150],
];

const pct = (arr, p) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
};
const r1 = (n) => (n == null ? null : Math.round(n * 10) / 10);
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

async function chamar(base, url) {
  const t0 = performance.now();
  try {
    const res = await fetch(base + url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const texto = await res.text();
    let corpo = null;
    try { corpo = JSON.parse(texto); } catch { /* não-JSON */ }
    return { status: res.status, ms: performance.now() - t0, corpo };
  } catch (e) {
    return { status: 'falha', ms: performance.now() - t0, erro: String(e.cause ?? e.name ?? e) };
  }
}

async function medirSequencial(base) {
  const linhas = [];
  for (const [nome, url] of ROTAS) {
    for (let i = 0; i < AQUECIMENTO; i++) await chamar(base, url);
    const tempos = [];
    let ultima = null;
    let erros = 0;
    for (let i = 0; i < REPETICOES; i++) {
      const r = await chamar(base, url);
      if (r.status !== 200) erros++;
      else { tempos.push(r.ms); ultima = r.corpo; }
    }
    const linha = {
      nome, url, erros,
      mediana_ms: r1(pct(tempos, 50)), p95_ms: r1(pct(tempos, 95)),
      consultas_sql: ultima?.consultas_sql ?? null, tempo_ms_servidor: ultima?.tempo_ms ?? null,
    };
    linhas.push(linha);
    console.log(`  ${nome.padEnd(22)} mediana=${linha.mediana_ms}ms p95=${linha.p95_ms}ms sql=${linha.consultas_sql ?? '-'} erros=${erros}`);
  }
  return linhas;
}

// O legado abre uma conexão nova por consulta; depois de uma carga, o Windows segura as portas
// em TIME_WAIT (~2 min) e novas conexões falham por falta de porta, o que contaminaria o cenário
// seguinte. Antes de cada carga, espera o número de sockets em TIME_WAIT baixar.
const contarTimeWait = () => {
  const r = spawnSync('netstat', ['-ano'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  return (r.stdout.match(/TIME_WAIT/g) ?? []).length;
};
async function esperarPortas() {
  const inicio = Date.now();
  let n = contarTimeWait();
  while (n > 500 && Date.now() - inicio < 300_000) { await dorme(5000); n = contarTimeWait(); }
  return { time_wait: n, esperou_s: Math.round((Date.now() - inicio) / 1000) };
}

async function medirConcorrencia(base) {
  const linhas = [];
  for (const [url, simultaneas] of CARGAS) {
    const espera = await esperarPortas();
    await chamar(base, url); // evita medir o primeiro acesso depois de uma pausa
    const t0 = performance.now();
    const rs = await Promise.all(Array.from({ length: simultaneas }, () => chamar(base, url)));
    const totalMs = performance.now() - t0;
    const ok = rs.filter((r) => r.status === 200);
    const falhas = rs.filter((r) => r.status !== 200);
    const linha = {
      url, simultaneas, time_wait_antes: espera.time_wait, espera_portas_s: espera.esperou_s, time_wait_depois: contarTimeWait(), ok: ok.length, erros: falhas.length,
      timeouts: falhas.filter((r) => /Timeout/i.test(r.erro ?? '')).length,
      status_erros: [...new Set(falhas.map((r) => r.status))],
      amostra_erro: falhas[0]?.erro ?? falhas[0]?.corpo?.detalhe ?? null,
      total_ms: r1(totalMs),
      mediana_ms: r1(pct(ok.map((r) => r.ms), 50)), p95_ms: r1(pct(ok.map((r) => r.ms), 95)),
      vazao_rps: r1(ok.length / (totalMs / 1000)),
    };
    linhas.push(linha);
    console.log(`  ${url} x${simultaneas}: erros=${linha.erros} total=${linha.total_ms}ms p95=${linha.p95_ms}ms vazão=${linha.vazao_rps}/s${linha.amostra_erro ? " | " + String(linha.amostra_erro).slice(0, 120) : ""}`);
  }
  return linhas;
}

// --- banco ---
function psql(sql) {
  const r = spawnSync('docker', ['exec', CONTAINER, 'psql', '-U', DB_USER, '-d', DB_NAME, '-At', '-c', sql], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`psql falhou: ${r.stderr}`);
  return r.stdout.trim();
}
const contarIndices = () => Number(psql(`select count(*) from pg_indexes where indexname in (${INDICES.map((i) => `'${i}'`).join(',')})`));

function removerIndices() {
  // Remove os índices e o registro da migração, para o `migrar` poder reaplicar.
  psql(INDICES.map((i) => `drop index if exists ${i}`).join('; ') + "; delete from kysely_migration where name = '0001-indices'");
  psql('analyze');
}
function aplicarIndices() {
  const r = spawnSync('npm', ['run', 'migrar', '-w', 'apps/api'], {
    cwd: RAIZ, encoding: 'utf8', shell: true,
    env: { ...process.env, PGR_DB_PASSWORD: process.env.PGR_DB_PASSWORD ?? 'pgr_dev_password' },
  });
  if (r.status !== 0) throw new Error(`migrar falhou: ${r.stdout}${r.stderr}`);
  psql('analyze');
}

// --- API nova ---
async function responde(base) {
  return (await chamar(base, '/health')).status === 200;
}
async function iniciarApiNova() {
  if (await responde(NOVA)) { console.log(`API nova já responde em ${NOVA}; usando a que está de pé.`); return null; }
  const porta = new URL(NOVA).port || '3010';
  const filho = spawn(process.execPath, [path.join(RAIZ, 'apps', 'api', 'dist', 'main.js')], {
    cwd: RAIZ, stdio: 'inherit',
    env: { PGR_DB_PASSWORD: 'pgr_dev_password', ...process.env, PORT: porta, LOG_LEVEL: 'warn', PGR_DB_POOL_MAX: POOL_MAX },
  });
  for (let i = 0; i < 60; i++) { if (await responde(NOVA)) return filho; await dorme(500); }
  filho.kill();
  throw new Error('API nova não subiu em 30 s (rode `npm run build -w apps/api`).');
}

// --- execução ---
async function medirCenario(nome, base, preparar) {
  console.log(`\n== ${nome} (${base}) ==`);
  await preparar?.();
  if (!(await responde(base))) throw new Error(`${base} não responde`);
  console.log(' sequencial:');
  const sequencial = await medirSequencial(base);
  console.log(' concorrência:');
  const concorrencia = await medirConcorrencia(base);
  return { base, indices_no_banco: contarIndices(), sequencial, concorrencia };
}

const resultado = {
  medidoEm: new Date().toISOString(),
  cenarioPedido: CENARIO,
  repeticoes: REPETICOES, aquecimento: AQUECIMENTO, timeout_ms: TIMEOUT_MS,
  maquina: {
    plataforma: `${os.type()} ${os.release()} ${os.arch()}`, node: process.version,
    cpu: os.cpus()[0]?.model, nucleos_logicos: os.cpus().length,
    memoria_total_gb: r1(os.totalmem() / 2 ** 30), memoria_livre_gb_no_inicio: r1(os.freemem() / 2 ** 30),
    observacao: 'Cliente, legado, API nova e Postgres (Docker) rodam na mesma máquina.',
  },
  api_nova: { pool_max: Number(POOL_MAX) },
  cenarios: {},
};
const quer = (c) => CENARIO === 'todos' || CENARIO === c;
let filhoApi = null;
try {
  if (quer('legado-sem-indices')) {
    resultado.cenarios['legado-sem-indices'] = await medirCenario('Legado original (sem índices)', LEGADO, async () => {
      removerIndices();
      if (contarIndices() !== 0) throw new Error('índices não foram removidos');
    });
  }
  if (quer('legado-com-indices')) {
    resultado.cenarios['legado-com-indices'] = await medirCenario('Legado + índices', LEGADO, async () => {
      if (contarIndices() !== INDICES.length) aplicarIndices();
    });
  }
  if (quer('api-nova')) {
    resultado.cenarios['api-nova'] = await medirCenario('API nova (com índices)', NOVA, async () => {
      if (contarIndices() !== INDICES.length) aplicarIndices();
      filhoApi = await iniciarApiNova();
    });
  }
} finally {
  if (filhoApi) filhoApi.kill();
  if (contarIndices() !== INDICES.length) aplicarIndices();
  console.log(`\nÍndices aplicados no banco: ${contarIndices()}/${INDICES.length}`);
}

// --- saída ---
fs.mkdirSync(PASTA_RESULTADOS, { recursive: true });
const arquivo = path.join(PASTA_RESULTADOS, `${resultado.medidoEm.replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(arquivo, JSON.stringify(resultado, null, 2) + '\n');

const nomes = Object.keys(resultado.cenarios);
const curto = { 'legado-sem-indices': 'legado orig.', 'legado-com-indices': 'legado+ix', 'api-nova': 'nova' };
console.log('\nSEQUENCIAL (mediana ms / p95 ms / consultas SQL)');
console.log(['rota'.padEnd(22), ...nomes.map((n) => curto[n].padEnd(24))].join(' '));
for (const [rota] of ROTAS) {
  const cols = nomes.map((n) => {
    const l = resultado.cenarios[n].sequencial.find((x) => x.nome === rota);
    return `${l.mediana_ms} / ${l.p95_ms} / ${l.consultas_sql ?? '-'}`.padEnd(24);
  });
  console.log([rota.padEnd(22), ...cols].join(' '));
}
console.log('\nCONCORRÊNCIA (erros / total ms / p95 ms / req por s)');
console.log(['cenário'.padEnd(26), ...nomes.map((n) => curto[n].padEnd(34))].join(' '));
for (const [url, sim] of CARGAS) {
  const cols = nomes.map((n) => {
    const l = resultado.cenarios[n].concorrencia.find((x) => x.url === url && x.simultaneas === sim);
    return `${l.erros} / ${l.total_ms} / ${l.p95_ms} / ${l.vazao_rps}`.padEnd(34);
  });
  console.log([`${url} x${sim}`.padEnd(26), ...cols].join(' '));
}
console.log(`\nResultado salvo em ${arquivo}`);
