import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { LIMITE_ERROS_SENHA, atenderAdmin, type DependenciasAdmin } from '../worker/admin';
import { criarSessao } from '../worker/sessao';
import type { SugestaoGuardada } from '../worker/sugestoes';

const SENHA = 'louvor-2026';
const AGORA = new Date('2026-11-25T12:00:00Z');
const ORIGEM = 'https://app.exemplo';

const novo: SugestaoGuardada = {
  id: 's1',
  tipo: 'novo',
  dados: { tipo: 'novo', titulo: 'Rio de Paz', cifra: 'D\nComo um rio', tom: 'D', compasso: '4/4', nome: 'Ana' },
  status: 'pendente',
  criadaEm: '2026-11-24T10:00:00.000Z',
  resumoIp: 'x',
};
const correcao: SugestaoGuardada = {
  id: 's2',
  tipo: 'correcao',
  canticoId: 'hc-035',
  dados: {
    tipo: 'correcao',
    canticoId: 'hc-035',
    titulo: 'Paz no Caminho',
    cifra: 'C           F\nPelo caminho sigo',
    tom: 'C',
    compasso: '3/4',
    bpm: 66,
  },
  status: 'pendente',
  criadaEm: '2026-11-24T11:00:00.000Z',
  resumoIp: 'y',
};
const ARQUIVO_ATUAL = 'hinario: hc\nnumero: 35\ntitulo: Paz no Caminho\nversoes:\n  - tom: C\n    compasso: 3/4\n    bpm: 66\n    chordpro: "[C]Pelo caminho [F]vou"\n';

function preparar(
  opcoes: { senha?: string | undefined; erros?: number; semGithub?: boolean; shaAtual?: string; soUmCantico?: boolean } = {},
) {
  const sugestoes = new Map([novo, correcao].map((s) => [s.id, { ...s }]));
  const gravados: { caminho: string; texto: string; mensagem: string; sha?: string }[] = [];
  const errosRegistrados: string[] = [];
  const apagados: { caminho: string; mensagem: string; sha: string }[] = [];
  const deps: DependenciasAdmin = {
    ...('senha' in opcoes ? (opcoes.senha === undefined ? {} : { senha: opcoes.senha }) : { senha: SENHA }),
    agora: () => AGORA,
    resumoDoIp: async (ip) => `r-${ip}`,
    indice: async () =>
      opcoes.soUmCantico
        ? [{ id: 'hc-035', hinario: 'hc' as const, numero: 35, titulo: 'Paz no Caminho' }]
        : [
            { id: 'hc-035', hinario: 'hc' as const, numero: 35, titulo: 'Paz no Caminho' },
            { id: 'cc-012', hinario: 'cc' as const, numero: 12, titulo: 'Cântico de Exemplo' },
            { id: 'hc-012', hinario: 'hc' as const, numero: 12, titulo: 'Hino Doze' },
          ],
    banco: {
      listar: async (status) =>
        [...sugestoes.values()]
          .filter((s) => s.status === status)
          .map((s) => ({ id: s.id, tipo: s.tipo, titulo: s.dados.titulo, criadaEm: s.criadaEm })),
      obter: async (id) => sugestoes.get(id) ?? null,
      marcar: async (id, status) => {
        const s = sugestoes.get(id);
        if (s) s.status = status;
      },
      contarErros: async () => opcoes.erros ?? 0,
      registrarErro: async (resumoIp) => {
        errosRegistrados.push(resumoIp);
      },
    },
    ...(opcoes.semGithub
      ? {}
      : {
          repositorio: {
            ler: async (caminho) =>
              caminho.endsWith('hc/035.yaml') ? { texto: ARQUIVO_ATUAL, sha: opcoes.shaAtual ?? 'sha-1' } : null,
            gravar: async (caminho, texto, mensagem, sha) => {
              gravados.push({ caminho, texto, mensagem, ...(sha ? { sha } : {}) });
              return { url: 'https://github.com/commit/1' };
            },
            apagar: async (caminho, mensagem, sha) => {
              if (sha !== (opcoes.shaAtual ?? 'sha-1')) return { conflito: true };
              apagados.push({ caminho, mensagem, sha });
              return {};
            },
          },
        }),
  };
  return { deps, sugestoes, gravados, errosRegistrados, apagados };
}

async function cookie(senha = SENHA) {
  return `canticos_admin=${await criarSessao(senha, AGORA.getTime())}`;
}

function pedido(caminho: string, opcoes: { metodo?: string; corpo?: unknown; cookie?: string; origem?: string } = {}) {
  const cabecalhos: Record<string, string> = { 'cf-connecting-ip': '1.2.3.4', 'content-type': 'application/json' };
  if (opcoes.cookie) cabecalhos['cookie'] = opcoes.cookie;
  cabecalhos['origin'] = opcoes.origem ?? ORIGEM;
  return new Request(`${ORIGEM}/api/admin${caminho}`, {
    method: opcoes.metodo ?? 'GET',
    headers: cabecalhos,
    ...(opcoes.corpo === undefined ? {} : { body: JSON.stringify(opcoes.corpo) }),
  });
}

describe('entrar no painel', () => {
  it('senha certa: entra e recebe o cookie da sessão (protegido)', async () => {
    const { deps } = preparar();
    const resposta = await atenderAdmin(pedido('/entrar', { metodo: 'POST', corpo: { senha: SENHA } }), deps);
    expect(resposta.status).toBe(200);
    const definido = resposta.headers.get('set-cookie') ?? '';
    expect(definido).toMatch(/^canticos_admin=v1\./);
    for (const parte of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api/admin']) expect(definido).toContain(parte);
  });

  it('senha errada: recusa e conta a tentativa', async () => {
    const { deps, errosRegistrados } = preparar();
    const resposta = await atenderAdmin(pedido('/entrar', { metodo: 'POST', corpo: { senha: 'errada' } }), deps);
    expect(resposta.status).toBe(401);
    expect(errosRegistrados).toEqual(['r-1.2.3.4']);
  });

  it(`depois de ${LIMITE_ERROS_SENHA} erros em 15 minutos, pede para esperar (nem a senha certa entra)`, async () => {
    const { deps } = preparar({ erros: LIMITE_ERROS_SENHA });
    const resposta = await atenderAdmin(pedido('/entrar', { metodo: 'POST', corpo: { senha: SENHA } }), deps);
    expect(resposta.status).toBe(429);
    expect(await resposta.json()).toMatchObject({ erro: expect.stringMatching(/15 minutos/) });
  });

  it('sem senha configurada na Cloudflare, o painel fica fechado', async () => {
    const { deps } = preparar({ senha: undefined });
    const resposta = await atenderAdmin(pedido('/entrar', { metodo: 'POST', corpo: { senha: '' } }), deps);
    expect(resposta.status).toBe(503);
  });

  it('pedido vindo de outro site é recusado', async () => {
    const { deps } = preparar();
    const resposta = await atenderAdmin(
      pedido('/entrar', { metodo: 'POST', corpo: { senha: SENHA }, origem: 'https://outro.exemplo' }),
      deps,
    );
    expect(resposta.status).toBe(403);
  });

  it('sair apaga o cookie', async () => {
    const { deps } = preparar();
    const resposta = await atenderAdmin(pedido('/sair', { metodo: 'POST', cookie: await cookie() }), deps);
    expect(resposta.headers.get('set-cookie')).toMatch(/Max-Age=0/);
  });
});

describe('o resto do painel exige estar logado', () => {
  it('sem cookie, ou com cookie de senha antiga, não entra', async () => {
    const { deps } = preparar();
    expect((await atenderAdmin(pedido('/sugestoes'), deps)).status).toBe(401);
    expect((await atenderAdmin(pedido('/sugestoes', { cookie: await cookie('senha-antiga') }), deps)).status).toBe(401);
  });

  it('logado, confirma a sessão', async () => {
    const { deps } = preparar();
    expect((await atenderAdmin(pedido('/sessao', { cookie: await cookie() }), deps)).status).toBe(200);
  });
});

describe('lista e detalhe das sugestões', () => {
  it('lista as pendentes', async () => {
    const { deps } = preparar();
    const resposta = await atenderAdmin(pedido('/sugestoes', { cookie: await cookie() }), deps);
    const corpo = (await resposta.json()) as { sugestoes: { id: string }[] };
    expect(corpo.sugestoes.map((s) => s.id)).toEqual(['s1', 's2']);
  });

  it('hino novo: sugere o próximo número livre de cada hinário', async () => {
    const { deps } = preparar();
    const resposta = await atenderAdmin(pedido('/sugestoes/s1', { cookie: await cookie() }), deps);
    expect(await resposta.json()).toMatchObject({ sugestao: { id: 's1' }, numerosLivres: { hcc: 1, hc: 36, cc: 13 } });
  });

  it('correção: traz o cântico atual (para comparar) e a versão do arquivo', async () => {
    const { deps } = preparar();
    const resposta = await atenderAdmin(pedido('/sugestoes/s2', { cookie: await cookie() }), deps);
    expect(await resposta.json()).toMatchObject({
      atual: { sha: 'sha-1', hinario: 'hc', numero: 35, tom: 'C', texto: 'C            F\nPelo caminho vou' },
    });
  });

  it('sugestão que não existe: "não encontrada"', async () => {
    const { deps } = preparar();
    expect((await atenderAdmin(pedido('/sugestoes/nada', { cookie: await cookie() }), deps)).status).toBe(404);
  });
});

describe('aprovar e recusar', () => {
  const aprovarNovo = { hinario: 'hcc', titulo: 'Rio de Paz', numero: 36, tom: 'D', compasso: '4/4', bpm: null, cifra: 'D\nComo um rio' };

  it('aprovar cântico novo: grava o arquivo no GitHub e marca como aprovada', async () => {
    const { deps, gravados, sugestoes } = preparar();
    const resposta = await atenderAdmin(
      pedido('/sugestoes/s1/aprovar', { metodo: 'POST', corpo: aprovarNovo, cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(200);
    expect(gravados[0]?.caminho).toBe('src/content/canticos/hcc/036.yaml');
    expect(parse(gravados[0]?.texto ?? '')).toMatchObject({
      hinario: 'hcc',
      numero: 36,
      titulo: 'Rio de Paz',
      versoes: [{ tom: 'D', compasso: '4/4', chordpro: '[D]Como um rio' }],
    });
    expect(gravados[0]?.mensagem).toMatch(/Rio de Paz/);
    expect(sugestoes.get('s1')?.status).toBe('aprovada');
  });

  it('número já usado por outro cântico: explica e não grava', async () => {
    const { deps, gravados } = preparar();
    const resposta = await atenderAdmin(
      pedido('/sugestoes/s1/aprovar', { metodo: 'POST', corpo: { ...aprovarNovo, hinario: 'cc', numero: 12 }, cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(422);
    expect(await resposta.json()).toMatchObject({ erros: { numero: expect.stringMatching(/Cântico de Exemplo/) } });
    expect(gravados).toHaveLength(0);
  });

  it('o mesmo número em outro hinário pode', async () => {
    const { deps, gravados } = preparar();
    const resposta = await atenderAdmin(
      pedido('/sugestoes/s1/aprovar', { metodo: 'POST', corpo: { ...aprovarNovo, hinario: 'hcc', numero: 12 }, cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(200);
    expect(gravados[0]?.caminho).toBe('src/content/canticos/hcc/012.yaml');
  });

  it('hino novo sem hinário: pede para escolher', async () => {
    const { deps, gravados } = preparar();
    const { hinario: _h, ...semHinario } = aprovarNovo;
    const resposta = await atenderAdmin(
      pedido('/sugestoes/s1/aprovar', { metodo: 'POST', corpo: semHinario, cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(422);
    expect(await resposta.json()).toMatchObject({ erros: { hinario: 'Escolha o hinário.' } });
    expect(gravados).toHaveLength(0);
  });

  it('só a letra (sem acordes): aprova sem tom e sem compasso', async () => {
    const { deps, gravados } = preparar();
    const corpo = { ...aprovarNovo, tom: '', compasso: '', cifra: 'Como um rio de paz\nCorre em meu coração' };
    const resposta = await atenderAdmin(pedido('/sugestoes/s1/aprovar', { metodo: 'POST', corpo, cookie: await cookie() }), deps);
    expect(resposta.status).toBe(200);
    expect(parse(gravados[0]?.texto ?? '').versoes[0]).toEqual({ chordpro: 'Como um rio de paz\nCorre em meu coração' });
  });

  it('aprovar correção: grava por cima do arquivo, usando a versão que o admin viu', async () => {
    const { deps, gravados } = preparar();
    const corpo = { titulo: 'Paz no Caminho', numero: 35, tom: 'C', compasso: '3/4', bpm: 66, cifra: 'C\nPelo caminho sigo', sha: 'sha-1' };
    const resposta = await atenderAdmin(
      pedido('/sugestoes/s2/aprovar', { metodo: 'POST', corpo, cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(200);
    expect(gravados[0]).toMatchObject({ caminho: 'src/content/canticos/hc/035.yaml', sha: 'sha-1' });
    expect(parse(gravados[0]?.texto ?? '').versoes[0].chordpro).toBe('[C]Pelo caminho sigo');
  });

  it('o cântico mudou depois que o admin abriu a sugestão: avisa e não grava', async () => {
    const { deps, gravados } = preparar({ shaAtual: 'sha-novo' });
    const corpo = { titulo: 'Paz no Caminho', numero: 35, tom: 'C', compasso: '3/4', bpm: 66, cifra: 'C\nLuz', sha: 'sha-1' };
    const resposta = await atenderAdmin(
      pedido('/sugestoes/s2/aprovar', { metodo: 'POST', corpo, cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(409);
    expect(gravados).toHaveLength(0);
  });

  it('sem o token do GitHub configurado, avisa que não dá para aprovar', async () => {
    const { deps } = preparar({ semGithub: true });
    const resposta = await atenderAdmin(
      pedido('/sugestoes/s1/aprovar', { metodo: 'POST', corpo: aprovarNovo, cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(503);
  });

  it('recusar marca como recusada', async () => {
    const { deps, sugestoes } = preparar();
    const resposta = await atenderAdmin(
      pedido('/sugestoes/s1/recusar', { metodo: 'POST', cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(200);
    expect(sugestoes.get('s1')?.status).toBe('recusada');
  });

  it('sugestão já decidida não pode ser aprovada de novo', async () => {
    const { deps, sugestoes } = preparar();
    sugestoes.get('s1')!.status = 'recusada';
    const resposta = await atenderAdmin(
      pedido('/sugestoes/s1/aprovar', { metodo: 'POST', corpo: aprovarNovo, cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(409);
  });
});

describe('excluir cânticos do app', () => {
  it('lista os hinos do app por hinário (HCC, HC, CC) e por número', async () => {
    const { deps } = preparar();
    const resposta = await atenderAdmin(pedido('/canticos', { cookie: await cookie() }), deps);
    expect(resposta.status).toBe(200);
    const { canticos } = (await resposta.json()) as { canticos: { id: string }[] };
    expect(canticos.map((c) => c.id)).toEqual(['hc-012', 'hc-035', 'cc-012']);
  });

  it('sem estar logado, não lista nem exclui', async () => {
    const { deps, apagados } = preparar();
    expect((await atenderAdmin(pedido('/canticos'), deps)).status).toBe(401);
    expect((await atenderAdmin(pedido('/canticos/hc-035/excluir', { metodo: 'POST' }), deps)).status).toBe(401);
    expect(apagados).toHaveLength(0);
  });

  it('excluir: apaga o arquivo no GitHub (um commit), usando a versão atual do arquivo', async () => {
    const { deps, apagados } = preparar();
    const resposta = await atenderAdmin(
      pedido('/canticos/hc-035/excluir', { metodo: 'POST', cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(200);
    expect(apagados).toEqual([
      { caminho: 'src/content/canticos/hc/035.yaml', mensagem: expect.stringMatching(/Paz no Caminho/), sha: 'sha-1' },
    ]);
  });

  it('pedido vindo de outro site é recusado', async () => {
    const { deps, apagados } = preparar();
    const resposta = await atenderAdmin(
      pedido('/canticos/hc-035/excluir', { metodo: 'POST', cookie: await cookie(), origem: 'https://outro.site' }),
      deps,
    );
    expect(resposta.status).toBe(403);
    expect(apagados).toHaveLength(0);
  });

  it('cântico que não existe (ou já foi excluído): avisa', async () => {
    const { deps, apagados } = preparar();
    const resposta = await atenderAdmin(
      pedido('/canticos/hc-012/excluir', { metodo: 'POST', cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(404);
    expect(apagados).toHaveLength(0);
  });

  it('nome de arquivo estranho (tentando sair da pasta) é recusado', async () => {
    const { deps, apagados } = preparar();
    const resposta = await atenderAdmin(
      pedido('/canticos/..%2F..%2Fpackage/excluir', { metodo: 'POST', cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(404);
    expect(apagados).toHaveLength(0);
  });

  it('não deixa excluir o último cântico (o app ficaria vazio)', async () => {
    const { deps, apagados } = preparar({ soUmCantico: true });
    const resposta = await atenderAdmin(
      pedido('/canticos/hc-035/excluir', { metodo: 'POST', cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(409);
    expect(apagados).toHaveLength(0);
  });

  it('o arquivo mudou no meio do caminho: avisa e não apaga', async () => {
    const { deps, apagados } = preparar();
    deps.repositorio!.apagar = async () => ({ conflito: true });
    const resposta = await atenderAdmin(
      pedido('/canticos/hc-035/excluir', { metodo: 'POST', cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(409);
    expect(apagados).toHaveLength(0);
  });

  it('sem o token do GitHub configurado, avisa que não dá para excluir', async () => {
    const { deps } = preparar({ semGithub: true });
    const resposta = await atenderAdmin(
      pedido('/canticos/hc-035/excluir', { metodo: 'POST', cookie: await cookie() }),
      deps,
    );
    expect(resposta.status).toBe(503);
  });
});
