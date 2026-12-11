/**
 * Grava os hinos das bases públicas como arquivos do app (src/content/canticos/<hinario>/<número>.yaml).
 *
 *   node scripts/importar-hinos.ts --harpa <harpa_crista_640_hinos.json> --cantor <hinos.json> --hcc <pasta hcc_xml>
 *
 * Não apaga nem troca hinos que já existem (alguém pode ter colocado a cifra neles);
 * para trocar mesmo assim, use --sobrescrever. Passo a passo em docs/hinarios.md.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { stringify } from 'yaml';
import { caminhoDoHino, hinarioPorId, idDoHino } from '../src/lib/hinarios.ts';
import {
  hinoDaHarpa,
  hinoDoCantor,
  hinoDoHcc,
  type HinoDaHarpa,
  type HinoDoCantor,
  type HinoImportado,
} from '../src/lib/importar-hinos.ts';

const ORIGENS = {
  hc: 'https://github.com/DanielLiberato/Harpa-Crista-JSON-640-Hinos-Completa',
  cc: 'https://github.com/samuel-cardoso/hinario-ibbf',
  hcc: 'https://altamiro.comunidades.net/hinarios',
} as const;

const { values } = parseArgs({
  options: {
    harpa: { type: 'string' },
    cantor: { type: 'string' },
    hcc: { type: 'string' },
    sobrescrever: { type: 'boolean', default: false },
  },
});

const lerJson = (caminho: string): unknown => JSON.parse(readFileSync(caminho, 'utf8'));

const hinos: HinoImportado[] = [];
if (values.harpa) {
  const base = lerJson(values.harpa) as Record<string, HinoDaHarpa>;
  for (const [chave, item] of Object.entries(base)) {
    const numero = Number(chave);
    if (Number.isInteger(numero) && numero > 0) hinos.push(hinoDaHarpa(numero, item));
  }
}
if (values.cantor) {
  for (const item of lerJson(values.cantor) as HinoDoCantor[]) hinos.push(hinoDoCantor(item));
}
if (values.hcc) {
  // Pasta com os arquivos OpenLyrics do OpenLP ("HCC 001 ….xml"); as leituras bíblicas ficam de fora.
  for (const arquivo of readdirSync(values.hcc).filter((nome) => nome.toLowerCase().endsWith('.xml'))) {
    const hino = hinoDoHcc(readFileSync(join(values.hcc, arquivo), 'utf8'));
    if (hino) hinos.push(hino);
  }
}
if (hinos.length === 0) {
  console.error('Informe --harpa, --cantor e/ou --hcc com o caminho dos arquivos (veja docs/hinarios.md).');
  process.exit(1);
}

function yamlDoHino(hino: HinoImportado): string {
  const origem = ORIGENS[hino.hinario as keyof typeof ORIGENS];
  const dados = {
    hinario: hino.hinario,
    numero: hino.numero,
    titulo: hino.titulo,
    ...(hino.pessoas.length > 0 ? { pessoas: hino.pessoas } : {}),
    versoes: [{ chordpro: hino.chordpro, ...(origem ? { direitos: { origemLetra: origem } } : {}) }],
  };
  const aviso = hino.revisar ? `# Revisar: ${hino.revisar}\n` : '';
  return `# Letra importada da base pública (ver docs/hinarios.md). Ainda sem cifra.\n${aviso}${stringify(dados, { lineWidth: 0 })}`;
}

const raiz = join(import.meta.dirname, '..');
let gravados = 0;
let mantidos = 0;
for (const hino of hinos) {
  const caminho = join(raiz, caminhoDoHino(idDoHino(hino.hinario, hino.numero)) ?? '');
  if (existsSync(caminho) && !values.sobrescrever) {
    mantidos++;
    continue;
  }
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(caminho, yamlDoHino(hino));
  gravados++;
}

// Lista dos que precisam de alguém conferindo à mão.
const revisar = hinos.filter((h) => h.revisar);
const linhas = [
  '# Hinos para revisar',
  '',
  'Gerado por `scripts/importar-hinos.ts`. Estes hinos vieram com problema na base pública.',
  'Para arrumar: abra `/sugerir/?corrigir=<id do hino>` (ex.: `/sugerir/?corrigir=hc-001`), corrija e aprove no painel do admin.',
  '',
  ...revisar.map((h) => `- **${hinarioPorId(h.hinario)?.sigla} ${h.numero}** · ${h.titulo}: ${h.revisar}`),
  '',
];
writeFileSync(join(raiz, 'docs', 'hinos-para-revisar.md'), linhas.join('\n'));

console.log(`${gravados} hinos gravados, ${mantidos} já existiam e ficaram como estavam, ${revisar.length} para revisar.`);
