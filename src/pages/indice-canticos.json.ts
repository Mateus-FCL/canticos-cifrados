/**
 * Lista de todos os hinos (id, hinário, número, título e o tom de quem tem cifra), gerada no build
 * (/indice-canticos.json). Usada pelo painel do admin (próximo número livre, número repetido),
 * pelas setlists (nomes e "Adicionar hinos") e pela tela Sem internet. Formato em lib/indice.
 */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import type { ItemIndice } from '../lib/indice';

export const GET: APIRoute = async () => {
  const lista = (await getCollection('canticos')).map(({ id, data }): ItemIndice => {
    const tom = data.versoes[0]?.tom;
    return { id, hinario: data.hinario, numero: data.numero, titulo: data.titulo, ...(tom ? { tom } : {}) };
  });
  return new Response(JSON.stringify(lista), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
