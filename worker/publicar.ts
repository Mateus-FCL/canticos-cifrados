/**
 * Transforma a sugestão aprovada no arquivo do hino (src/content/canticos/<hinario>/<número>.yaml).
 * Lógica pura: quem grava no GitHub é o servidor (worker/github.ts).
 */
import { parse, parseDocument, stringify } from 'yaml';
import { canticoSchema } from '../src/lib/cantico';
import type { IdHinario } from '../src/lib/hinarios';

export interface DadosAprovados {
  hinario: IdHinario;
  numero: number;
  titulo: string;
  /** Sem tom e compasso: hino só com a letra, ainda sem cifra. */
  tom?: string;
  compasso?: string;
  bpm?: number;
  /** Já convertido para ChordPro. */
  chordpro: string;
}

/** Próximo número depois do maior (do mesmo hinário). */
export function numeroLivre(numeros: readonly number[]): number {
  return numeros.length === 0 ? 1 : Math.max(...numeros) + 1;
}

export function montarYamlNovo(d: DadosAprovados): string {
  const versao = {
    ...(d.tom ? { tom: d.tom } : {}),
    ...(d.compasso ? { compasso: d.compasso } : {}),
    ...(d.bpm === undefined ? {} : { bpm: d.bpm }),
    chordpro: d.chordpro,
  };
  const cantico = {
    hinario: d.hinario,
    numero: d.numero,
    titulo: d.titulo,
    versoes: [versao],
  };
  return `# Sugerido pelo app e aprovado pelo admin.\n${stringify(cantico)}`;
}

/**
 * Correção: troca só os campos aprovados e mantém o resto do arquivo (comentários, autores, direitos…).
 * Hinário e número não mudam: são o endereço do hino (o nome do arquivo).
 */
export function atualizarYaml(textoAtual: string, d: Omit<DadosAprovados, 'hinario' | 'numero'>): string {
  const doc = parseDocument(textoAtual);
  doc.set('titulo', d.titulo);
  for (const campo of ['tom', 'compasso'] as const) {
    const valor = d[campo];
    if (valor) doc.setIn(['versoes', 0, campo], valor);
    else doc.deleteIn(['versoes', 0, campo]);
  }
  if (d.bpm === undefined) doc.deleteIn(['versoes', 0, 'bpm']);
  else doc.setIn(['versoes', 0, 'bpm'], d.bpm);
  doc.setIn(['versoes', 0, 'chordpro'], d.chordpro);
  return doc.toString();
}

/** Mensagem do primeiro problema, ou undefined se o app aceita o arquivo. */
export function validarYaml(texto: string): string | undefined {
  const resultado = canticoSchema.safeParse(parse(texto));
  if (resultado.success) return undefined;
  const [problema] = resultado.error.issues;
  return problema ? `${problema.path.join('.')}: ${problema.message}` : 'arquivo inválido';
}
