import { describe, expect, it } from 'vitest';
import { caminhoDoHino, HINARIOS, idDoArquivo, idDoHino, lerIdDoHino, rotuloDoHino } from '../src/lib/hinarios';

describe('hinários', () => {
  it('são HCC, HC e CC, nessa ordem, com o nome completo', () => {
    expect(HINARIOS.map((h) => `${h.sigla}: ${h.nome}`)).toEqual([
      'HCC: Hinário para o Culto Cristão',
      'HC: Harpa Cristã',
      'CC: Cantor Cristão',
    ]);
  });
});

describe('id de cada hino', () => {
  it('junta o hinário e o número com 3 dígitos', () => {
    expect(idDoHino('hc', 1)).toBe('hc-001');
    expect(idDoHino('hcc', 613)).toBe('hcc-613');
  });

  it('lê de volta o hinário e o número', () => {
    expect(lerIdDoHino('hc-015')).toEqual({ hinario: 'hc', numero: 15 });
    expect(lerIdDoHino('hcc-001')).toEqual({ hinario: 'hcc', numero: 1 });
  });

  it('id em outro formato não é de hino', () => {
    for (const id of ['paz-no-caminho', 'hc-1', 'xx-001', '../hc-001', 'hc-001/']) {
      expect(lerIdDoHino(id), id).toBeUndefined();
    }
  });

  it('vem do caminho do arquivo (pasta do hinário + número)', () => {
    expect(idDoArquivo('hc/001.yaml')).toBe('hc-001');
    expect(idDoArquivo('src/content/canticos/cc/581.yaml')).toBe('cc-581');
    expect(idDoArquivo('hcc\\045.yaml')).toBe('hcc-045');
  });

  it('dá o caminho do arquivo no repositório', () => {
    expect(caminhoDoHino('hc-001')).toBe('src/content/canticos/hc/001.yaml');
    expect(caminhoDoHino('../../package')).toBeUndefined();
  });

  it('rótulo curto: sigla e número', () => {
    expect(rotuloDoHino('hc-015')).toBe('HC 15');
    expect(rotuloDoHino('outro')).toBeUndefined();
  });
});
