const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'www');
const files = [
  'index.html',
  'styles.css',
  'app.js',
  'manifest.webmanifest',
  'sw.js',
  'icons/icon.svg',
];
const tarotImageDirectory = path.join(root, 'images', 'tarot');
const tarotImageFiles = new Set(fs.readdirSync(tarotImageDirectory));
const lenormandImageDirectory = path.join(root, 'images', 'lenormand');
const lenormandImageFiles = new Set(fs.readdirSync(lenormandImageDirectory));
const expectedTarotImages = [
  ...Array.from({ length: 22 }, (_, index) => `major-${index}.webp`),
  ...['paus', 'copas', 'espadas', 'ouros'].flatMap((suit) =>
    Array.from({ length: 14 }, (_, index) => `${suit}-${index + 1}.webp`)
  ),
];
const expectedLenormandImages = Array.from({ length: 36 }, (_, index) => `card-${String(index + 1).padStart(2, '0')}.webp`);
const missingTarotImages = expectedTarotImages.filter((file) => !tarotImageFiles.has(file));
if (missingTarotImages.length || tarotImageFiles.size !== expectedTarotImages.length) {
  throw new Error(`Conjunto de imagens Tarot inválido. Ausentes: ${missingTarotImages.join(', ') || 'nenhuma'}.`);
}
const missingLenormandImages = expectedLenormandImages.filter((file) => !lenormandImageFiles.has(file));
if (missingLenormandImages.length || lenormandImageFiles.size !== expectedLenormandImages.length) {
  throw new Error(`Conjunto de imagens Lenormand inválido. Ausentes: ${missingLenormandImages.join(', ') || 'nenhuma'}.`);
}

fs.rmSync(output, { recursive: true, force: true });

for (const file of files) {
  const source = path.join(root, file);
  const destination = path.join(output, file);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}
fs.cpSync(path.join(root, 'images'), path.join(output, 'images'), { recursive: true });

function readData(name) {
  return JSON.parse(fs.readFileSync(path.join(root, 'data', name), 'utf8'));
}

function writeData(name, value) {
  const destination = path.join(output, 'data', name);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, `${JSON.stringify(value, null, 2)}\n`);
}

function cleanTerms(value, limit = 8) {
  return [...new Set((Array.isArray(value) ? value : [])
    .filter((term) => typeof term === 'string')
    .map((term) => term.replace(/\s+/g, ' ').trim())
    .filter((term) => term.length > 0 && term.length <= 48))].slice(0, limit);
}

function normalizeText(value) {
  return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function polarityGroup(value) {
  const normalized = normalizeText(value);
  if (normalized.includes('positiv')) return 'positiva';
  if (normalized.includes('negativ')) return 'negativa';
  return 'neutra';
}

function combinationCue(card) {
  const firstSentence = String(card.significado36Tons || '').split(/(?<=[.!?])\s+/)[0];
  return firstSentence.replace(new RegExp(`^${card.nome}\\s*`, 'i'), '').trim();
}

function makeCombinationSummary(first, second) {
  return `${first.nome}: ${combinationCue(first)} ${second.nome}: ${combinationCue(second)} Leia a primeira carta como foco e a segunda como nuance; confirme a síntese pela pergunta e pelas posições da tiragem.`;
}

function makeCombinationData(source, cards) {
  const byNumber = new Map(cards.map((card) => [card.numero, card]));
  const matriz = {};

  for (const [pair] of Object.entries(source.matriz || {})) {
    const [firstNumber, secondNumber] = pair.split('-').map(Number);
    const first = byNumber.get(firstNumber);
    const second = byNumber.get(secondNumber);
    if (!first || !second || firstNumber === secondNumber) continue;
    matriz[pair] = makeCombinationSummary(first, second);
  }

  for (const first of cards) {
    for (const second of cards) {
      if (first.numero === second.numero) continue;
      const pair = `${first.numero}-${second.numero}`;
      if (!matriz[pair]) matriz[pair] = makeCombinationSummary(first, second);
    }
  }

  const extras = (source.extras || []).flatMap((extra) => {
    const [firstNumber, secondNumber] = extra.cartas || [];
    const first = byNumber.get(firstNumber);
    const second = byNumber.get(secondNumber);
    if (!first || !second) return [];
    return [{
      cartas: [firstNumber, secondNumber],
      titulo: `${first.nome} + ${second.nome}`,
      texto: extra.sinteseAutoral ? extra.texto : makeCombinationSummary(first, second),
      fonte: extra.fonte || 'Referências de combinações',
    }];
  });

  return {
    matriz,
    extras,
    polaridadeLinhaAguas: source.polaridadeLinhaAguas || { positivas: [], neutras: [], negativas: [] },
  };
}

function makeTarotStudyCard(card) {
  const theme = String(card.tema || card.nome);
  const attributes = cleanTerms(card.atributos, 20);
  const challenges = cleanTerms(card.desafios, 20);
  const strengths = attributes.slice(0, 3).join(', ') || theme.toLowerCase();
  const cautions = challenges.slice(0, 3).join(', ') || 'excesso ou falta de equilíbrio';
  const sourceText = (value, fallback) => typeof value === 'string' && value.trim() ? value.trim() : fallback;
  return {
    id: card.id,
    numero: card.numero,
    romano: card.romano,
    nome: card.nome,
    nomeEn: card.nomeEn,
    arcano: card.arcano,
    naipe: card.naipe,
    naipeNome: card.naipeNome,
    naipeSimbolo: card.naipeSimbolo,
    elemento: card.elemento,
    tema: theme,
    astrologia: card.astrologia || '',
    atributos: attributes,
    desafios: challenges,
    arquetipo: theme,
    significadoGeral: sourceText(card.significadoGeral, `${card.nome} convida a refletir sobre ${theme.toLowerCase()}. Observe como ${strengths} aparece na situação e qual escolha consciente pode ser feita.`),
    planoEspiritual: sourceText(card.planoEspiritual, `No plano simbólico, investigue como ${theme.toLowerCase()} se relaciona com seus valores e propósito.`),
    planoPsicologico: sourceText(card.planoPsicologico, `Observe sentimentos e padrões ligados a ${strengths}, sem tratar a carta como diagnóstico.`),
    planoConcreto: sourceText(card.planoConcreto, `Escolha uma ação pequena e realista que expresse ${theme.toLowerCase()} na situação atual.`),
    risco: sourceText(card.risco, `Atenção a possíveis excessos relacionados a ${cautions}.`),
    objetivo: sourceText(card.objetivo, `Explorar ${strengths} com equilíbrio e intenção.`),
    tarefa: sourceText(card.tarefa, `Pergunte-se: que atitude concreta pode representar ${theme.toLowerCase()} hoje?`),
    lightSeer: sourceText(card.lightSeer, `Recursos para observar: ${strengths}.`),
    shadowSeer: sourceText(card.shadowSeer, `Pontos de atenção: ${cautions}.`),
    afirmacao: sourceText(card.afirmacao, `Posso observar ${theme.toLowerCase()} com abertura e escolher meus passos com consciência.`),
    simbolos: [],
    lenormandNum: card.lenormandNum ?? null,
    fonteEstudo: 'Referência: Manual de Tarot 2, de Emelyn Chotté. Conteúdo apresentado como material de estudo, não como transcrição.',
  };
}

function makeLenormandStudyCard(card, notes) {
  if (!notes) throw new Error(`Não há notas autorais para a carta ${card.numero} (${card.nome}).`);
  const terms = cleanTerms([...(card.palavrasChave || []), ...(card.palavrasChaveMapa || [])], 12);
  const polarityDiffers = polarityGroup(card.polaridade36Tons) !== polarityGroup(card.polaridadeLinhaAguas);
  const exampleCard = notes.exemplo.cartas[1];
  const exampleName = sourceLenormand.find((sourceCard) => sourceCard.numero === exampleCard)?.nome;
  return {
    numero: card.numero,
    nome: card.nome,
    elemento: card.elemento,
    planeta: card.planeta,
    cartaNaipe: card.cartaNaipe,
    signo: card.signo,
    orixa: card.orixa,
    polaridade36Tons: card.polaridade36Tons,
    polaridadeLinhaAguas: card.polaridadeLinhaAguas,
    polaridadePessoal: card.polaridadePessoal || '',
    polarityDiffers,
    palavrasChave: cleanTerms(card.palavrasChave, 8),
    palavrasChaveMapa: cleanTerms(card.palavrasChaveMapa, 6),
    frase: notes.frase,
    naipeResumo: `Correspondência indicada: ${card.cartaNaipe || 'não informada'}. Associações variam entre tradições.`,
    intro36Tons: notes.frase,
    significado36Tons: notes.significado,
    positivo36Tons: notes.positivo,
    negativo36Tons: notes.negativo,
    conselho36Tons: notes.conselho,
    contextos: {
      afetivo: notes.afetivo,
      trabalho: notes.trabalho,
      bemEstar: `${notes.significado} Use esta leitura como reflexão e não como diagnóstico ou orientação profissional.`,
      conselho: notes.conselho,
    },
    mapa: {
      significadoGeral: notes.significado,
      positivos: notes.positivo,
      negativos: notes.negativo,
      exemploCombinacao: {
        cartas: notes.exemplo.cartas,
        titulo: `${card.nome} + ${exampleName || `Carta ${exampleCard}`}`,
        texto: notes.exemplo.texto,
      },
    },
    resumoClassico: notes.significado,
    descricaoPessoas: notes.pessoa,
    cartaPessoa: Boolean(card.cartaPessoa),
    fonteEstudo: 'Sínteses autorais baseadas em Mapa do Baralho Cigano e 36 Tons do Baralho Cigano.',
  };
}

function makeSpread(spread) {
  return {
    ...spread,
    id: spread.id,
    nome: spread.nome,
    deck: spread.deck,
    numCartas: spread.numCartas,
    categoria: spread.categoria,
    fonte: spread.fonte,
    descricao: spread.descricao,
    posicoes: (spread.posicoes || []).map((position, index) => ({
      ...position,
      numero: position.numero ?? index + 1,
      titulo: position.titulo || `Posição ${index + 1}`,
      descricao: position.descricao || `Relacione esta posição à pergunta e às cartas vizinhas antes de fechar a síntese.`,
    })),
  };
}

const sourceGuides = readData('spreads-and-guides.json');
const safeGuides = {
  spreadsCigano: sourceGuides.spreadsCigano.map(makeSpread),
  spreadsTarot: sourceGuides.spreadsTarot.map(makeSpread),
  praticasRapidasTarot: [
    { titulo: 'Uma carta, uma pergunta', instrucao: 'Registre a carta, a primeira impressão e uma ação possível para o dia.' },
    { titulo: 'Ler em pares', instrucao: 'Combine duas cartas numa frase; observe como a segunda modifica a primeira.' },
    { titulo: 'Comparar naipes', instrucao: 'Agrupe cartas por naipe e note quais áreas da vida aparecem com mais frequência.' },
    { titulo: 'Revisão ativa', instrucao: 'Antes de abrir uma ficha, tente lembrar tema, recursos e pontos de atenção.' },
    { titulo: 'Síntese de três cartas', instrucao: 'Escreva uma frase de situação, desafio e próximo passo, sem tratar a leitura como certeza.' },
  ],
  mesaRealGuia: {
    etapasLeitura: [
      'Defina uma pergunta aberta e delimite o assunto da leitura.',
      'Localize a carta que representa a pessoa ou o tema consultado.',
      'Observe as cartas próximas antes de interpretar áreas distantes.',
      'Agrupe os símbolos que se repetem e formule hipóteses, não certezas.',
      'Feche a leitura com uma síntese e uma ação que esteja sob seu controle.',
    ],
    ritualEncerramento: [
      'Anote a síntese e as dúvidas que ainda precisam de contexto.',
      'Recolha as cartas e encerre a prática.',
      'Retome as anotações depois para comparar impressões e acontecimentos.',
    ],
  },
  referencialCasas: sourceGuides.referencialCasas,
  cartasInvertidas: {
    modos: [
      { titulo: 'Bloqueio', texto: 'Considere se a energia da carta encontra resistência ou demora.' },
      { titulo: 'Interiorização', texto: 'Leia o tema como uma experiência interna antes de procurar sinais externos.' },
      { titulo: 'Excesso ou falta', texto: 'Investigue se a qualidade está intensa demais ou pouco disponível.' },
      { titulo: 'Contexto', texto: 'Compare com as cartas vizinhas antes de escolher uma interpretação.' },
    ],
  },
};

const sourceLenormand = readData('lenormand.json');
const lenormandNotes = readData('lenormand-study-notes.json');
const lenormandMapSource = readData('lenormand-map-source.json');
if (lenormandMapSource.paginas?.length !== 47
  || lenormandMapSource.paginas.filter((page) => page.categoria === 'Carta').length !== 36
  || lenormandMapSource.combinacoes?.length !== 16) {
  throw new Error('O Mapa do Baralho Cigano precisa conter 47 páginas, 36 cartas e 16 combinações.');
}
const notesByNumber = new Map(lenormandNotes.map((notes) => [notes.numero, notes]));
if (notesByNumber.size !== 36 || sourceLenormand.length !== 36) {
  throw new Error('O conteúdo de estudo do Baralho Cigano precisa cobrir exatamente as 36 cartas.');
}
const studyLenormand = sourceLenormand.map((card) => makeLenormandStudyCard(card, notesByNumber.get(card.numero)));
writeData('lenormand.json', studyLenormand);
writeData('lenormand-author-original.json', readData('lenormand-author-original.json'));
writeData('lenormand-map-source.json', lenormandMapSource);
const combinationData = readData('lenormand-combos.json');
combinationData.extras = [
  ...(combinationData.extras || []),
  ...lenormandNotes.map((notes) => {
    const [firstNumber, secondNumber] = notes.exemplo.cartas;
    const first = studyLenormand.find((card) => card.numero === firstNumber);
    const second = studyLenormand.find((card) => card.numero === secondNumber);
    return {
      cartas: [firstNumber, secondNumber],
      titulo: `${first.nome} + ${second.nome}`,
      texto: notes.exemplo.texto,
      fonte: 'Síntese autoral de estudo',
      sinteseAutoral: true,
    };
  }),
];
writeData('lenormand-combos.json', makeCombinationData(combinationData, studyLenormand));
const sourceCombinations = readData('source-combinations.json');
const themedCombinations = readData('combos-tematicos.json').flatMap((group) => Object.entries(group.itens).map(([other, texto]) => ({
  cartas: [group.carta, Number(other)],
  tema: group.titulo,
  texto,
  fonte: group.fonte,
})));
const mapCombinations = lenormandMapSource.combinacoes.map((entry) => ({
  cartas: entry.cartas,
  titulo: entry.titulo,
  texto: entry.texto,
  fonte: 'Mapa do Baralho Cigano',
  pagina: entry.pagina,
}));
sourceCombinations.lenormand = [...themedCombinations, ...sourceCombinations.lenormand, ...mapCombinations];
writeData('source-combinations.json', sourceCombinations);
writeData('correspondencias.json', readData('correspondencias.json'));
writeData('tarot-contextos.json', readData('tarot-contextos.json'));
writeData('tarot-source-book.json', readData('tarot-source-book.json'));
writeData('tarot-major.json', readData('tarot-major.json').map(makeTarotStudyCard));
writeData('tarot-minor.json', readData('tarot-minor.json').map(makeTarotStudyCard));
writeData('spreads-and-guides.json', safeGuides);
writeData('court-study.json', []);

esbuild.buildSync({
  entryPoints: [path.join(root, 'scripts/native-app.js')],
  outfile: path.join(output, 'native-app.js'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2020',
});

console.log(`Prepared ${files.length} app assets and sanitized study data in ${path.relative(root, output)}/`);
