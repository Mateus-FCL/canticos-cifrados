/**
 * Coloca as cifras das bases públicas nos hinos do app (src/content/canticos/<hinario>/<número>.yaml).
 *
 *   node scripts/importar-cifras.ts --harpa <js/hinos-data.js> --cantor <public/data/hinarios/cc.json>
 *
 * Troca a letra e a cifra (vêm juntas da base) e o tom; título, número e autores continuam os do app.
 * Não mexe em hino que já tem cifra (alguém pode ter corrigido pelo painel); para trocar mesmo assim,
 * use --sobrescrever. Passo a passo em docs/hinarios.md.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { parse, stringify } from 'yaml';
import { caminhoDoHino, hinarioPorId, idDoHino, type IdHinario } from '../src/lib/hinarios.ts';
import {
  cifraDaHarpa,
  cifraDoCantor,
  type HinoCifrado,
  type HinoDaHarpaCifrado,
  type HinoDoCantorCifrado,
} from '../src/lib/importar-cifras.ts';

const ORIGENS = {
  hc: 'https://github.com/alvares777-IA/harpa-crista',
  cc: 'https://github.com/ezequielbrilhantedev/mmibnm-app',
} as const;

const { values } = parseArgs({
  options: {
    harpa: { type: 'string' },
    cantor: { type: 'string' },
    sobrescrever: { type: 'boolean', default: false },
  },
});

/** O arquivo da Harpa é JavaScript ("var HINOS_DATA = [...];"): lê só a lista, como JSON, sem executar nada. */
function lerHarpa(caminho: string): HinoDaHarpaCifrado[] {
  const texto = readFileSync(caminho, 'utf8');
  const inicio = texto.indexOf('[', texto.indexOf('HINOS_DATA'));
  const fim = texto.indexOf('\n];', inicio);
  if (inicio < 0 || fim < 0) throw new Error(`Não achei a lista HINOS_DATA em ${caminho}.`);
  return JSON.parse(texto.slice(inicio, fim + 2)) as HinoDaHarpaCifrado[];
}

const lerCantor = (caminho: string) =>
  (JSON.parse(readFileSync(caminho, 'utf8')) as { hinos: HinoDoCantorCifrado[] }).hinos;

const cifras: { hinario: IdHinario; numero: number; cifra: HinoCifrado }[] = [];
if (values.harpa) {
  for (const item of lerHarpa(values.harpa)) {
    const cifra = cifraDaHarpa(item);
    if (cifra) cifras.push({ hinario: 'hc', numero: item.numero, cifra });
  }
}
if (values.cantor) {
  for (const item of lerCantor(values.cantor)) {
    const cifra = cifraDoCantor(item);
    if (cifra) cifras.push({ hinario: 'cc', numero: item.numero, cifra });
  }
}
if (cifras.length === 0) {
  console.error('Informe --harpa e/ou --cantor com o caminho dos arquivos (veja docs/hinarios.md).');
  process.exit(1);
}

interface Versao {
  tom?: string;
  compasso?: string;
  bpm?: number;
  chordpro: string;
  direitos?: Record<string, string>;
}

const raiz = join(import.meta.dirname, '..');
const revisar: string[] = [];
let gravados = 0;
let mantidos = 0;
let semArquivo = 0;
for (const { hinario, numero, cifra } of cifras) {
  const caminho = join(raiz, caminhoDoHino(idDoHino(hinario, numero)) ?? '');
  if (!existsSync(caminho)) {
    semArquivo++;
    continue;
  }
  const dados = parse(readFileSync(caminho, 'utf8')) as { titulo: string; versoes: Versao[] };
  const atual = dados.versoes[0];
  if (!atual || (atual.tom && !values.sobrescrever)) {
    mantidos++;
    continue;
  }
  // Sem tom não dá para ter acordes (o app não saberia trocar o tom): fica só a letra que já estava.
  if (!cifra.tom) {
    revisar.push(`- **${hinarioPorId(hinario)?.sigla} ${numero}** · ${dados.titulo}: ${cifra.revisar} (ficou sem cifra)`);
    continue;
  }
  const origem = ORIGENS[hinario as keyof typeof ORIGENS];
  dados.versoes[0] = {
    tom: cifra.tom,
    ...(atual.compasso ? { compasso: atual.compasso } : {}),
    ...(atual.bpm ? { bpm: atual.bpm } : {}),
    chordpro: cifra.chordpro,
    direitos: { ...atual.direitos, origemLetra: origem, origemCifra: origem },
  };
  const aviso = cifra.revisar ? `# Revisar: ${cifra.revisar}\n` : '';
  writeFileSync(
    caminho,
    `# Letra e cifra importadas da base pública (ver docs/hinarios.md).\n${aviso}${stringify(dados, { lineWidth: 0 })}`,
  );
  if (cifra.revisar) revisar.push(`- **${hinarioPorId(hinario)?.sigla} ${numero}** · ${dados.titulo}: ${cifra.revisar}`);
  gravados++;
}

const linhas = [
  '# Cifras para revisar',
  '',
  'Gerado por `scripts/importar-cifras.ts`. Nestes hinos a cifra da base pública veio incompleta ou com erro.',
  'Para arrumar: abra `/sugerir/?corrigir=<id do hino>` (ex.: `/sugerir/?corrigir=hc-001`), corrija e aprove no painel do admin.',
  '',
  ...revisar,
  '',
];
writeFileSync(join(raiz, 'docs', 'cifras-para-revisar.md'), linhas.join('\n'));

console.log(
  `${gravados} hinos com cifra, ${mantidos} já tinham cifra e ficaram como estavam, ` +
    `${semArquivo} sem arquivo no app, ${revisar.length} para revisar.`,
);
