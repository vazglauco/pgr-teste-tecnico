#!/usr/bin/env node
// Baseline do legado: salva a resposta de cada rota (referência de contrato)
// e mede tempo, número de consultas e comportamento sob concorrência.
//
// Uso: node docs/auditoria/baseline/medir-baseline.mjs [baseUrl] [repeticoes]
// Padrão: http://localhost:3300, 20 repetições por rota.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv[2] ?? 'http://localhost:3300';
const REPETICOES = Number(process.argv[3] ?? 20);
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const PASTA_RESPOSTAS = path.join(AQUI, 'respostas');
fs.mkdirSync(PASTA_RESPOSTAS, { recursive: true });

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
  // erros
  ['erro-resumo-inexistente', '/api/reunioes/999999/resumo'],
  ['erro-resumo-id-invalido', '/api/reunioes/abc/resumo'],
  ['erro-dashboard-inexistente', '/api/dashboard/999'],
  ['erro-nivel-invalido', '/api/reunioes?nivel=N9'],
  ['erro-rota-inexistente', '/api/nao-existe'],
];

async function chamar(url, init) {
  const t0 = performance.now();
  const res = await fetch(BASE + url, init);
  const texto = await res.text();
  const ms = performance.now() - t0;
  let corpo = null;
  try { corpo = JSON.parse(texto); } catch { /* corpo não-JSON */ }
  return { status: res.status, ms, corpo, bytes: Buffer.byteLength(texto) };
}

const pct = (arr, p) => {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
};
const r1 = (n) => Math.round(n * 10) / 10;

const resultado = { base: BASE, repeticoes: REPETICOES, medidoEm: new Date().toISOString(), rotas: [], concorrencia: [] };

// 1) Uma chamada "fria" por rota + N repetições sequenciais
for (const [nome, url] of ROTAS) {
  const fria = await chamar(url);
  fs.writeFileSync(path.join(PASTA_RESPOSTAS, `${nome}.json`), JSON.stringify(fria.corpo, null, 2) + '\n');

  const tempos = [];
  for (let i = 0; i < REPETICOES; i++) tempos.push((await chamar(url)).ms);

  const linha = {
    nome, url, status: fria.status, bytes: fria.bytes,
    consultas_sql: fria.corpo?.consultas_sql ?? null,
    tempo_ms_servidor: fria.corpo?.tempo_ms ?? null,
    fria_ms: r1(fria.ms),
    mediana_ms: r1(pct(tempos, 50)),
    p95_ms: r1(pct(tempos, 95)),
    max_ms: r1(Math.max(...tempos)),
  };
  resultado.rotas.push(linha);
  console.log(`${nome.padEnd(28)} ${String(linha.status).padEnd(4)} sql=${String(linha.consultas_sql ?? '-').padEnd(4)} mediana=${linha.mediana_ms}ms p95=${linha.p95_ms}ms`);
}

// 2) Método não permitido
const post = await chamar('/api/reunioes', { method: 'POST' });
fs.writeFileSync(path.join(PASTA_RESPOSTAS, 'erro-metodo-post.json'), JSON.stringify(post.corpo, null, 2) + '\n');

// 3) Concorrência: N requisições simultâneas na mesma rota
for (const [url, simultaneas] of [['/api/dashboard/1', 10], ['/api/dashboard/1', 50], ['/api/reunioes', 50]]) {
  const t0 = performance.now();
  const respostas = await Promise.all(
    Array.from({ length: simultaneas }, () => chamar(url).catch((e) => ({ status: 'falha', ms: 0, erro: String(e.cause ?? e) }))),
  );
  const total = performance.now() - t0;
  const ok = respostas.filter((r) => r.status === 200);
  const erros = respostas.filter((r) => r.status !== 200);
  const amostraErro = erros.find((r) => r.corpo?.detalhe)?.corpo?.detalhe ?? erros[0]?.erro ?? null;
  const linha = {
    url, simultaneas, ok: ok.length, erros: erros.length,
    total_ms: r1(total),
    mediana_ms: ok.length ? r1(pct(ok.map((r) => r.ms), 50)) : null,
    max_ms: ok.length ? r1(Math.max(...ok.map((r) => r.ms))) : null,
    amostra_erro: amostraErro,
  };
  resultado.concorrencia.push(linha);
  console.log(`concorrencia ${url} x${simultaneas}: ok=${linha.ok} erros=${linha.erros} total=${linha.total_ms}ms mediana=${linha.mediana_ms}ms max=${linha.max_ms}ms ${amostraErro ? '| ' + amostraErro : ''}`);
}

fs.writeFileSync(path.join(AQUI, 'baseline.json'), JSON.stringify(resultado, null, 2) + '\n');
console.log(`\nResultado salvo em ${path.join(AQUI, 'baseline.json')}`);
