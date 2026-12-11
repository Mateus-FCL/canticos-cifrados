import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { atualizarYaml, montarYamlNovo, numeroLivre, validarYaml } from '../worker/publicar';

const dados = {
  hinario: 'hcc' as const,
  numero: 91,
  titulo: 'Rio de Paz',
  tom: 'D',
  compasso: '4/4',
  bpm: 72,
  chordpro: '{c: Estrofe 1}\n[D]Como um rio de [G]paz',
};

describe('número sugerido para o hino novo', () => {
  it('é o próximo depois do maior', () => {
    expect(numeroLivre([12, 90, 35])).toBe(91);
    expect(numeroLivre([])).toBe(1);
  });
});

describe('arquivo do hino novo', () => {
  it('tem os campos no formato do app e passa na conferência', () => {
    const texto = montarYamlNovo(dados);
    expect(parse(texto)).toEqual({
      hinario: 'hcc',
      numero: 91,
      titulo: 'Rio de Paz',
      versoes: [{ tom: 'D', compasso: '4/4', bpm: 72, chordpro: dados.chordpro }],
    });
    expect(validarYaml(texto)).toBeUndefined();
  });

  it('só com a letra: sem tom, compasso nem BPM', () => {
    const { tom: _t, compasso: _c, bpm: _b, ...soLetra } = dados;
    const texto = montarYamlNovo({ ...soLetra, chordpro: 'Como um rio de paz' });
    expect(parse(texto).versoes[0]).toEqual({ chordpro: 'Como um rio de paz' });
    expect(validarYaml(texto)).toBeUndefined();
  });
});

describe('correção de um hino que já existe', () => {
  const atual = [
    '# Comentário que precisa ficar.',
    'hinario: hc',
    'numero: 35',
    'titulo: Paz no Caminho',
    'pessoas: [Fulano (1850-1920)]',
    'versoes:',
    '  - tom: C',
    '    compasso: 3/4',
    '    bpm: 66',
    '    chordpro: |',
    '      [C]Pelo caminho [F]vou',
    '    direitos:',
    '      origemLetra: base pública',
    '',
  ].join('\n');

  it('troca só o que o admin aprovou e guarda o resto (comentários, autores, direitos)', () => {
    const texto = atualizarYaml(atual, { ...dados, titulo: 'Paz no Caminho', bpm: 70 });
    expect(texto).toContain('# Comentário que precisa ficar.');
    const lido = parse(texto);
    expect(lido).toMatchObject({ hinario: 'hc', numero: 35, pessoas: ['Fulano (1850-1920)'] });
    expect(lido.versoes[0]).toMatchObject({ tom: 'D', compasso: '4/4', bpm: 70, chordpro: dados.chordpro });
    expect(lido.versoes[0].direitos).toEqual({ origemLetra: 'base pública' });
  });

  it('tom, compasso ou BPM apagados saem do arquivo (hino volta a ser só letra)', () => {
    const { tom: _t, compasso: _c, bpm: _b, ...soLetra } = dados;
    const lido = parse(atualizarYaml(atual, { ...soLetra, chordpro: 'Pelo caminho vou' }));
    expect(lido.versoes[0]).not.toHaveProperty('tom');
    expect(lido.versoes[0]).not.toHaveProperty('compasso');
    expect(lido.versoes[0]).not.toHaveProperty('bpm');
  });
});

describe('conferência antes de publicar', () => {
  it('explica o problema quando o arquivo não seria aceito pelo app', () => {
    expect(validarYaml(montarYamlNovo({ ...dados, tom: 'H' }))).toMatch(/tom/);
  });

  it('cifra com acordes e sem tom é recusada', () => {
    const { tom: _t, ...semTom } = dados;
    expect(validarYaml(montarYamlNovo(semTom))).toMatch(/tom/);
  });
});
