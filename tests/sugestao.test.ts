import { describe, expect, it } from 'vitest';
import { COMPASSOS, TONS, errosDaSugestao, type Sugestao } from '../src/lib/sugestao';

const valida: Sugestao = {
  tipo: 'novo',
  hinario: 'hc',
  titulo: 'Grande é o Senhor',
  cifra: 'G        D\nGrande é o Senhor',
  tom: 'G',
  compasso: '4/4',
  bpm: 72,
};

describe('listas do formulário', () => {
  it('tem os 12 tons maiores e os 12 menores, no formato do app', () => {
    expect(TONS).toHaveLength(24);
    expect(TONS).toContain('F#');
    expect(TONS).toContain('Bbm');
    for (const tom of TONS) expect(tom).toMatch(/^[A-G](#|b)?m?$/);
  });

  it('tem os compassos mais comuns', () => {
    expect(COMPASSOS).toEqual(expect.arrayContaining(['4/4', '3/4', '6/8']));
  });
});

describe('o que falta preencher na sugestão', () => {
  it('sugestão completa não tem erro', () => {
    expect(errosDaSugestao(valida)).toEqual({});
  });

  it('pede título e cifra, em palavras simples', () => {
    const erros = errosDaSugestao({ ...valida, titulo: '  ', cifra: '' });
    expect(erros.titulo).toBe('Escreva o nome da música.');
    expect(erros.cifra).toBe('Cole a letra do hino (com os acordes, se tiver).');
  });

  it('confere o tom, o compasso e o BPM', () => {
    const erros = errosDaSugestao({ ...valida, tom: 'H', compasso: '5/9', bpm: 12 });
    expect(Object.keys(erros).sort()).toEqual(['bpm', 'compasso', 'tom']);
    expect(erros.bpm).toBe('O BPM fica entre 30 e 300.');
  });

  it('só a letra (sem acordes): tom e compasso podem ficar em branco', () => {
    expect(errosDaSugestao({ ...valida, cifra: 'Grande é o Senhor\nE mui digno de louvor', tom: '', compasso: '' })).toEqual({});
  });

  it('com acordes, tom e compasso em branco são cobrados', () => {
    expect(Object.keys(errosDaSugestao({ ...valida, tom: '', compasso: '' })).sort()).toEqual(['compasso', 'tom']);
  });

  it('BPM em branco é aceito (a pessoa pode não saber)', () => {
    const { bpm: _semBpm, ...semBpm } = valida;
    expect(errosDaSugestao(semBpm)).toEqual({});
  });

  it('limita o tamanho dos textos', () => {
    expect(errosDaSugestao({ ...valida, cifra: 'a'.repeat(30_001) }).cifra).toMatch(/muito grande/);
    expect(errosDaSugestao({ ...valida, titulo: 'a'.repeat(121) }).titulo).toMatch(/muito grande/);
  });

  it('correção precisa dizer qual hino', () => {
    expect(errosDaSugestao({ ...valida, tipo: 'correcao' }).canticoId).toBeDefined();
    expect(errosDaSugestao({ ...valida, tipo: 'correcao', canticoId: 'hc-015' })).toEqual({});
  });

  it('hino novo precisa dizer o hinário', () => {
    const { hinario: _semHinario, ...semHinario } = valida;
    expect(errosDaSugestao(semHinario).hinario).toBe('Escolha o hinário.');
    expect(errosDaSugestao({ ...valida, hinario: 'xyz' }).hinario).toBe('Escolha o hinário.');
  });

  it('correção não pede o hinário (o hino continua onde está)', () => {
    const { hinario: _semHinario, ...semHinario } = valida;
    expect(errosDaSugestao({ ...semHinario, tipo: 'correcao', canticoId: 'hc-015' })).toEqual({});
  });

  it('o número do hino é opcional, mas tem que ser um número de hino', () => {
    expect(errosDaSugestao({ ...valida, numero: 15 })).toEqual({});
    for (const numero of [0, -3, 2.5, 10_000, NaN]) {
      expect(errosDaSugestao({ ...valida, numero }).numero, String(numero)).toMatch(/só o número/);
    }
  });
});
