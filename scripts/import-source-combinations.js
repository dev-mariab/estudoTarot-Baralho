const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dataDirectory = path.join(root, 'data');
const outputPath = path.join(dataDirectory, 'source-combinations.json');
const [lenormandPdf, guidePdf] = process.argv.slice(2);

if (!lenormandPdf) {
  throw new Error('Informe o caminho do PDF de combinações Lenormand.');
}

for (const pdf of [lenormandPdf, guidePdf].filter(Boolean)) {
  if (!fs.existsSync(pdf)) throw new Error(`PDF não encontrado: ${pdf}`);
}

function extractText(pdf) {
  return execFileSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8' });
}

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

const lenormandCards = JSON.parse(fs.readFileSync(path.join(dataDirectory, 'lenormand.json'), 'utf8'));
const lenormandNames = new Map(lenormandCards.map((card) => [card.numero, card.nome]));
const existingData = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
const sourceCardLabels = new Map();
const addCardLabel = (label, number) => sourceCardLabels.set(label, number);

lenormandCards.forEach((card) => {
  addCardLabel(card.nome.replace(/^(?:o|a|os|as)\s+/i, ''), card.numero);
});
[
  ['Cavalheiro', 1],
  ['Navios', 3],
  ['Bouquet', 9],
  ['Estrela', 16],
  ['Estrelas', 16],
  ['Cachorro', 18],
  ['Caminho', 22],
  ['Anel', 25],
  ['Livros', 26],
  ['Homem', 28],
  ['Mulher', 29],
].forEach(([label, number]) => addCardLabel(label, number));
const sourceNumbersByLabel = new Map(
  [...sourceCardLabels].map(([label, number]) => [normalize(label), number]),
);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cardLabelPattern = [...sourceCardLabels.keys()]
  .sort((left, right) => right.length - left.length)
  .map(escapeRegex)
  .join('|');
const combinationHeadingPattern = new RegExp(
  `(${cardLabelPattern})\\s*\\+\\s*(${cardLabelPattern})\\s*\\((\\d{1,2})\\)\\s*:\\s*`,
  'giu',
);
const lenormandEntries = [];
const lenormandSourceText = extractText(lenormandPdf);
if ((lenormandSourceText.match(/\+/g) || []).length < 1200) {
  throw new Error('O PDF de combinações Lenormand não parece conter a matriz completa de pares.');
}

const sourceHeadings = [...lenormandSourceText.matchAll(combinationHeadingPattern)];
if (sourceHeadings.length < 1200) {
  throw new Error(`Foram encontradas apenas ${sourceHeadings.length} descrições de combinações no PDF.`);
}

const descriptionsByPair = new Map();
sourceHeadings.forEach((heading, index) => {
  const firstNumber = sourceNumbersByLabel.get(normalize(heading[1]));
  const secondLabelNumber = sourceNumbersByLabel.get(normalize(heading[2]));
  const secondNumber = Number(heading[3]);
  if (!firstNumber || !secondLabelNumber || secondLabelNumber !== secondNumber || firstNumber === secondNumber) {
    throw new Error(`Combinação inválida no PDF: ${heading[0].trim()}`);
  }

  const nextHeading = sourceHeadings[index + 1];
  const descriptionEnd = nextHeading ? nextHeading.index : lenormandSourceText.length;
  const texto = lenormandSourceText
    .slice(heading.index + heading[0].length, descriptionEnd)
    .replace(/\s+/g, ' ')
    .trim();
  if (!texto) throw new Error(`A combinação ${heading[1]} + ${heading[2]} não tem descrição.`);

  const key = `${firstNumber}:${secondNumber}`;
  if (descriptionsByPair.has(key)) throw new Error(`Combinação duplicada no PDF: ${heading[0].trim()}`);
  descriptionsByPair.set(key, {
    texto,
    pagina: (lenormandSourceText.slice(0, heading.index).match(/\f/g) || []).length + 1,
  });
});

for (let first = 1; first <= 36; first += 1) {
  for (let second = 1; second <= 36; second += 1) {
    if (first === second) continue;
    lenormandEntries.push({
      cartas: [first, second],
      fonte: 'Combinação das Cartas.pdf',
    });
  }
}

const entryByPair = new Map(lenormandEntries.map((entry) => [entry.cartas.join(':'), entry]));
descriptionsByPair.forEach((description, key) => {
  const entry = entryByPair.get(key);
  if (!entry) throw new Error(`A combinação ${key} não pertence à matriz Lenormand.`);
  Object.assign(entry, description);
});

function cardNumbers(value) {
  return [...value.matchAll(/\b(3[0-6]|[12]\d|[1-9])\s+(?=[\p{L}])/gu)]
    .map((match) => Number(match[1]))
    .filter((number) => lenormandNames.has(number));
}

function parseLenormandHeading(heading) {
  const alternatives = heading.split(/\s+ou\s+/i);
  if (alternatives.length < 2) {
    const cards = [...new Set(cardNumbers(heading))];
    return cards.length >= 2 ? [cards] : [];
  }

  const finalPlus = alternatives[0].lastIndexOf('+');
  if (finalPlus < 0) return [];
  const shared = cardNumbers(alternatives[0].slice(0, finalPlus));
  const firstVariant = cardNumbers(alternatives[0].slice(finalPlus + 1));
  const variants = [firstVariant, ...alternatives.slice(1).map(cardNumbers)];
  return variants
    .map((variant) => [...new Set([...shared, ...variant])])
    .filter((cards) => cards.length >= 2);
}

const guideSource = '248178117-combinacoes-de-cartas-doc.pdf';
const retainedEntries = existingData.lenormand.filter((entry) =>
  entry.fonte !== 'Combinação das Cartas.pdf' && (!guidePdf || entry.fonte !== guideSource));
if (guidePdf) {
  const guidePages = extractText(guidePdf).split('\f').slice(0, 22);
  guidePages.forEach((page, pageIndex) => {
    for (const line of page.split(/\r?\n/)) {
      const heading = line.trim().split(':', 1)[0].trim();
      if (!heading.includes('+')) continue;
      for (const cartas of parseLenormandHeading(heading)) {
        retainedEntries.push({
          cartas,
          fonte: guideSource,
          pagina: pageIndex + 1,
        });
      }
    }
  });
}

// Os temas de Tarot são curados à mão em data/source-combinations.json: o PDF usa uma
// fonte que corrompe letras na extração (ex.: "orça" por "Força"), então são preservados.
const result = {
  lenormand: [...lenormandEntries, ...retainedEntries],
  tarot: existingData.tarot,
};

fs.writeFileSync(outputPath, `${JSON.stringify(result, null, 2)}\n`);
const descriptionsMissing = lenormandEntries.filter((entry) => !entry.texto);
console.log(`Importados ${descriptionsByPair.size} textos para ${lenormandEntries.length} pares Lenormand; ${retainedEntries.length} registros de outras fontes e ${result.tarot.length} combinações Tarot preservados.`);
if (descriptionsMissing.length) {
  const missingNames = descriptionsMissing.map((entry) => entry.cartas.map((number) => lenormandNames.get(number)).join(' + '));
  console.warn(`A fonte não traz descrição para ${missingNames.join('; ')}.`);
}
