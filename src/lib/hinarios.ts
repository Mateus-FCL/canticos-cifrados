/**
 * Os hinários do app e como cada hino é identificado.
 * Arquivo: src/content/canticos/<hinario>/<número com 3 dígitos>.yaml (ex.: hc/001.yaml).
 * Id (endereço da página e das setlists): <hinario>-<número com 3 dígitos> (ex.: hc-001).
 */

export const HINARIOS = [
  { id: 'hcc', sigla: 'HCC', nome: 'Hinário para o Culto Cristão' },
  { id: 'hc', sigla: 'HC', nome: 'Harpa Cristã' },
  { id: 'cc', sigla: 'CC', nome: 'Cantor Cristão' },
] as const;

export type IdHinario = (typeof HINARIOS)[number]['id'];
export type Hinario = (typeof HINARIOS)[number];

export const IDS_HINARIOS = HINARIOS.map((h) => h.id) as [IdHinario, ...IdHinario[]];

export const PASTA_HINOS = 'src/content/canticos';

const ID_HINO = /^(hcc|hc|cc)-(\d{3,})$/;

export function hinarioPorId(id: string): Hinario | undefined {
  return HINARIOS.find((h) => h.id === id);
}

/** "hc", 1 → "hc-001". */
export function idDoHino(hinario: IdHinario, numero: number): string {
  return `${hinario}-${String(numero).padStart(3, '0')}`;
}

/** "hc-001" → { hinario: "hc", numero: 1 }; id em outro formato → undefined. */
export function lerIdDoHino(id: string): { hinario: IdHinario; numero: number } | undefined {
  const partes = ID_HINO.exec(id);
  if (!partes) return undefined;
  return { hinario: partes[1] as IdHinario, numero: Number(partes[2]) };
}

/** Caminho do arquivo no repositório: "hc-001" → "src/content/canticos/hc/001.yaml". */
export function caminhoDoHino(id: string): string | undefined {
  const lido = lerIdDoHino(id);
  if (!lido) return undefined;
  return `${PASTA_HINOS}/${lido.hinario}/${String(lido.numero).padStart(3, '0')}.yaml`;
}

/** Id a partir do caminho do arquivo dentro da pasta dos hinos: "hc/001.yaml" → "hc-001". */
export function idDoArquivo(caminho: string): string {
  const partes = /^(?:.*\/)?(hcc|hc|cc)\/(\d+)\.ya?ml$/.exec(caminho.replace(/\\/g, '/'));
  if (!partes) return caminho.replace(/\.ya?ml$/, '').replace(/[\\/]/g, '-');
  return idDoHino(partes[1] as IdHinario, Number(partes[2]));
}

/** "HC 15" para mostrar ao lado do título. */
export function rotuloDoHino(id: string): string | undefined {
  const lido = lerIdDoHino(id);
  const hinario = lido && hinarioPorId(lido.hinario);
  return lido && hinario ? `${hinario.sigla} ${lido.numero}` : undefined;
}
