import { describe, expect, it } from 'vitest';
import { lerChordpro } from '../src/lib/chordpro';
import { cifraDaHarpa, cifraDoCantor, limparAcordes } from '../src/lib/importar-cifras';

describe('acordes da base', () => {
  it('reescreve na cifra brasileira', () => {
    expect(limparAcordes('[Cmaj7]Luz [Bdim]da [A4]paz [A/C#]sem').chordpro).toBe('[C7M]Luz [B°]da [A4]paz [A/C#]sem');
  });

  it('tira o que não é acorde e anota', () => {
    expect(limparAcordes('[G]Deus [x2]pro[Coro]meteu')).toEqual({ chordpro: '[G]Deus prometeu', estranhos: ['x2', 'Coro'] });
  });
});

describe('Harpa Cristã', () => {
  const versos = [
    { tipo: 'verso', texto: 'Deus prometeu\nChuvas mandar' },
    { tipo: 'coro', texto: 'Chuvas de graça' },
    { tipo: 'verso', texto: 'Cristo nos tem\nO Consolador' },
  ];

  it('repete o coro depois de cada estrofe, como no resto da Harpa', () => {
    const hino = cifraDaHarpa({
      numero: 1,
      cifras: 'Tom: G\n\n[G]Deus prometeu\nChuvas man[D]dar\n\nCoro:\n[G]Chuvas de [C]graça\n\n[G]Cristo nos tem\nO Conso[D]lador',
      letra: { versos },
    });
    expect(hino).toEqual({
      tom: 'G',
      chordpro: [
        '[G]Deus prometeu\nChuvas man[D]dar',
        '{soc: Coro}\n[G]Chuvas de [C]graça\n{eoc}',
        '[G]Cristo nos tem\nO Conso[D]lador',
        '{soc: Coro}\n[G]Chuvas de [C]graça\n{eoc}',
      ].join('\n\n'),
    });
  });

  it('estrofe que a base não cifrou entra só com a letra, e o hino fica para revisar', () => {
    const hino = cifraDaHarpa({
      numero: 15,
      cifras: 'Tom: E\n\n[E]Deus prometeu\nChuvas mandar\n\nCoro:\n[E]Chuvas de graça',
      letra: { versos },
    });
    expect(hino?.chordpro).toContain('Cristo nos tem\nO Consolador');
    expect(hino?.revisar).toBe('só 2 de 3 partes têm cifra');
  });

  it('sem nenhum acorde: não muda o hino', () => {
    expect(cifraDaHarpa({ numero: 9, cifras: 'Em breve, as cifras…', letra: { versos } })).toBeUndefined();
  });

  it('tom estranho fica em branco e vai para revisão', () => {
    const hino = cifraDaHarpa({ numero: 2, cifras: 'Tom: ?\n\n[G]Deus prometeu', letra: { versos: versos.slice(0, 1) } });
    expect(hino?.tom).toBe('');
    expect(hino?.revisar).toMatch(/tom/);
  });
});

describe('Cantor Cristão', () => {
  it('estrofes e coro na ordem do hinário, com o coro marcado', () => {
    const hino = cifraDoCantor({
      numero: 1,
      tom: 'D',
      partes: [
        { tipo: 'estrofe', linhas: ['[D]A Ti, ó [Bm]Deus', '[G]Pai'] },
        { tipo: 'coro', linhas: ['[A]Aleluia!'] },
        { tipo: 'estrofe', linhas: ['[D]A Ti, Deus Filho'] },
      ],
    });
    expect(hino).toEqual({
      tom: 'D',
      chordpro: '[D]A Ti, ó [Bm]Deus\n[G]Pai\n\n{soc: Coro}\n[A]Aleluia!\n{eoc}\n\n[D]A Ti, Deus Filho',
    });
  });

  it('o app lê o resultado: coro como seção e acordes reconhecidos', () => {
    const hino = cifraDoCantor({
      numero: 1,
      tom: 'D',
      partes: [
        { tipo: 'estrofe', linhas: ['[D]A [A/C#]Ti, ó [Bm]Deus, [A4]bom'] },
        { tipo: 'coro', linhas: ['[A]A-[A/G]A-[D/F#]le[Bm]luia!'] },
      ],
    });
    const secoes = lerChordpro(hino?.chordpro ?? '');
    expect(secoes).toHaveLength(2);
    const acordes = secoes.flatMap((s) => s.linhas.flatMap((l) => l.segmentos.filter((seg) => seg.acorde)));
    expect(acordes.every((seg) => !seg.naoAcorde)).toBe(true);
  });
});
