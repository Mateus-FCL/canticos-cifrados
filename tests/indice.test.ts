import { describe, expect, it } from 'vitest';
import { hinarioParaAdicionar, hinosDoHinario, lerIndice, type ItemIndice } from '../src/lib/indice';

const INDICE: ItemIndice[] = [
  { id: 'hc-002', hinario: 'hc', numero: 2, titulo: 'Segundo' },
  { id: 'cc-001', hinario: 'cc', numero: 1, titulo: 'Doxologia' },
  { id: 'hc-001', hinario: 'hc', numero: 1, titulo: 'Chuvas de Graça', tom: 'G' },
];

describe('ler o índice baixado', () => {
  it('aceita a lista do build', () => {
    expect(lerIndice(INDICE)).toEqual(INDICE);
    expect(lerIndice([])).toEqual([]);
  });

  it('recusa formato inesperado em vez de quebrar a tela', () => {
    expect(lerIndice(null)).toBeUndefined();
    expect(lerIndice({ setlists: [] })).toBeUndefined();
    expect(lerIndice([{ id: 'hc-001', hinario: 'xx', numero: 1, titulo: 'A' }])).toBeUndefined();
    expect(lerIndice([{ id: 'hc-001', hinario: 'hc', numero: '1', titulo: 'A' }])).toBeUndefined();
    expect(lerIndice([{ id: 'hc-001', hinario: 'hc', numero: 1, titulo: 'A', tom: 3 }])).toBeUndefined();
  });
});

describe('hinos de um hinário', () => {
  it('só os do hinário, em ordem de número', () => {
    expect(hinosDoHinario(INDICE, 'hc').map((h) => h.id)).toEqual(['hc-001', 'hc-002']);
    expect(hinosDoHinario(INDICE, 'hcc')).toEqual([]);
  });
});

describe('hinário aberto ao adicionar hinos', () => {
  it('o do último hino da setlist', () => {
    expect(hinarioParaAdicionar(INDICE, ['hc-001', 'cc-001'])).toBe('cc');
    expect(hinarioParaAdicionar(INDICE, ['cc-001', 'hc-002'])).toBe('hc');
  });

  it('ignora hino que saiu do app', () => {
    expect(hinarioParaAdicionar(INDICE, ['cc-001', 'hc-999'])).toBe('cc');
  });

  it('setlist vazia: o primeiro hinário que tem hinos', () => {
    expect(hinarioParaAdicionar(INDICE, [])).toBe('hc');
    expect(hinarioParaAdicionar([], [])).toBe('hcc');
  });
});
