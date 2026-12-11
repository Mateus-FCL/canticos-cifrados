# Hinários

O app tem três hinários (lista em `src/lib/hinarios.ts`):

| Sigla | Nome | Pasta | Hinos |
|---|---|---|---|
| HCC | Hinário para o Culto Cristão | `src/content/canticos/hcc/` | ainda nenhum |
| HC | Harpa Cristã | `src/content/canticos/hc/` | 640 |
| CC | Cantor Cristão | `src/content/canticos/cc/` | 581 |

Cada hino é um arquivo `<pasta do hinário>/<número com 3 dígitos>.yaml`, por exemplo `hc/015.yaml`.
No app, o endereço dele fica `/canticos/hc-015/`.

```yaml
hinario: hc
numero: 15
titulo: Conversão
pessoas:            # autores e tradutores (opcional)
  - Isaac Watts
versoes:
  - chordpro: |     # só a letra: sem tom e sem compasso
      Oh! quão cego andei e perdido vaguei,
      ...
```

Quando o hino ganha cifra (acordes entre colchetes, como `[G]Oh! quão cego`), ele precisa de `tom`
e `compasso`, e passa a ter troca de tom e "Letra e cifra / Só letra". A cifra entra pelo
**Sugerir correção** e pelo painel do admin.

## De onde vieram as letras

| Hinário | Base pública | Observação |
|---|---|---|
| HC | github.com/DanielLiberato/Harpa-Crista-JSON-640-Hinos-Completa | Sem licença declarada |
| CC | github.com/samuel-cardoso/hinario-ibbf (`src/data/hinos.json`) | 31 hinos vieram com a letra grudada; ver `hinos-para-revisar.md` |
| HCC | Nenhuma base encontrada | Os hinos entram por sugestão ou pelo painel |

Cada hino guarda a origem em `direitos.origemLetra`. **Direitos autorais:** a Harpa Cristã é da
CPAD e o HCC é da JUERP. As bases foram copiadas de sites e não dizem que podem ser reusadas.
Antes de publicar nas lojas, é preciso a permissão (issue #20).

## Importar de novo

Só é preciso se a base pública melhorar. Baixe os arquivos JSON numa pasta **fora** do projeto e rode:

```bash
node scripts/importar-hinos.ts --harpa <harpa_crista_640_hinos.json> --cantor <hinos.json>
```

Hinos que já existem **não são trocados**, porque alguém pode ter colocado a cifra neles. Para
trocar mesmo assim, acrescente `--sobrescrever`. O script também refaz `docs/hinos-para-revisar.md`.
