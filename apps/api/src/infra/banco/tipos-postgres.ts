import pg from 'pg';

const INT8 = 20;
const DATE = 1082;
const TIMESTAMP = 1114;
const TIMESTAMPTZ = 1184;

let configurado = false;

/**
 * Ajusta como o driver converte alguns tipos do Postgres.
 *
 * - BIGINT vira number (o padrão do driver é string). Os ids desta base estão
 *   muito abaixo de 2^53, então não há perda de precisão.
 * - DATE e TIMESTAMP ficam como texto. O padrão do driver é criar um Date no
 *   fuso local, o que pode deslocar o dia; o contrato quer o texto como está.
 */
export function configurarTiposPostgres(): void {
  if (configurado) return;
  pg.types.setTypeParser(INT8, (valor) => Number(valor));
  pg.types.setTypeParser(DATE, (valor) => valor);
  pg.types.setTypeParser(TIMESTAMP, (valor) => valor);
  pg.types.setTypeParser(TIMESTAMPTZ, (valor) => valor);
  configurado = true;
}
