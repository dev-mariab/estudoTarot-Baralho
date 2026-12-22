const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dataDirectory = path.join(root, 'data');
const outputPath = path.join(dataDirectory, 'source-combinations.json');
const [lenormandPdf, guidePdf, tarotPdf] = process.argv.slice(2);

if (!lenormandPdf || !guidePdf || !tarotPdf) {
  throw new Error('Informe os caminhos dos PDFs: combinações Lenormand, guia e combinações Tarot.');
}

for (const pdf of [lenormandPdf, guidePdf, tarotPdf]) {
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
const lenormandEntries = [];
const lenormandSourceText = extractText(lenormandPdf);
if ((lenormandSourceText.match(/\+/g) || []).length < 1200) {
  throw new Error('O PDF de combinações Lenormand não parece conter a matriz completa de pares.');
}

for (let first = 1; first <= 36; first += 1) {
  for (let second = 1; second <= 36; second += 1) {
    if (first === second) continue;
    lenormandEntries.push({
      cartas: [first, second],
      fonte: 'Combinação das Cartas.pdf',
    });
  }
}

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

const guidePages = extractText(guidePdf).split('\f').slice(0, 22);
guidePages.forEach((page, pageIndex) => {
  for (const line of page.split(/\r?\n/)) {
    const heading = line.trim().split(':', 1)[0].trim();
    if (!heading.includes('+')) continue;
    for (const cartas of parseLenormandHeading(heading)) {
      lenormandEntries.push({
        cartas,
        fonte: '248178117-combinacoes-de-cartas-doc.pdf',
        pagina: pageIndex + 1,
      });
    }
  }
});

const tarotAliases = [
  [/\broda\s+da\s+fortuna\b/, 10],
  [/\bsacerdotisa\b|\bpapisa\b/, 2],
  [/\bi?mperatriz\b/, 3],
  [/\bi?mperador\b/, 4],
  [/\benamorados?\b/, 6],
  [/\bjulgamento\b/, 20],
  [/\btemperanca\b/, 14],
  [/\benforcado\b/, 12],
  [/\beremita\b/, 9],
  [/\bjustica\b/, 8],
  [/\bforca\b/, 11],
  [/\blouco\b/, 0],
  [/\bmago\b/, 1],
  [/\bpapa\b|\bhierofante\b/, 5],
  [/\bcarro\b/, 7],
  [/\bmorte\b/, 13],
  [/\bdiabo\b/, 15],
  [/\btorre\b/, 16],
  [/\bestrela\b/, 17],
  [/\blua\b/, 18],
  [/\bsol\b/, 19],
  [/\bmundo\b/, 21],
];

function tarotCardIds(value) {
  const normalized = normalize(value).replace(/[^\p{L}\p{N}\s]/gu, ' ');
  const found = [];
  for (const [pattern, number] of tarotAliases) {
    const matcher = new RegExp(pattern.source, 'gu');
    for (const match of normalized.matchAll(matcher)) {
      found.push({ number, index: match.index, end: match.index + match[0].length });
    }
  }
  const ordered = found.sort((a, b) => a.index - b.index);
  const groups = [];
  let group = [];
  for (const card of ordered) {
    if (group.length) {
      const previous = group[group.length - 1];
      const connector = normalized.slice(previous.end, card.index);
      if (!/^[\s,;+/&-]*(?:(?:e|ou|com|mais|de|do|da|o|a|os|as)\b[\s,;+/&-]*)*$/i.test(connector)) {
        groups.push(group);
        group = [];
      }
    }
    group.push(card);
  }
  if (group.length) groups.push(group);

  return groups
    .map((cards) => [...new Set(cards.map(({ number }) => `major-${number}`))])
    .find((cards) => cards.length >= 2) || [];
}

const tarotEntries = [];
extractText(tarotPdf).split('\f').forEach((page, pageIndex) => {
  for (const line of page.split(/\r?\n/)) {
    const delimiter = line.indexOf('=');
    if (delimiter < 0) continue;
    const cartas = tarotCardIds(line.slice(delimiter + 1));
    if (cartas.length < 2) continue;
    tarotEntries.push({
      cartas,
      fonte: 'Tarot e combinações (PDF)',
      pagina: pageIndex + 1,
    });
  }
});

const result = {
  lenormand: lenormandEntries,
  tarot: tarotEntries,
};

fs.writeFileSync(outputPath, `${JSON.stringify(result, null, 2)}\n`);
console.log(`Importadas ${lenormandEntries.length} combinações Lenormand e ${tarotEntries.length} combinações Tarot.`);
