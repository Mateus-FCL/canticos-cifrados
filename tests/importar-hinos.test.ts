import { describe, expect, it } from 'vitest';
import { lerChordpro } from '../src/lib/chordpro';
import { hinoDaHarpa, hinoDoCantor, hinoDoHcc, separarLetraGrudada, tituloBonito } from '../src/lib/importar-hinos';

describe('títulos', () => {
  it('título todo em maiúsculas vira normal, com as palavras pequenas em minúsculas', () => {
    expect(tituloBonito('GLÓRIA AO SENHOR ')).toBe('Glória ao Senhor');
    expect(tituloBonito('O DEUS DE ABRAÃO')).toBe('O Deus de Abraão');
    expect(tituloBonito('JUSTO ÉS SENHOR')).toBe('Justo És Senhor');
  });

  it('título que já tem minúsculas fica como veio', () => {
    expect(tituloBonito('Oração Para A Noite')).toBe('Oração Para A Noite');
  });

  it('número romano continua em maiúsculas', () => {
    expect(tituloBonito('PARTE II')).toBe('Parte II');
    expect(tituloBonito('SALMO IV')).toBe('Salmo IV');
  });
});

describe('Harpa Cristã', () => {
  const chuvas = {
    hino: '1 - Chuvas de Graça',
    coro: 'Chuvas de graça, <br> Chuvas pedimos, Senhor;',
    verses: { '2': 'Cristo nos tem concedido <br> O santo Consolador,', '1': 'Deus prometeu com certeza <br> Chuvas de graça mandar;' },
  };

  it('tira o número do título e põe as estrofes em ordem, com o coro depois de cada uma', () => {
    const hino = hinoDaHarpa(1, chuvas);
    expect(hino).toMatchObject({ hinario: 'hc', numero: 1, titulo: 'Chuvas de Graça', pessoas: [] });
    expect(hino.chordpro).toBe(
      [
        'Deus prometeu com certeza\nChuvas de graça mandar;',
        '{soc: Coro}\nChuvas de graça,\nChuvas pedimos, Senhor;\n{eoc}',
        'Cristo nos tem concedido\nO santo Consolador,',
        '{soc: Coro}\nChuvas de graça,\nChuvas pedimos, Senhor;\n{eoc}',
      ].join('\n\n'),
    );
    expect(hino.revisar).toBeUndefined();
  });

  it('o app lê: estrofe, coro marcado como coro, estrofe, coro', () => {
    const secoes = lerChordpro(hinoDaHarpa(1, chuvas).chordpro);
    expect(secoes.map((s) => [s.titulo ?? '', s.refrao])).toEqual([
      ['', false],
      ['Coro', true],
      ['', false],
      ['Coro', true],
    ]);
  });

  it('"Autor: …" dentro da letra vai para os autores', () => {
    const hino = hinoDaHarpa(15, { hino: '15 - Conversão', verses: { '1': 'Linha um <br> Autor: Fanny Crosby' } });
    expect(hino.chordpro).toBe('Linha um');
    expect(hino.pessoas).toEqual(['Fanny Crosby']);
  });

  it('hino sem coro: só as estrofes', () => {
    const hino = hinoDaHarpa(5, { hino: '5 - Ó Desce, Fogo Santo', verses: { '1': 'Linha um <br> Linha dois' } });
    expect(hino.chordpro).toBe('Linha um\nLinha dois');
  });

  it('colchetes e chaves na letra não viram acorde nem comando; HTML some', () => {
    const hino = hinoDaHarpa(9, { hino: '9 - Teste', verses: { '1': 'Glória [bis] {x} <i>a</i> Deus &amp; ao Cordeiro' } });
    expect(hino.chordpro).toBe('Glória (bis) (x) a Deus & ao Cordeiro');
    const segmentos = lerChordpro(hino.chordpro).flatMap((s) => s.linhas).flatMap((l) => l.segmentos);
    expect(segmentos.every((s) => s.acorde === undefined)).toBe(true);
  });
});

describe('Cantor Cristão', () => {
  it('separa as estrofes, tira os créditos do fim e arruma o título', () => {
    const hino = hinoDoCantor({
      id: 1,
      title: 'ANTÍFONA ',
      lyrics: '\nA Ti ó Deus, fiel e bom Senhor,\nEterno Pai\n\nA Ti Deus Filho,\nSalvador Jesus\n\n\nWilliam H.Monk (1823-1889)\nH.Maxwell Wright (1849-1931)  ',
    });
    expect(hino).toMatchObject({
      hinario: 'cc',
      numero: 1,
      titulo: 'Antífona',
      pessoas: ['William H.Monk (1823-1889)', 'H.Maxwell Wright (1849-1931)'],
    });
    expect(hino.chordpro).toBe('A Ti ó Deus, fiel e bom Senhor,\nEterno Pai\n\nA Ti Deus Filho,\nSalvador Jesus');
    expect(hino.revisar).toBeUndefined();
  });

  it('créditos sem ano ("Melodia Inglesa") ou com barra também saem', () => {
    const hino = hinoDoCantor({
      id: 6,
      title: 'GLÓRIA AO SENHOR',
      lyrics: 'Um\nDois\nTrês\nQuatro\n\nAntonio José das Neves (1827/1874)\nMelodia Inglesa',
    });
    expect(hino.pessoas).toEqual(['Antonio José das Neves (1827/1874)', 'Melodia Inglesa']);
  });

  it('nome sem datas junto de um com datas também é crédito; crédito da gravação em mp3 sai', () => {
    const hino = hinoDoCantor({
      id: 13,
      title: 'X',
      lyrics: 'Um\nDois\nTrês\nQuatro\n\nEdmund S.Lorenz (1854-1942)\nIda Scott Taylor\nAdap. arranjo mid e gravação mp3: Fulano',
    });
    expect(hino.pessoas).toEqual(['Edmund S.Lorenz (1854-1942)', 'Ida Scott Taylor']);
    expect(hino.chordpro).toBe('Um\nDois\nTrês\nQuatro');
  });

  it('sem créditos no fim, a última estrofe continua sendo letra', () => {
    const hino = hinoDoCantor({ id: 51, title: 'VIDA NA GRAÇA', lyrics: 'Um\nDois\n\nTrês\nQuatro' });
    expect(hino.pessoas).toEqual([]);
    expect(hino.chordpro).toBe('Um\nDois\n\nTrês\nQuatro');
  });

  it('"[coro]" no começo da estrofe vira o título Coro', () => {
    const hino = hinoDoCantor({ id: 7, title: 'X', lyrics: 'Um\nDois\n\n[coro]\nNo céu\nNa terra' });
    expect(hino.chordpro).toBe('Um\nDois\n\n{c: Coro}\nNo céu\nNa terra');
    expect(lerChordpro(hino.chordpro).map((s) => s.titulo)).toEqual([undefined, 'Coro']);
  });

  it('letra que veio grudada numa linha só fica marcada para revisão', () => {
    const hino = hinoDoCantor({
      id: 101,
      title: 'RESSURGIU ',
      lyrics: '\nCristo já ressuscitou, aleluia;Sobre a morte triunfou, aleluia,Tudo consumado está',
    });
    expect(hino.revisar).toMatch(/quebras de linha/);
  });

  it('a letra grudada é separada nas linhas, sem cortar "dEle" nem iniciais, e os créditos saem', () => {
    const hino = hinoDoCantor({
      id: 191,
      title: 'X',
      lyrics: 'Eis a Nova: Quem em Jesus confia,DEle há de ter luz, vida e alegria!Só nEle há paz.J.S.FearisManuel A.de Souza (1886-1962)',
    });
    expect(hino.chordpro.split('\n')).toEqual([
      'Eis a Nova: Quem em Jesus confia,',
      'DEle há de ter luz, vida e alegria!',
      'Só nEle há paz.',
      'J.S.Fearis',
    ]);
    expect(hino.pessoas).toEqual(['Manuel A.de Souza (1886-1962)']);
  });

  it('créditos grudados no fim também se separam', () => {
    const { linhas, pessoas } = separarLetraGrudada(
      'Pecadores prá salvar, aleluia!3a. Charles Wesley (1707-1788)William W. Walford (1772-1850)Arranjo e sequencia midi: Fulano',
    );
    expect(linhas).toEqual(['Pecadores prá salvar, aleluia!']);
    expect(pessoas).toEqual(['Charles Wesley (1707-1788)', 'William W. Walford (1772-1850)']);
  });
});

describe('Hinário para o Culto Cristão (OpenLyrics do OpenLP)', () => {
  const xml = (corpo: string, autores = '<author>William Mackay</author><author>John Husband</author>') => `<?xml version='1.0' encoding='UTF-8'?>
<song xmlns="http://openlyrics.info/namespace/2009/song" version="0.8">
  <properties>
    <titles><title>HCC 009 Louvamos-te, ó Deus</title><title>Revive Us Again</title></titles>
    <verseOrder>v1 c1 v2 c1</verseOrder>
    <authors>${autores}</authors>
    <songbooks><songbook name="Hinário Para o Culto Cristão" entry="009"/></songbooks>
  </properties>
  <lyrics>${corpo}</lyrics>
</song>`;
  const corpo = `
    <verse name="v1"><lines break="optional">Louvamos-te, ó Deus,<br/>pelo dom de Jesus,</lines><lines>que por nós &amp; por todos<br/>foi morto na cruz.</lines></verse>
    <verse name="c1"><lines>Aleluia! Toda a glória<br/>te rendemos, sem fim.</lines></verse>
    <verse name="v2"><lines>Louvamos-te, ó Deus,<br/>e ao teu Filho de amor,</lines></verse>`;

  it('segue a ordem de canto do arquivo, com o coro marcado e repetido', () => {
    expect(hinoDoHcc(xml(corpo))).toEqual({
      hinario: 'hcc',
      numero: 9,
      titulo: 'Louvamos-te, ó Deus',
      chordpro: [
        'Louvamos-te, ó Deus,\npelo dom de Jesus,\nque por nós & por todos\nfoi morto na cruz.',
        '{soc: Coro}\nAleluia! Toda a glória\nte rendemos, sem fim.\n{eoc}',
        'Louvamos-te, ó Deus,\ne ao teu Filho de amor,',
        '{soc: Coro}\nAleluia! Toda a glória\nte rendemos, sem fim.\n{eoc}',
      ].join('\n\n'),
      pessoas: ['William Mackay', 'John Husband'],
    });
  });

  it('o app lê o resultado: 4 seções, sem acordes', () => {
    const secoes = lerChordpro(hinoDoHcc(xml(corpo))?.chordpro ?? '');
    expect(secoes).toHaveLength(4);
    expect(secoes.flatMap((s) => s.linhas.flatMap((l) => l.segmentos)).some((seg) => seg.acorde)).toBe(false);
  });

  it('leitura bíblica não é hino', () => {
    expect(hinoDoHcc(xml(corpo, '<author>Leitura bíblica</author>'))).toBeUndefined();
  });
});
