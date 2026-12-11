/**
 * Converte as bases públicas de hinos (JSON) para o formato do app: título, letra em ChordPro
 * (por enquanto sem acordes) e autores. Lógica pura: quem lê e grava os arquivos é
 * scripts/importar-hinos.mjs.
 */
import type { IdHinario } from './hinarios';

export interface HinoImportado {
  hinario: IdHinario;
  numero: number;
  titulo: string;
  /** Letra em ChordPro: estrofes separadas por linha em branco, coro marcado. */
  chordpro: string;
  /** Autores, tradutores e compositores, como vieram na base. */
  pessoas: string[];
  /** Motivo para alguém conferir este hino à mão. */
  revisar?: string;
}

/** Palavras que ficam em minúsculas no meio do título. */
const PEQUENAS = new Set([
  'a', 'à', 'ao', 'aos', 'as', 'às', 'com', 'da', 'das', 'de', 'do', 'dos', 'e', 'em', 'na', 'nas',
  'no', 'nos', 'o', 'os', 'ou', 'para', 'pela', 'pelas', 'pelo', 'pelos', 'por', 'pra', 'prá', 'que', 'um', 'uma',
]);

const ROMANO = /^(i{1,3}|iv|v|vi{1,3}|ix|x)$/i;

/** "GLÓRIA AO SENHOR" → "Glória ao Senhor". Título que já tem minúsculas fica como está. */
export function tituloBonito(bruto: string): string {
  const titulo = bruto.trim().replace(/\s+/g, ' ');
  if (/\p{Ll}/u.test(titulo)) return titulo;
  return titulo
    .toLocaleLowerCase('pt-BR')
    .split(' ')
    .map((palavra, i) => {
      if (i > 0 && ROMANO.test(palavra)) return palavra.toUpperCase();
      if (i > 0 && PEQUENAS.has(palavra)) return palavra;
      return palavra.charAt(0).toLocaleUpperCase('pt-BR') + palavra.slice(1);
    })
    .join(' ');
}

const ENTIDADES: Record<string, string> = { amp: '&', quot: '"', apos: "'", nbsp: ' ', lt: '<', gt: '>', '#39': "'" };

/** Uma linha de letra limpa: sem HTML, sem caracteres que o ChordPro leria como acorde ou comando. */
function limparLinha(linha: string): string {
  return linha
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#39|[a-z]+);/gi, (inteira, nome: string) => ENTIDADES[nome.toLowerCase()] ?? inteira)
    .replace(/[[{]/g, '(')
    .replace(/[\]}]/g, ')')
    .replace(/\s+/g, ' ')
    .trim();
}

function linhasDe(texto: string): string[] {
  return texto
    .split(/<br\s*\/?>|\r?\n/i)
    .map(limparLinha)
    .filter(Boolean);
}

// ---- Harpa Cristã: {"1": {"hino": "1 - Chuvas de Graça", "coro": "...", "verses": {"1": "..."}}}

export interface HinoDaHarpa {
  hino: string;
  coro?: string;
  verses: Record<string, string>;
}

/** Na Harpa o coro se canta depois de cada estrofe; o app mostra assim, já marcado. */
export function hinoDaHarpa(numero: number, item: HinoDaHarpa): HinoImportado {
  const titulo = tituloBonito(item.hino.replace(/^\s*\d+\s*[-–.]\s*/, ''));
  const pessoas: string[] = [];
  // "Autor: Fanny Crosby" no meio da letra vai para os autores.
  const semAutor = (linhas: string[]) =>
    linhas.filter((linha) => {
      const autor = /^autor(es)?\s*:\s*(.+)$/i.exec(linha)?.[2];
      if (autor) pessoas.push(autor);
      return !autor;
    });
  const coro = item.coro ? semAutor(linhasDe(item.coro)) : [];
  const estrofes = Object.entries(item.verses)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([, texto]) => semAutor(linhasDe(texto)))
    .filter((linhas) => linhas.length > 0);

  const blocos = estrofes.flatMap((estrofe) =>
    coro.length > 0 ? [estrofe.join('\n'), ['{soc: Coro}', ...coro, '{eoc}'].join('\n')] : [estrofe.join('\n')],
  );
  const hino: HinoImportado = { hinario: 'hc', numero, titulo, chordpro: blocos.join('\n\n'), pessoas };
  if (estrofes.length === 0) hino.revisar = 'Sem letra na base.';
  return hino;
}

// ---- Cantor Cristão: [{"id": 1, "title": "ANTÍFONA", "lyrics": "...\n\n\nWilliam H.Monk (1823-1889)"}]

export interface HinoDoCantor {
  id: number;
  title: string;
  lyrics: string;
}

/** Linha com as datas de alguém: "(1823-1889)", "( ? -1793)", "(século XV)", "1827/1874". */
const DATAS = /\(\s*(\d{4}|\?|s[ée]culo)|\b\d{4}\s*[-/–]/i;
/** Linha de créditos mesmo sem datas: "Melodia Inglesa", "Trad. …", "Anônimo". */
const CREDITO = /^(melodia|trad|adap|anon|an[ôo]nimo|desconhecido|m[úu]sica|letra|arr)/i;
/** Créditos da gravação de áudio do site de onde a base veio, não do hino. */
const GRAVACAO = /\b(mp3|midi?)\b/i;
const MARCA_CORO = /^\(\s*coro\s*\)$/i;

/** O último bloco é de créditos: curto e com datas, ou só com linhas de créditos. */
function ehCreditos(bloco: string[]): boolean {
  return bloco.length <= 5 && (bloco.some((l) => DATAS.test(l)) || bloco.every((l) => CREDITO.test(l) || DATAS.test(l)));
}

export function hinoDoCantor(item: HinoDoCantor): HinoImportado {
  const blocos = item.lyrics
    .trim()
    .split(/\r?\n\s*\r?\n/)
    .map((bloco) => bloco.split(/\r?\n/).map(limparLinha).filter(Boolean))
    .filter((linhas) => linhas.length > 0);

  // Créditos: o último bloco, quando é de créditos (ver ehCreditos).
  const ultimo = blocos.at(-1);
  const pessoas = ultimo && blocos.length > 1 && ehCreditos(ultimo) ? (blocos.pop() ?? []).filter((l) => !GRAVACAO.test(l)) : [];

  const secoes = blocos.map((linhas) =>
    MARCA_CORO.test(linhas[0] ?? '') ? ['{c: Coro}', ...linhas.slice(1)].join('\n') : linhas.join('\n'),
  );

  const hino: HinoImportado = {
    hinario: 'cc',
    numero: item.id,
    titulo: tituloBonito(item.title),
    chordpro: secoes.join('\n\n'),
    pessoas,
  };
  const linhasDaLetra = blocos.flat().length;
  if (linhasDaLetra === 0) hino.revisar = 'Sem letra na base.';
  else if (linhasDaLetra < 4) {
    const separado = separarLetraGrudada(blocos.flat().join(' '));
    hino.chordpro = separado.linhas.join('\n');
    hino.pessoas = separado.pessoas;
    hino.revisar = 'A letra veio sem as quebras de linha: foi separada automaticamente, mas as estrofes não. Confira.';
  }
  return hino;
}

/**
 * Letra que veio numa linha só ("aleluia;Sobre a morte"): corta onde uma minúscula ou pontuação
 * encosta numa maiúscula. Não corta "dEle", "nEle" nem iniciais ("J.S.Fearis").
 * Linhas de créditos que sobrarem no fim saem da letra.
 */
export function separarLetraGrudada(texto: string): { linhas: string[]; pessoas: string[] } {
  const linhas = texto
    .replace(/(?<=[\p{Ll},;.!?:)])(?<!(?:^|\s)[dn])(?<!\b\p{Lu}\.)(?=\p{Lu}|\d+a\.\s)/gu, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const pessoas: string[] = [];
  while (linhas.length > 1) {
    const ultima = linhas.at(-1) ?? '';
    // Um nome sem datas logo depois de outro com datas ("…(1856-1932)", "Ina Duley Ogden") também é crédito.
    const nomeDepoisDeCredito = DATAS.test(linhas.at(-2) ?? '') && !/[,;.!?:]/.test(ultima);
    if (!(DATAS.test(ultima) || CREDITO.test(ultima) || GRAVACAO.test(ultima) || nomeDepoisDeCredito)) break;
    linhas.pop();
    // "3a. Charles Wesley": o "3a." é a estrofe onde ele entra, não faz parte do nome.
    if (!GRAVACAO.test(ultima)) pessoas.unshift(ultima.replace(/^\d+a\.\s*/, ''));
  }
  return { linhas, pessoas };
}

// ---- Hinário para o Culto Cristão: arquivos OpenLyrics (XML) do OpenLP, um por número.
// <songbook entry="009"/>, <verseOrder>v1 c1 v2 c1</verseOrder>, <verse name="v1"><lines>a<br/>b</lines></verse>

/**
 * Um arquivo do HCC vira um hino, na ordem de canto do arquivo (o coro se repete onde o hinário manda).
 * Leitura bíblica (o HCC tem 172 entre os hinos) não é hino: devolve undefined.
 */
export function hinoDoHcc(xml: string): HinoImportado | undefined {
  const autores = [...xml.matchAll(/<author>([^<]*)<\/author>/g)].map((m) => limparLinha(m[1] ?? ''));
  if (autores.some((a) => /leitura b[íi]blica/i.test(a))) return undefined;
  const numero = Number(/<songbook\b[^>]*\bentry="(\d+)"/.exec(xml)?.[1]);
  const tituloBruto = limparLinha(/<title>([^<]*)<\/title>/.exec(xml)?.[1] ?? '');
  if (!Number.isInteger(numero) || numero < 1 || !tituloBruto) return undefined;

  const partes = new Map<string, string[]>();
  for (const [, nome = '', corpo = ''] of xml.matchAll(/<verse name="([^"]+)"[^>]*>([\s\S]*?)<\/verse>/g)) {
    const linhas = [...corpo.matchAll(/<lines\b[^>]*>([\s\S]*?)<\/lines>/g)]
      .flatMap((m) => (m[1] ?? '').split(/<br\s*\/?>/))
      .map(limparLinha)
      .filter(Boolean);
    if (linhas.length > 0) partes.set(nome, linhas);
  }
  const ordem = (/<verseOrder>([^<]*)<\/verseOrder>/.exec(xml)?.[1] ?? '').split(/\s+/).filter((n) => partes.has(n));
  const blocos = (ordem.length > 0 ? ordem : [...partes.keys()]).map((nome) => {
    const linhas = partes.get(nome) ?? [];
    if (nome.startsWith('c')) return ['{soc: Coro}', ...linhas, '{eoc}'].join('\n');
    if (nome.startsWith('e')) return ['{c: Final}', ...linhas].join('\n');
    return linhas.join('\n');
  });

  const hino: HinoImportado = {
    hinario: 'hcc',
    numero,
    // "HCC 009 Louvamos-te, ó Deus" → "Louvamos-te, ó Deus"
    titulo: tituloBonito(tituloBruto.replace(/^HCC\s*\d+\s*/i, '')),
    chordpro: blocos.join('\n\n'),
    pessoas: autores.filter(Boolean),
  };
  if (blocos.length === 0) hino.revisar = 'Sem letra na base.';
  return hino;
}
