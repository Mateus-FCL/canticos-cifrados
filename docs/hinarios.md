# Hinários

O app tem três hinários (lista em `src/lib/hinarios.ts`):

| Sigla | Nome | Pasta | Hinos |
|---|---|---|---|
| HCC | Hinário para o Culto Cristão | `src/content/canticos/hcc/` | 441, só a letra (os números das 172 leituras bíblicas ficam vagos) |
| HC | Harpa Cristã | `src/content/canticos/hc/` | 640, todos com cifra |
| CC | Cantor Cristão | `src/content/canticos/cc/` | 581, todos com cifra |

Cada hino é um arquivo `<pasta do hinário>/<número com 3 dígitos>.yaml`, por exemplo `hc/015.yaml`.
No app, o endereço dele fica `/canticos/hc-015/`.

```yaml
hinario: hc
numero: 15
titulo: Conversão
pessoas:            # autores e tradutores (opcional)
  - Isaac Watts
versoes:
  - tom: E          # obrigatório quando há acordes
    chordpro: |
      [E]Oh! quão cego an[A]dei [E]e perdido va[B]guei,
      ...
```

Hino com cifra (acordes entre colchetes) precisa de `tom`. Ele ganha a troca de tom e o
"Letra e cifra / Só letra", e na lista do hinário aparece o tom ao lado do título. Hino sem acordes
fica só com a letra, sem tom. Correções: abra `/sugerir/?corrigir=<id do hino>` (o botão "Sugerir correção" saiu da tela do hino) e aprove no painel do admin.

## De onde vieram as letras e as cifras

A letra e a cifra vêm juntas da mesma base, para cada acorde ficar na sílaba certa.

| Hinário | Base pública | Observação |
|---|---|---|
| HC | github.com/alvares777-IA/harpa-crista (`js/hinos-data.js`) | Cifras tiradas por OCR do livro *Harpa Cristã Cifrada* (CPAD, 2008). Sem licença declarada |
| CC | github.com/ezequielbrilhantedev/mmibnm-app (`public/data/hinarios/cc.json`) | Sem licença declarada |
| HCC | altamiro.comunidades.net/hinarios (arquivos OpenLyrics do OpenLP, `hcc_xml`) | Só a letra; nenhuma base aberta com as cifras. Sem licença declarada |

Os hinos com cifra incompleta ou com acorde estranho estão em `cifras-para-revisar.md`.
Antes das cifras, as letras tinham vindo de outras bases (DanielLiberato/Harpa-Crista-JSON-640-Hinos-Completa
e samuel-cardoso/hinario-ibbf); o `hinos-para-revisar.md` é dessa época.

Cada hino guarda a origem em `direitos.origemLetra` e `direitos.origemCifra`. **Direitos autorais:**
a Harpa Cristã e a *Harpa Cristã Cifrada* são da CPAD, e o HCC é da JUERP. As bases foram copiadas
de livros e sites e não dizem que podem ser reusadas. O app hoje é só para testes; antes de
publicar (site aberto ou lojas), é preciso a permissão (issue #20).

## Importar de novo

### As cifras

Baixe os dois arquivos numa pasta **fora** do projeto e rode:

```bash
node scripts/importar-cifras.ts --harpa <hinos-data.js> --cantor <cc.json>
```

O arquivo da Harpa é JavaScript, mas o script só lê a lista como dados (não executa nada).
Troca a letra, a cifra e o tom; título, número e autores ficam os do app. Hinos que já têm
cifra **não são trocados** (alguém pode ter corrigido pelo painel); para trocar mesmo assim,
acrescente `--sobrescrever`. O script refaz `docs/cifras-para-revisar.md`.

### Só as letras

Só é preciso se a base pública melhorar. Baixe os arquivos JSON numa pasta **fora** do projeto e rode:

```bash
node scripts/importar-hinos.ts --harpa <harpa_crista_640_hinos.json> --cantor <hinos.json> --hcc <pasta hcc_xml>
```

Para o HCC, descompacte o `.zip` do site e indique a pasta com os arquivos `HCC 001 ….xml`.
As leituras bíblicas ficam de fora (não são hinos).

Hinos que já existem **não são trocados**, porque alguém pode ter colocado a cifra neles. Para
trocar mesmo assim, acrescente `--sobrescrever`. O script também refaz `docs/hinos-para-revisar.md`.
