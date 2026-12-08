import { z } from 'zod';

/**
 * Configuração da API, lida das variáveis de ambiente e validada na subida.
 * Se algo estiver errado, a aplicação não sobe e diz exatamente o quê (D13).
 *
 * Os nomes das variáveis do banco são os mesmos do legado (PGR_DB_*).
 * Diferente do legado, a senha do banco não tem valor padrão no código.
 */
const esquema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  PGR_DB_HOST: z.string().min(1).default('localhost'),
  PGR_DB_PORT: z.coerce.number().int().min(1).max(65535).default(55432),
  PGR_DB_NAME: z.string().min(1).default('pgr_teste'),
  PGR_DB_USER: z.string().min(1).default('pgr_dev'),
  PGR_DB_PASSWORD: z.string({ error: 'obrigatória' }).min(1, 'obrigatória'),
  PGR_DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  LOG_FORMATO: z.enum(['json', 'legivel']).default('json'),
});

export interface Configuracao {
  porta: number;
  banco: {
    host: string;
    porta: number;
    nome: string;
    usuario: string;
    senha: string;
    poolMaximo: number;
  };
  log: {
    nivel: z.infer<typeof esquema>['LOG_LEVEL'];
    formato: z.infer<typeof esquema>['LOG_FORMATO'];
  };
}

export const CONFIGURACAO = Symbol('CONFIGURACAO');

export class ConfiguracaoInvalida extends Error {
  constructor(public readonly problemas: string[]) {
    super(`Configuração inválida:\n${problemas.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'ConfiguracaoInvalida';
  }
}

export function carregarConfiguracao(env: NodeJS.ProcessEnv = process.env): Configuracao {
  const resultado = esquema.safeParse(env);
  if (!resultado.success) {
    throw new ConfiguracaoInvalida(
      resultado.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }
  const v = resultado.data;
  return {
    porta: v.PORT,
    banco: {
      host: v.PGR_DB_HOST,
      porta: v.PGR_DB_PORT,
      nome: v.PGR_DB_NAME,
      usuario: v.PGR_DB_USER,
      senha: v.PGR_DB_PASSWORD,
      poolMaximo: v.PGR_DB_POOL_MAX,
    },
    log: { nivel: v.LOG_LEVEL, formato: v.LOG_FORMATO },
  };
}
