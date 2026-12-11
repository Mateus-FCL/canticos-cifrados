/**
 * Lista de todos os hinos (id, hinário, número e título), gerada no build (/indice-canticos.json).
 * O painel do admin usa para sugerir o próximo número e não repetir número no mesmo hinário.
 */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

export const GET: APIRoute = async () => {
  const lista = (await getCollection('canticos')).map(({ id, data }) => ({
    id,
    hinario: data.hinario,
    numero: data.numero,
    titulo: data.titulo,
  }));
  return new Response(JSON.stringify(lista), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
