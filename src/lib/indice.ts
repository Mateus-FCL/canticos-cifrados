/**
 * Lista de todos os hinos (/indice-canticos.json), gerada no build e guardada no aparelho pelo service worker.
 * As setlists usam para mostrar o nome dos hinos e para escolher hinos novos, sem levar o catálogo inteiro
 * dentro da página. Lógica pura, sem DOM.
 */
import { HINARIOS, hinarioPorId, type IdHinario } from './hinarios';

export interface ItemIndice {
  id: string;
  hinario: IdHinario;
  numero: number;
  titulo: string;
  /** Só nos hinos que já têm cifra. */
  tom?: string;
}

const ehItem = (item: unknown): item is ItemIndice => {
  if (typeof item !== 'object' || item === null) return false;
  const { id, hinario, numero, titulo, tom } = item as Record<string, unknown>;
  return (
    typeof id === 'string' &&
    typeof hinario === 'string' &&
    hinarioPorId(hinario) !== undefined &&
    typeof numero === 'number' &&
    typeof titulo === 'string' &&
    (tom === undefined || typeof tom === 'string')
  );
};

/** Confere o JSON baixado. Formato inesperado → undefined (a tela avisa e não mexe nas setlists). */
export function lerIndice(dado: unknown): ItemIndice[] | undefined {
  if (!Array.isArray(dado) || !dado.every(ehItem)) return undefined;
  return dado;
}

/** Hinos de um hinário, em ordem de número. */
export function hinosDoHinario(indice: readonly ItemIndice[], hinario: IdHinario): ItemIndice[] {
  return indice.filter((item) => item.hinario === hinario).sort((a, b) => a.numero - b.numero);
}

/**
 * Hinário que a tela "Adicionar hinos" abre primeiro: o do último hino da setlist
 * (quem monta a setlist costuma usar um hinário só); setlist vazia → o primeiro hinário que tem hinos.
 */
export function hinarioParaAdicionar(indice: readonly ItemIndice[], idsDaSetlist: readonly string[]): IdHinario {
  const porId = new Map(indice.map((item) => [item.id, item]));
  for (const id of [...idsDaSetlist].reverse()) {
    const item = porId.get(id);
    if (item) return item.hinario;
  }
  return HINARIOS.find((h) => indice.some((item) => item.hinario === h.id))?.id ?? HINARIOS[0].id;
}
