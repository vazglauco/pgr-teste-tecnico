import {
  formatarData,
  formatarDataHora,
  formatarHora,
  formatarMinutosSegundos,
  formatarNumero,
  formatarRotulo,
  formatarValor,
} from './formato';

describe('formatação de datas (por texto, sem fuso)', () => {
  it('formata data como dd/MM/yyyy', () => {
    expect(formatarData('2026-12-31')).toBe('31/12/2026');
    expect(formatarData('2026-01-01')).toBe('01/01/2026');
  });

  it('formata data-hora como dd/MM/yyyy HH:mm', () => {
    expect(formatarDataHora('2026-12-31 23:59:59')).toBe('31/12/2026 23:59');
    expect(formatarDataHora('2026-01-01 00:00:00')).toBe('01/01/2026 00:00');
  });

  it('não desloca o dia em nenhum fuso horário', () => {
    const fusoOriginal = process.env.TZ;
    try {
      for (const tz of ['America/Sao_Paulo', 'UTC', 'Pacific/Auckland', 'America/Los_Angeles']) {
        process.env.TZ = tz;
        expect(formatarData('2026-12-31')).toBe('31/12/2026');
        expect(formatarDataHora('2026-12-31 00:00:00')).toBe('31/12/2026 00:00');
      }
    } finally {
      if (fusoOriginal === undefined) delete process.env.TZ;
      else process.env.TZ = fusoOriginal;
    }
  });

  it('extrai a hora e devolve traço para valores vazios', () => {
    expect(formatarHora('2026-02-13 15:00:00')).toBe('15:00');
    expect(formatarData(null)).toBe('—');
    expect(formatarDataHora(undefined)).toBe('—');
  });

  it('devolve o texto original se não reconhece o formato', () => {
    expect(formatarData('ontem')).toBe('ontem');
  });
});

describe('formatação de números', () => {
  it('usa vírgula decimal e ponto de milhar', () => {
    expect(formatarNumero(80.25)).toBe('80,25');
    expect(formatarNumero(1234.5)).toBe('1.234,5');
    expect(formatarNumero(4)).toBe('4');
  });

  it('limita a duas casas decimais', () => {
    expect(formatarNumero(11.7123)).toBe('11,71');
  });

  it('coloca a unidade da API: % colado, outras com espaço', () => {
    expect(formatarValor(59.79, '%')).toBe('59,79%');
    expect(formatarValor(3, 'min')).toBe('3 min');
    expect(formatarValor(3, '')).toBe('3');
  });

  it('formata segundos como mm:ss', () => {
    expect(formatarMinutosSegundos(953)).toBe('15:53');
    expect(formatarMinutosSegundos(5)).toBe('00:05');
    expect(formatarMinutosSegundos(3725)).toBe('62:05');
  });

  it('transforma códigos de status em rótulos legíveis', () => {
    expect(formatarRotulo('EM_TRATATIVA')).toBe('Em tratativa');
    expect(formatarRotulo('CONCLUIDA')).toBe('Concluída');
    expect(formatarRotulo('NAO_INICIADO')).toBe('Não iniciado');
    expect(formatarRotulo('em_analise')).toBe('Em análise');
  });
});
