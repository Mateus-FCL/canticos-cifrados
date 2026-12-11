import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { canticoSchema } from '../src/lib/cantico';
import { lerChordpro } from '../src/lib/chordpro';
import { HINARIOS, idDoArquivo, idDoHino } from '../src/lib/hinarios';

const pasta = new URL('../src/content/canticos/', import.meta.url);
const pastas = readdirSync(pasta, { withFileTypes: true });
const arquivos = pastas
  .filter((p) => p.isDirectory())
  .flatMap((p) => readdirSync(new URL(`${p.name}/`, pasta)).map((nome) => `${p.name}/${nome}`));
const hinos = arquivos
  .filter((nome) => nome.endsWith('.yaml'))
  .map((nome) => ({ nome, dados: canticoSchema.parse(parse(readFileSync(new URL(nome, pasta), 'utf8'))) }));

describe('conteúdo em src/content/canticos', () => {
  it('tem hinos', () => {
    expect(hinos.length).toBeGreaterThan(0);
  });

  it('só pastas de hinário, sem arquivo solto (ele não apareceria no app)', () => {
    expect(pastas.filter((p) => !p.isDirectory()).map((p) => p.name)).toEqual([]);
    const ids = HINARIOS.map((h) => h.id as string);
    expect(pastas.map((p) => p.name).filter((nome) => !ids.includes(nome))).toEqual([]);
  });

  it('cada arquivo é <hinário>/<número com 3 dígitos>.yaml e bate com o que está dentro', () => {
    for (const { nome, dados } of hinos) {
      expect(nome, nome).toMatch(/^(hcc|hc|cc)\/\d{3,}\.yaml$/);
      expect(idDoArquivo(nome), nome).toBe(idDoHino(dados.hinario, dados.numero));
    }
    expect(arquivos.filter((nome) => !nome.endsWith('.yaml'))).toEqual([]);
  });

  it('todo acorde entre colchetes é um acorde reconhecido', () => {
    for (const { nome, dados } of hinos) {
      for (const versao of dados.versoes) {
        const estranhos = lerChordpro(versao.chordpro)
          .flatMap((s) => s.linhas)
          .flatMap((l) => l.segmentos)
          .filter((s) => s.naoAcorde)
          .map((s) => s.acorde);
        expect(estranhos, `${nome}: acordes não reconhecidos`).toEqual([]);
      }
    }
  });
});
