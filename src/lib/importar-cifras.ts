/**
 * Converte as cifras das bases públicas para o ChordPro do app (ver docs/hinarios.md).
 * A letra vem junto com os acordes, da mesma base: assim cada acorde fica na sílaba certa.
 * Lógica pura, sem arquivos; quem grava é scripts/importar-cifras.ts.
 */
import { normalizarAcorde } from './acorde.ts'; // com .ts: o script do Node importa este arquivo direto

export interface HinoCifrado {
  tom: string;
  chordpro: string;
  /** Motivo para alguém conferir à mão (ex.: estrofes sem cifra, acorde que não foi entendido). */
  revisar?: string;
}

const TOM = /^[A-G](#|b)?m?$/;

/**
 * Reescreve cada [acorde] na cifra brasileira. O que não é acorde (erro da base) sai da cifra,
 * para a letra continuar certa, e fica anotado para revisão.
 */
export function limparAcordes(chordpro: string): { chordpro: string; estranhos: string[] } {
  const estranhos: string[] = [];
  const limpo = chordpro.replace(/\[([^\]]*)\]/g, (_, acorde: string) => {
    const certo = normalizarAcorde(acorde);
    if (certo) return `[${certo}]`;
    estranhos.push(acorde);
    return '';
  });
  return { chordpro: limpo, estranhos };
}

const temAcorde = (texto: string) => /\[[^\]]+\]/.test(texto);

/** Junta as anotações de revisão e confere o tom. */
function fechar(tomBruto: string, blocos: string[], avisos: string[]): HinoCifrado {
  const { chordpro, estranhos } = limparAcordes(blocos.join('\n\n'));
  if (estranhos.length > 0) avisos.push(`acordes não entendidos e tirados: ${[...new Set(estranhos)].join(', ')}`);
  const tom = TOM.test(tomBruto.trim()) ? tomBruto.trim() : '';
  if (!tom) avisos.push(`tom "${tomBruto}" não entendido`);
  const hino: HinoCifrado = { tom, chordpro };
  if (avisos.length > 0) hino.revisar = avisos.join('; ');
  return hino;
}

// ---- Harpa Cristã: js/hinos-data.js de alvares777-IA/harpa-crista

export interface HinoDaHarpaCifrado {
  numero: number;
  /** "Tom: G\n\n[G]Deus prometeu…\n\nCoro:\n[G]Chuvas…" (blocos separados por linha em branco). */
  cifras: string;
  letra: { versos: { tipo: string; texto: string }[] };
}

const ROTULO_CORO = /^\s*coro\s*:?\s*$/i;

/**
 * Na Harpa o coro se canta depois de cada estrofe, e o app mostra assim (como na importação da letra).
 * A base cifra os blocos na ordem da letra; quando só a 1ª estrofe e o coro vêm cifrados,
 * as outras estrofes entram só com a letra.
 */
export function cifraDaHarpa(item: HinoDaHarpaCifrado): HinoCifrado | undefined {
  if (!temAcorde(item.cifras)) return undefined;
  const tom = /^\s*Tom:\s*(\S+)/i.exec(item.cifras)?.[1] ?? '';
  const blocos = item.cifras
    .replace(/^\s*Tom:.*$/im, '')
    .split(/\n\s*\n/)
    .map((b) => b.split('\n').filter((l) => l.trim() !== '' && !ROTULO_CORO.test(l)))
    .filter((b) => b.length > 0);

  const avisos: string[] = [];
  const versos = item.letra.versos;
  const partes = versos.map((verso, i) => ({
    coro: verso.tipo === 'coro',
    linhas: blocos[i] ?? verso.texto.split('\n').filter((l) => l.trim() !== ''),
  }));
  if (blocos.length < versos.length) avisos.push(`só ${blocos.length} de ${versos.length} partes têm cifra`);
  if (blocos.length > versos.length) avisos.push(`a cifra tem ${blocos.length} partes e a letra ${versos.length}`);

  const coro = partes.find((p) => p.coro)?.linhas ?? [];
  const estrofes = partes.filter((p) => !p.coro).map((p) => p.linhas);
  const comCoro = (estrofe: string[]) =>
    coro.length > 0 ? [estrofe.join('\n'), ['{soc: Coro}', ...coro, '{eoc}'].join('\n')] : [estrofe.join('\n')];
  const saida = estrofes.length > 0 ? estrofes.flatMap(comCoro) : [['{soc: Coro}', ...coro, '{eoc}'].join('\n')];
  return fechar(tom, saida, avisos);
}

// ---- Cantor Cristão: public/data/hinarios/cc.json de ezequielbrilhantedev/mmibnm-app

export interface HinoDoCantorCifrado {
  numero: number;
  tom: string;
  partes: { tipo: string; linhas: string[] }[];
}

/** No Cantor Cristão o coro aparece uma vez, no lugar em que o hinário imprime. */
export function cifraDoCantor(item: HinoDoCantorCifrado): HinoCifrado | undefined {
  if (!item.partes.some((p) => p.linhas.some(temAcorde))) return undefined;
  const blocos = item.partes
    .map((parte) => {
      const linhas = parte.linhas.filter((l) => l.trim() !== '');
      return parte.tipo === 'coro' ? ['{soc: Coro}', ...linhas, '{eoc}'] : linhas;
    })
    .filter((linhas) => linhas.length > 0)
    .map((linhas) => linhas.join('\n'));
  const avisos: string[] = [];
  const semCifra = item.partes.filter((p) => !p.linhas.some(temAcorde)).length;
  if (semCifra > 0) avisos.push(`${semCifra} de ${item.partes.length} partes sem cifra`);
  return fechar(item.tom, blocos, avisos);
}
