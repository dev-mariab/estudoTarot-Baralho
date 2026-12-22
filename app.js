/* =====================================================================
   Estudo dos Oráculos — Tarot & Baralho Cigano (Mobile-First PWA)
   Offline-first, zero dependencies, 100% client-side.
   ===================================================================== */

const STORAGE_KEY = 'oraculo_estudo_state_v1';
const TAROT_SOURCE_CARD_PAGES = {
  major: [1, 2, 3, 5, 6, 7, 9, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26],
  suits: {
    paus: [28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 41, 39, 40],
    copas: [43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56],
    espadas: [58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71],
    ouros: [73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86],
  },
};
const TAROT_SOURCE_CONTINUATION_CARD_PAGES = {
  4: 'major-2',
  8: 'major-5',
  10: 'major-6',
  12: 'major-7',
};

const state = {
  tab: 'inicio',
  data: {
    lenormand: [],
    combos: { matriz: {}, extras: [], polaridadeLinhaAguas: { positivas: [], neutras: [], negativas: [] } },
    sourceCombos: { lenormand: [], tarot: [] },
    lenormandAuthor: { fonte: '', autoria: '', aviso: '', cartas: [] },
    lenormandMapSource: { titulo: '', aviso: '', paginas: [], combinacoes: [] },
    tarotMajor: [],
    tarotMinor: [],
    tarotAll: [],
    spreads: { spreadsCigano: [], spreadsTarot: [], praticasRapidasTarot: [], mesaRealGuia: {}, referencialCasas: [], cartasInvertidas: {} },
    courtStudy: [],
    correspondencias: { cartas: [], referencias: [], fontes: [], aviso: '' },
    tarotContextos: { cartas: {}, fonte: '' },
    tarotSourceBook: { fonte: '', aviso: '', paginas: [] },
  },
  tarotFilter: 'todos',
  tarotQuery: '',
  ciganoFilter: 'todas',
  ciganoQuery: '',
  practiceTool: 'combos',
  comboA: 1,
  comboB: 24,
  comboC: 36,
  comboSearch: '',
  comboCatalogDeck: 'todas',
  spreadDeck: 'cigano',
  spreadCat: 'todas',
  activeSpread: null,
  drawnCards: [],
  allowReversed: false,
  mesaLayout: '4x8',
  mesaCards: [],
  mesaSig: 29,
  flashDeck: 'cigano',
  flashIndex: 0,
  flashOrder: [],
  flashFlipped: false,
  flashHits: 0,
  flashMiss: 0,
  refBirth: '',
  refYear: new Date().getFullYear(),
  diaryTab: 'leituras',
  sourceBookQuery: '',
  lenormandMapQuery: '',
  modal: { type: null, id: null, tab: 'geral' },
  persisted: loadPersisted(),
};

function loadPersisted() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return {
    theme: 'dark',
    favorites: [], // ['tarot:major-0', 'cigano:1']
    studied: [],   // ['tarot:major-0', 'cigano:1']
    notes: {},     // { 'tarot:major-0': '...', 'cigano:1': '...' }
    diary: [],     // [{ id, date, deck, title, question, cards, text }]
    daily: null,   // { date: 'YYYY-MM-DD', tarotId, ciganoNum, flippedT, flippedC }
  };
}

function savePersisted() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.persisted));
    return true;
  } catch (error) {
    console.error('Não foi possível salvar os dados locais:', error);
    return false;
  }
}

function validateStudyBackup(backup) {
  const data = backup?.data;
  const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  const isStringArray = (value) => Array.isArray(value) && value.every((item) => typeof item === 'string');
  const validDiary = (value) => Array.isArray(value) && value.every((entry) =>
    isRecord(entry) &&
    ['id', 'date', 'title', 'question', 'cards', 'text'].every((key) => typeof entry[key] === 'string') &&
    ['tarot', 'cigano', 'ambos'].includes(entry.deck)
  );
  const validNotes = (value) => isRecord(value) && Object.values(value).every((note) => typeof note === 'string');

  if (backup?.schemaVersion !== 1 || !isRecord(data)) throw new Error('Arquivo de backup não reconhecido.');
  if (!['dark', 'light'].includes(data.theme)) throw new Error('Tema inválido no backup.');
  if (!isStringArray(data.favorites) || !isStringArray(data.studied)) throw new Error('Favoritos ou progresso inválidos no backup.');
  if (!validNotes(data.notes) || !validDiary(data.diary)) throw new Error('Anotações ou diário inválidos no backup.');
  if (data.daily !== null && (!isRecord(data.daily) ||
      typeof data.daily.date !== 'string' ||
      typeof data.daily.tarotId !== 'string' ||
      !Number.isInteger(data.daily.ciganoNum) ||
      typeof data.daily.flippedT !== 'boolean' ||
      typeof data.daily.flippedC !== 'boolean')) {
    throw new Error('Carta do dia inválida no backup.');
  }

  return {
    theme: data.theme,
    favorites: data.favorites,
    studied: data.studied,
    notes: data.notes,
    diary: data.diary,
    daily: data.daily,
  };
}

function exportStudyBackup() {
  const backup = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: state.persisted,
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `estudo-dos-oraculos-backup-${todayStr()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Backup exportado.');
}

async function importStudyBackup(file) {
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) throw new Error('O arquivo excede o limite de 2 MB.');
  const backup = JSON.parse(await file.text());
  const restored = validateStudyBackup(backup);
  if (!window.confirm('Importar este backup substituirá os favoritos, anotações e diário atuais. Deseja continuar?')) return;
  const previous = state.persisted;
  state.persisted = restored;
  if (!savePersisted()) {
    state.persisted = previous;
    throw new Error('o armazenamento local recusou os dados. Libere espaço e tente novamente.');
  }
  applyTheme();
  ensureDailyCards();
  renderCurrentTab();
  showToast('Backup restaurado.');
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function norm(str) {
  return String(str ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

let toastTimer;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function suitIcon(naipe) {
  return { paus: '🔥', copas: '💧', espadas: '🌬️', ouros: '🌿' }[naipe] || '✦';
}

function elementIcon(el) {
  const n = norm(el);
  if (n.includes('fogo')) return '🔥';
  if (n.includes('agua')) return '💧';
  if (n.includes('ar')) return '🌬️';
  if (n.includes('terra')) return '🌿';
  return '✧';
}

function ciganoGlyph(num) {
  const map = {
    1: '🐎', 2: '🍀', 3: '⛵', 4: '🏠', 5: '🌳', 6: '☁️', 7: '🐍', 8: '⚰️',
    9: '💐', 10: '🌾', 11: '⚡', 12: '🐦', 13: '🧒', 14: '🦊', 15: '🐻', 16: '⭐',
    17: '🕊️', 18: '🐕', 19: '🏰', 20: '🌳', 21: '⛰️', 22: '🛤️', 23: '🐭', 24: '❤️',
    25: '💍', 26: '📖', 27: '✉️', 28: '🤵', 29: '💃', 30: '⚜️', 31: '☀️', 32: '🌙',
    33: '🔑', 34: '🐟', 35: '⚓', 36: '✝️',
  };
  return map[num] || '✦';
}

function polBadge(pol) {
  const p = norm(pol);
  if (p.includes('positiv')) return '<span class="badge badge-pos">Positiva</span>';
  if (p.includes('negativ')) return '<span class="badge badge-neg">Negativa</span>';
  return '<span class="badge badge-neu">Neutra</span>';
}

function isFav(key) { return state.persisted.favorites.includes(key); }
function isStudied(key) { return state.persisted.studied.includes(key); }

function toggleFav(key) {
  const arr = state.persisted.favorites;
  const idx = arr.indexOf(key);
  if (idx >= 0) {
    arr.splice(idx, 1);
    showToast('Removida dos favoritos');
  } else {
    arr.push(key);
    showToast('Salva nos favoritos ★');
  }
  savePersisted();
}

function toggleStudied(key) {
  const arr = state.persisted.studied;
  const idx = arr.indexOf(key);
  if (idx >= 0) {
    arr.splice(idx, 1);
    showToast('Marcada para revisar');
  } else {
    arr.push(key);
    showToast('Marcada como estudada ✓');
  }
  savePersisted();
}

function getTarotCard(id) { return state.data.tarotAll.find((c) => c.id === id); }
function tarotImagePath(card) { return `images/tarot/${card.id}.webp`; }
function getLenormandReadingPolarity(card) { return card.polaridadePessoal || card.polaridadeLinhaAguas; }
function tarotSourceCardIdForPage(pageNumber) {
  const continuationCardId = TAROT_SOURCE_CONTINUATION_CARD_PAGES[pageNumber];
  if (continuationCardId) return continuationCardId;
  const majorIndex = TAROT_SOURCE_CARD_PAGES.major.indexOf(pageNumber);
  if (majorIndex >= 0) return `major-${majorIndex}`;
  for (const [suit, pages] of Object.entries(TAROT_SOURCE_CARD_PAGES.suits)) {
    const cardIndex = pages.indexOf(pageNumber);
    if (cardIndex >= 0) return `${suit}-${cardIndex + 1}`;
  }
  return null;
}
function tarotSourcePagesForCard(cardId) {
  return state.data.tarotSourceBook.paginas.filter((page) => tarotSourceCardIdForPage(page.pagina) === cardId);
}
function formatTarotSourceText(text, card, pageTitle) {
  const sectionPattern = /^(ATRIBUTOS|DESAFIOS|SIGNIFICADO GERAL DA CARTA|SIGNIFICADO DOS SÍMBOLOS|PLANO ESPIRITUAL|PLANO PSICOLÓGICO|PLANO CONCRETO|RISCO|OBJETIVO|TAREFA|ARQUÉTIPO|ANOTAÇÕES)(:)?\s*(.*)$/i;
  const paragraphs = String(text || '')
    .replace(/\r\n?/g, '\n')
    .split(/\n[ \t]*\n+/)
    .map((paragraph) => paragraph.replace(/[ \t]*\n[ \t]*/g, ' ').replace(/[ \t]{2,}/g, ' ').trim())
    .filter((paragraph) => paragraph && !/^\d{1,3}$/.test(paragraph));
  const repeatedHeadings = [card.nome, card.nomeEn, card.tema, pageTitle]
    .map((heading) => norm(heading).replace(/[^a-z0-9]+/g, ' ').trim());
  const firstHeading = norm(paragraphs[0] || '').replace(/[^a-z0-9]+/g, ' ').trim();
  if (repeatedHeadings.includes(firstHeading)) paragraphs.shift();

  return paragraphs.map((paragraph) => {
    const section = paragraph.match(sectionPattern);
    if (!section) return `<p class="source-text-paragraph">${esc(paragraph)}</p>`;
    const heading = `${section[1]}${section[2] || ''}`;
    return `<section class="source-text-section"><h5>${esc(heading)}</h5>${section[3] ? `<p>${esc(section[3])}</p>` : ''}</section>`;
  }).join('');
}
function getCiganoCard(num) { return state.data.lenormand.find((c) => c.numero === Number(num)); }
function getLenormandAuthorText(num) {
  return state.data.lenormandAuthor.cartas.find((card) => card.numero === Number(num));
}
function getAllSpreads() { return [...state.data.spreads.spreadsCigano, ...state.data.spreads.spreadsTarot]; }
function combineLenormandCards(first, second) {
  const sourceSummary = state.data.combos.matriz[`${first.numero}-${second.numero}`];
  if (sourceSummary) return sourceSummary;
  const firstTerms = (first.palavrasChave || []).slice(0, 2).join(' e ') || first.nome;
  const secondTerms = (second.palavrasChave || []).slice(0, 2).join(' e ') || second.nome;
  return `${first.nome} destaca ${firstTerms}; ${second.nome} acrescenta ${secondTerms}. Relacione os dois temas à pergunta e às posições da tiragem.`;
}

/* Páginas externas do Oráculo dos Deuses (apenas links; o conteúdo permanece no site). */
const ORACULO_URL = 'https://oraculodosdeuses.com.br';
const ORACULO_CIGANO = ['o-cavaleiro', 'o-trevo', 'o-navio', 'a-casa', 'arvore', 'as-nuvens', 'a-cobra', 'o-caixao', 'o-buque', 'a-foice', 'o-chicote', 'os-passaros', 'a-crianca', 'a-raposa', 'o-urso', 'a-estrela', 'a-cegonha', 'o-cachorro', 'a-torre', 'o-jardim', 'a-montanha', 'os-caminhos', 'os-ratos', 'o-coracao', 'o-anel', 'o-livro', 'a-carta', 'o-cigano', 'a-cigana', 'os-lirios', 'o-sol', 'a-lua', 'a-chave', 'os-peixes', 'a-ancora', 'a-cruz'];
const ORACULO_MAIORES = ['o-louco', 'o-mago', 'a-sacerdotisa', 'a-imperatriz', 'o-imperador', 'o-hierofante', 'os-amantes', 'o-carro', 'a-forca', 'o-eremita', 'a-roda-da-fortuna', 'a-justica', 'o-enforcado', 'a-morte', 'a-temperanca', 'o-diabo', 'a-torre', 'a-estrela', 'a-lua', 'o-sol', 'o-julgamento', 'o-mundo'];
const ORACULO_POSTOS = ['as', 'dois', 'tres', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'valete', 'cavaleiro', 'rainha', 'rei'];

function oraculoTarotUrl(card) {
  const slug = card.arcano === 'maior' ? ORACULO_MAIORES[card.numero] : `${ORACULO_POSTOS[Number(card.id.split('-')[1]) - 1]}-de-${card.naipe}`;
  return `${ORACULO_URL}/combinacoes/${slug}`;
}

function externalLink(url, label) {
  return `<a class="btn btn-secondary btn-block mt-1" href="${url}" target="_blank" rel="noopener noreferrer" data-oraculo-link>${label} ↗</a>`;
}

function kvBlock(title, rows) {
  const filled = rows.filter(([, value]) => value);
  if (!filled.length) return '';
  return `<div class="detail-block"><h4>${esc(title)}</h4>${filled.map(([label, value]) => `<p><strong>${esc(label)}:</strong> ${esc(value)}</p>`).join('')}</div>`;
}

function getCorrespondence(num) {
  return state.data.correspondencias.cartas.find((c) => c.numero === Number(num)) || {};
}

/* Pares temáticos (Caixão, Coração, Carta e Urso) que envolvem as duas cartas, em qualquer ordem. */
function themedPairs(first, second) {
  return state.data.sourceCombos.lenormand.filter((e) => e.tema
    && ((e.cartas[0] === first && e.cartas[1] === second) || (e.cartas[0] === second && e.cartas[1] === first)));
}

/* Carta pessoal: soma dia + mês + ano (e o ano atual, para a carta do ano) e soma os algarismos. */
function personalCard(day, month, year, currentYear = 0) {
  let total = day + month + year + currentYear;
  do { total = String(total).split('').reduce((sum, digit) => sum + Number(digit), 0); } while (total > 36);
  return total;
}

function comboSearchText(entry) {
  return `${entry.titulo} ${entry.tema || ''} ${entry.texto} ${entry.fonte} ${entry.cards.map((card) => `${card.nome} ${card.numero ?? card.romano ?? ''}`).join(' ')}`;
}

function getSourceComboCatalog() {
  const entries = [];
  const addEntries = (deck, sourceEntries) => {
    sourceEntries.forEach((entry) => {
      const cards = entry.cartas.map((id) => deck === 'lenormand' ? getCiganoCard(id) : getTarotCard(id)).filter(Boolean);
      if (cards.length < 2) return;
      const sequence = cards.map((card) => `${deck === 'lenormand' ? card.numero : card.romano || card.numero} ${card.nome}`).join(' + ');
      entries.push({
        deck,
        cards,
        tema: entry.tema || '',
        obs: entry.obs || '',
        fonte: entry.fonte,
        pagina: entry.pagina,
        texto: entry.texto || '',
        titulo: entry.titulo || (entry.tema ? `${entry.tema}: ${sequence}` : sequence),
      });
    });
  };

  addEntries('lenormand', state.data.sourceCombos.lenormand);
  addEntries('tarot', state.data.sourceCombos.tarot);
  return entries;
}

function sourceComboSummary(entry) {
  if (entry.texto) return entry.texto;
  if (entry.tema) return `Associação indicada na fonte para o tema “${entry.tema}”. ${entry.obs || 'Confirme com a pergunta e o restante da tiragem.'}`;
  if (entry.deck === 'lenormand' && entry.cards.length === 2) {
    return combineLenormandCards(entry.cards[0], entry.cards[1]);
  }
  const themes = entry.cards.map((card) => `${card.nome}: ${(card.palavrasChave || card.atributos || [card.tema]).slice(0, 2).join(' e ')}`);
  return `A sequência relaciona ${themes.join(' → ')}. Leia as cartas como etapas ou aspectos da pergunta, e não como uma previsão isolada.`;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function ensureDailyCards() {
  const t = todayStr();
  if (!state.persisted.daily || state.persisted.daily.date !== t) {
    const tCard = state.data.tarotAll[Math.floor(Math.random() * state.data.tarotAll.length)];
    const cCard = state.data.lenormand[Math.floor(Math.random() * state.data.lenormand.length)];
    state.persisted.daily = {
      date: t,
      tarotId: tCard.id,
      ciganoNum: cCard.numero,
      flippedT: false,
      flippedC: false,
    };
    savePersisted();
  }
}

function drawNewDaily() {
  const tCard = state.data.tarotAll[Math.floor(Math.random() * state.data.tarotAll.length)];
  const cCard = state.data.lenormand[Math.floor(Math.random() * state.data.lenormand.length)];
  state.persisted.daily = {
    date: todayStr(),
    tarotId: tCard.id,
    ciganoNum: cCard.numero,
    flippedT: false,
    flippedC: false,
  };
  savePersisted();
  renderCurrentTab();
  showToast('Novas cartas sorteadas!');
}

/* =====================================================================
   Theme & Init
   ===================================================================== */
function applyTheme() {
  const light = state.persisted.theme === 'light';
  document.body.classList.toggle('theme-light', light);
  const icon = document.getElementById('theme-icon');
  if (icon) icon.textContent = light ? '☾' : '☀';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', light ? '#f6f0e4' : '#0f0c1b');
}

async function init() {
  applyTheme();
  wireShellEvents();
  try {
    const [lenormand, combos, sourceCombos, lenormandAuthor, lenormandMapSource, tarotMajor, tarotMinor, spreads, courtStudy, correspondencias, tarotContextos, tarotSourceBook] = await Promise.all([
      fetch('data/lenormand.json').then((r) => r.json()),
      fetch('data/lenormand-combos.json').then((r) => r.json()),
      fetch('data/source-combinations.json').then((r) => r.json()),
      fetch('data/lenormand-author-original.json').then((r) => r.json()),
      fetch('data/lenormand-map-source.json').then((r) => r.json()),
      fetch('data/tarot-major.json').then((r) => r.json()),
      fetch('data/tarot-minor.json').then((r) => r.json()),
      fetch('data/spreads-and-guides.json').then((r) => r.json()),
      fetch('data/court-study.json').then((r) => r.json()),
      fetch('data/correspondencias.json').then((r) => r.json()),
      fetch('data/tarot-contextos.json').then((r) => r.json()),
      fetch('data/tarot-source-book.json').then((r) => r.json()),
    ]);
    state.data.lenormand = lenormand;
    state.data.combos = combos;
    state.data.sourceCombos = sourceCombos;
    state.data.lenormandAuthor = lenormandAuthor;
    state.data.lenormandMapSource = lenormandMapSource;
    state.data.tarotMajor = tarotMajor;
    state.data.tarotMinor = tarotMinor;
    state.data.tarotAll = [...tarotMajor, ...tarotMinor];
    state.data.spreads = spreads;
    state.data.courtStudy = courtStudy;
    state.data.correspondencias = correspondencias;
    state.data.tarotContextos = tarotContextos;
    state.data.tarotSourceBook = tarotSourceBook;
    state.mesaCards = shuffle(lenormand.map((c) => c.numero));
    resetFlashOrder();
    ensureDailyCards();
    renderCurrentTab();
  } catch (err) {
    console.error(err);
    document.getElementById('main-content').innerHTML = `
      <div class="surface">
        <h3 class="section-title">Não foi possível carregar os dados</h3>
        <p class="text-muted mt-1">Abra este aplicativo através de um servidor local (ex.: <code>python3 -m http.server</code>) ou publique no GitHub Pages para que os arquivos JSON e o modo offline funcionem corretamente.</p>
      </div>`;
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function wireShellEvents() {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('btn-theme-toggle').addEventListener('click', () => {
    state.persisted.theme = state.persisted.theme === 'light' ? 'dark' : 'light';
    savePersisted();
    applyTheme();
  });

  document.getElementById('btn-global-search').addEventListener('click', openSearch);
  document.getElementById('btn-search-close').addEventListener('click', closeSearch);
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!document.getElementById('search-overlay').classList.contains('hidden')) closeSearch();
    else if (!document.getElementById('modal-overlay').classList.contains('hidden')) closeModal();
  });
  document.getElementById('search-overlay').addEventListener('click', (e) => {
    if (e.target.id === 'search-overlay') closeSearch();
  });
  document.getElementById('global-search-input').addEventListener('input', (e) => renderGlobalSearch(e.target.value));

  document.getElementById('btn-modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-overlay').addEventListener('click', (e) => {
    if (e.target.id === 'modal-overlay') closeModal();
  });
  document.getElementById('btn-modal-fav').addEventListener('click', () => {
    if (!state.modal.type || state.modal.id == null) return;
    const key = `${state.modal.type}:${state.modal.id}`;
    toggleFav(key);
    updateModalFavBtn();
    renderCurrentTab();
  });
}

function switchTab(tab, opts = {}) {
  state.tab = tab;
  if (opts.practiceTool) state.practiceTool = opts.practiceTool;
  if (opts.diaryTab) state.diaryTab = opts.diaryTab;
  document.querySelectorAll('.nav-item').forEach((b) => {
    const active = b.dataset.tab === tab;
    b.classList.toggle('active', active);
    if (active) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  const sub = {
    inicio: 'Tarot & Baralho Cigano',
    tarot: '78 Arcanos • 22 Maiores + 56 Menores',
    cigano: '36 Cartas • Petit Lenormand',
    pratica: 'Combinações, Tiragens & Estudo Ativo',
    diario: 'Leituras, Favoritas & Guias',
  }[tab];
  document.getElementById('header-subtitle').textContent = sub;
  renderCurrentTab();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderCurrentTab() {
  const main = document.getElementById('main-content');
  if (state.tab === 'inicio') renderHome(main);
  else if (state.tab === 'tarot') renderTarot(main);
  else if (state.tab === 'cigano') renderCigano(main);
  else if (state.tab === 'pratica') renderPractice(main);
  else if (state.tab === 'diario') renderDiary(main);
}

/* =====================================================================
   TAB 1: INÍCIO
   ===================================================================== */
function renderHome(main) {
  ensureDailyCards();
  const d = state.persisted.daily;
  const tCard = getTarotCard(d.tarotId) || state.data.tarotAll[0];
  const cCard = getCiganoCard(d.ciganoNum) || state.data.lenormand[0];
  const totalCards = state.data.tarotAll.length + state.data.lenormand.length;
  const studiedCount = state.persisted.studied.length;
  const favCount = state.persisted.favorites.length;
  const comboCount = state.data.sourceCombos.lenormand.length + state.data.sourceCombos.tarot.length;
  const totalSpreads = getAllSpreads().length;

  const inv = state.data.spreads.cartasInvertidas;

  main.innerHTML = `
    <section class="hero-banner">
      <h2>Seu santuário de estudo</h2>
      <p>Estude <strong>78 Arcanos do Tarot</strong>, <strong>36 cartas Lenormand</strong>, tiragens e <strong>${comboCount.toLocaleString('pt-BR')} registros de combinações</strong> indexados dos PDFs.</p>
      <div class="stats-row">
        <div class="stat-pill"><span class="stat-val">${studiedCount}/${totalCards}</span><span class="stat-lbl">Estudadas</span></div>
        <div class="stat-pill"><span class="stat-val">${favCount}</span><span class="stat-lbl">Favoritas</span></div>
        <div class="stat-pill"><span class="stat-val">${totalSpreads}</span><span class="stat-lbl">Tiragens</span></div>
      </div>
    </section>

    <div class="section-head">
      <h3 class="section-title">Carta do Dia</h3>
      <button class="btn btn-secondary btn-sm" id="btn-redraw-daily">↻ Sortear</button>
    </div>

    <div class="daily-grid">
      <div class="flip-card ${d.flippedT ? 'flipped' : ''}" id="daily-tarot-card" role="button" tabindex="0">
        <div class="flip-inner">
          <div class="flip-face flip-back">
            <div class="card-ornament">✦</div>
            <strong style="font-family:'Cinzel',serif;font-size:13.5px;color:var(--gold-bright)">Tarot do Dia</strong>
            <span class="tap-hint">Toque para revelar</span>
          </div>
          <div class="flip-face flip-front">
            <div>
              <div class="card-kicker">Tarot • ${tCard.arcano === 'maior' ? 'Arcano Maior' : esc(tCard.naipeNome)}</div>
              <h3>${esc(tCard.nome)}</h3>
              <p>${esc(tCard.tema)} — ${esc(tCard.lightSeer)}</p>
            </div>
            <span class="tap-hint" data-open-tarot="${esc(tCard.id)}">Abrir estudo →</span>
          </div>
        </div>
      </div>

      <div class="flip-card ${d.flippedC ? 'flipped' : ''}" id="daily-cigano-card" role="button" tabindex="0">
        <div class="flip-inner">
          <div class="flip-face flip-back">
            <div class="card-ornament">☾</div>
            <strong style="font-family:'Cinzel',serif;font-size:13.5px;color:var(--gold-bright)">Cigano do Dia</strong>
            <span class="tap-hint">Toque para revelar</span>
          </div>
          <div class="flip-face flip-front">
            <div>
              <div class="card-kicker">Baralho Cigano • ${cCard.numero}</div>
              <h3>${ciganoGlyph(cCard.numero)} ${esc(cCard.nome)}</h3>
              <p>${esc(cCard.frase || cCard.mapa.significadoGeral)}</p>
            </div>
            <span class="tap-hint" data-open-cigano="${cCard.numero}">Abrir estudo →</span>
          </div>
        </div>
      </div>
    </div>

    <div class="section-head">
      <h3 class="section-title">Acesso Rápido</h3>
    </div>

    <div class="quick-grid">
      <button class="quick-tile" data-go="pratica" data-tool="combos">
        <span class="qt-icon">🔗</span>
        <span class="qt-title">Combinações</span>
        <span class="qt-desc">${comboCount.toLocaleString('pt-BR')} registros pesquisáveis de Lenormand e Tarot.</span>
      </button>
      <button class="quick-tile" data-go="pratica" data-tool="tiragens">
        <span class="qt-icon">🃏</span>
        <span class="qt-title">Tiragens</span>
        <span class="qt-desc">${totalSpreads} métodos interativos com sorteio real.</span>
      </button>
      <button class="quick-tile" data-go="pratica" data-tool="mesa">
        <span class="qt-icon">▦</span>
        <span class="qt-title">Mesa Real</span>
        <span class="qt-desc">Grand Tableau 4×8+4 e 9×4 + 9 cruzamentos.</span>
      </button>
      <button class="quick-tile" data-go="pratica" data-tool="flash">
        <span class="qt-icon">🧠</span>
        <span class="qt-title">Flashcards</span>
        <span class="qt-desc">Quiz ativo para Tarot, Cigano e Orixás.</span>
      </button>
      <button class="quick-tile" data-go="pratica" data-tool="referencial">
        <span class="qt-icon">🧭</span>
        <span class="qt-title">Referencial</span>
        <span class="qt-desc">Calculadora das 13 Casas de Nascimento.</span>
      </button>
      <button class="quick-tile" data-go="diario" data-dtab="guias">
        <span class="qt-icon">📜</span>
        <span class="qt-title">Guias &amp; Práticas</span>
        <span class="qt-desc">Exercícios originais e roteiro de leitura.</span>
      </button>
    </div>

    ${inv?.modos ? `
    <div class="section-head">
      <h3 class="section-title">Cartas Invertidas no Tarot</h3>
      <span class="section-meta">Palavras-chave para estudo</span>
    </div>
    <div class="surface">
      ${inv.modos.map((m) => `
        <div style="margin-bottom:10px">
          <strong style="color:var(--gold-bright);font-size:13px">${esc(m.titulo)}</strong>
          <p class="text-muted" style="margin:3px 0 0">${esc(m.texto)}</p>
        </div>
      `).join('')}
    </div>` : ''}
  `;

  document.getElementById('btn-redraw-daily').addEventListener('click', drawNewDaily);

  document.getElementById('daily-tarot-card').addEventListener('click', (e) => {
    const open = e.target.closest('[data-open-tarot]');
    if (open) { openTarotModal(open.dataset.openTarot); return; }
    state.persisted.daily.flippedT = !state.persisted.daily.flippedT;
    savePersisted();
    e.currentTarget.classList.toggle('flipped');
  });

  document.getElementById('daily-cigano-card').addEventListener('click', (e) => {
    const open = e.target.closest('[data-open-cigano]');
    if (open) { openCiganoModal(Number(open.dataset.openCigano)); return; }
    state.persisted.daily.flippedC = !state.persisted.daily.flippedC;
    savePersisted();
    e.currentTarget.classList.toggle('flipped');
  });

  main.querySelectorAll('[data-go]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.go, { practiceTool: btn.dataset.tool, diaryTab: btn.dataset.dtab }));
  });
}

/* =====================================================================
   TAB 2: TAROT (78 Arcanos)
   ===================================================================== */
function renderTarot(main) {
  const filters = [
    { id: 'todos', label: 'Todos (78)' },
    { id: 'estudar', label: 'A estudar' },
    { id: 'maior', label: 'Maiores (22)' },
    { id: 'paus', label: '🔥 Paus (14)' },
    { id: 'copas', label: '💧 Copas (14)' },
    { id: 'espadas', label: '🌬️ Espadas (14)' },
    { id: 'ouros', label: '🌿 Ouros (14)' },
    { id: 'fav', label: '★ Favoritos' },
  ];

  main.innerHTML = `
    <div class="filter-box">
      <input class="input-field" id="tarot-search" type="search" placeholder="Buscar arcano, tema, atributo, símbolo, arquétipo…" value="${esc(state.tarotQuery)}" />
      <div class="chips-scroll">
        ${filters.map((f) => `<button class="chip ${state.tarotFilter === f.id ? 'active' : ''}" data-tf="${f.id}">${f.label}</button>`).join('')}
      </div>
    </div>
    <div id="tarot-list-wrap"></div>
  `;

  const paintList = () => {
    const q = norm(state.tarotQuery);
    const items = state.data.tarotAll.filter((c) => {
      if (state.tarotFilter === 'maior' && c.arcano !== 'maior') return false;
      if (state.tarotFilter === 'estudar' && isStudied(`tarot:${c.id}`)) return false;
      if (['paus', 'copas', 'espadas', 'ouros'].includes(state.tarotFilter) && c.naipe !== state.tarotFilter) return false;
      if (state.tarotFilter === 'fav' && !isFav(`tarot:${c.id}`)) return false;
      if (!q) return true;
      const hay = norm(`${c.nome} ${c.nomeEn} ${c.tema} ${c.arquetipo} ${c.elemento} ${c.astrologia || ''} ${(c.atributos || []).join(' ')} ${c.lightSeer} ${c.shadowSeer} ${c.significadoGeral}`);
      return hay.includes(q);
    });

    const wrap = document.getElementById('tarot-list-wrap');
    if (!items.length) {
      wrap.innerHTML = `<div class="empty-state">Nenhuma carta encontrada para essa busca.</div>`;
      return;
    }
    wrap.innerHTML = `
      <p class="section-meta mb-1">${items.length} carta(s) exibida(s)</p>
      <div class="deck-grid">
        ${items.map((c) => {
          const fav = isFav(`tarot:${c.id}`);
          const std = isStudied(`tarot:${c.id}`);
          const badgeNum = c.arcano === 'maior' ? c.romano : (c.numero === 1 ? 'Ás' : c.numero === 11 ? 'Val' : c.numero === 12 ? 'Cav' : c.numero === 13 ? 'Rai' : c.numero === 14 ? 'Rei' : c.numero);
          return `
            <button class="oracle-card" data-tid="${esc(c.id)}">
              ${fav ? '<span class="card-fav-dot" title="Favorita">★</span>' : ''}
              <div class="oracle-card-top">
                <span class="card-num-badge">${esc(badgeNum)}</span>
                <span class="card-suit-icon">${c.arcano === 'maior' ? '✦' : suitIcon(c.naipe)}</span>
              </div>
              <img class="tarot-card-art" src="${tarotImagePath(c)}" alt="${esc(c.nome)}" loading="lazy" decoding="async">
              <div>
                <div class="oracle-card-name">${esc(c.nome)}</div>
                <div class="oracle-card-theme">${esc(c.tema)}</div>
              </div>
              <div class="card-badges">
                <span class="badge badge-gold">${esc(c.elemento)}</span>
                ${std ? '<span class="badge badge-pos">✓</span>' : ''}
                ${c.lenormandNum ? `<span class="badge badge-rose">BC ${c.lenormandNum}</span>` : ''}
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `;
    wrap.querySelectorAll('[data-tid]').forEach((btn) => {
      btn.addEventListener('click', () => openTarotModal(btn.dataset.tid));
    });
  };

  paintList();
  document.getElementById('tarot-search').addEventListener('input', (e) => {
    state.tarotQuery = e.target.value;
    paintList();
  });
  main.querySelectorAll('[data-tf]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.tarotFilter = chip.dataset.tf;
      main.querySelectorAll('[data-tf]').forEach((x) => x.classList.toggle('active', x.dataset.tf === state.tarotFilter));
      paintList();
    });
  });
}

/* =====================================================================
   TAB 3: BARALHO CIGANO (36 Cartas)
   ===================================================================== */
function renderCigano(main) {
  const filters = [
    { id: 'todas', label: 'Todas (36)' },
    { id: 'estudar', label: 'A estudar' },
    { id: 'pos', label: 'Positivas' },
    { id: 'neu', label: 'Neutras' },
    { id: 'neg', label: 'Negativas' },
    { id: 'pessoas', label: 'Corte / Pessoas' },
    { id: 'terra', label: '🌿 Terra' },
    { id: 'agua', label: '💧 Água' },
    { id: 'ar', label: '🌬️ Ar' },
    { id: 'fogo', label: '🔥 Fogo' },
    { id: 'fav', label: '★ Favoritas' },
  ];

  main.innerHTML = `
    <div class="filter-box">
      <input class="input-field" id="cigano-search" type="search" placeholder="Buscar carta, palavra-chave, orixá, naipe, signo…" value="${esc(state.ciganoQuery)}" />
      <div class="chips-scroll">
        ${filters.map((f) => `<button class="chip ${state.ciganoFilter === f.id ? 'active' : ''}" data-cf="${f.id}">${f.label}</button>`).join('')}
      </div>
    </div>
    <div id="cigano-list-wrap"></div>
  `;

  const paintList = () => {
    const q = norm(state.ciganoQuery);
    const items = state.data.lenormand.filter((c) => {
      const f = state.ciganoFilter;
      if (f === 'pos' && getLenormandReadingPolarity(c) !== 'positiva') return false;
      if (f === 'estudar' && isStudied(`cigano:${c.numero}`)) return false;
      if (f === 'neu' && getLenormandReadingPolarity(c) !== 'neutra') return false;
      if (f === 'neg' && getLenormandReadingPolarity(c) !== 'negativa') return false;
      if (f === 'pessoas' && !c.cartaPessoa) return false;
      if (['terra', 'agua', 'ar', 'fogo'].includes(f) && !norm(c.elemento).includes(f)) return false;
      if (f === 'fav' && !isFav(`cigano:${c.numero}`)) return false;
      if (!q) return true;
      const authoredText = getLenormandAuthorText(c.numero);
      const mapPage = state.data.lenormandMapSource.paginas.find((page) => page.carta === c.numero);
      const hay = norm(`${c.numero} ${c.nome} ${c.orixa} ${c.signo} ${c.planeta} ${c.cartaNaipe} ${c.elemento} ${(c.palavrasChave || []).join(' ')} ${(c.palavrasChaveMapa || []).join(' ')} ${c.frase} ${c.mapa.significadoGeral} ${mapPage?.texto || ''} ${Object.values(authoredText || {}).join(' ')} ${Object.values(getCorrespondence(c.numero)).join(' ')}`);
      return hay.includes(q);
    });

    const wrap = document.getElementById('cigano-list-wrap');
    if (!items.length) {
      wrap.innerHTML = `<div class="empty-state">Nenhuma carta encontrada para essa busca.</div>`;
      return;
    }
    wrap.innerHTML = `
      <p class="section-meta mb-1">${items.length} carta(s) exibida(s)</p>
      <div class="deck-grid">
        ${items.map((c) => {
          const fav = isFav(`cigano:${c.numero}`);
          const std = isStudied(`cigano:${c.numero}`);
          return `
            <button class="oracle-card" data-cnum="${c.numero}">
              ${fav ? '<span class="card-fav-dot" title="Favorita">★</span>' : ''}
              <div class="oracle-card-top">
                <span class="card-num-badge">${String(c.numero).padStart(2, '0')}</span>
                <span class="card-suit-icon">${ciganoGlyph(c.numero)}</span>
              </div>
              <div>
                <div class="oracle-card-name">${esc(c.nome)}</div>
                <div class="oracle-card-theme">${esc(c.cartaNaipe || c.elemento)}</div>
              </div>
              <div class="card-badges">
                ${polBadge(getLenormandReadingPolarity(c))}
                ${std ? '<span class="badge badge-gold">✓</span>' : ''}
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `;
    wrap.querySelectorAll('[data-cnum]').forEach((btn) => {
      btn.addEventListener('click', () => openCiganoModal(Number(btn.dataset.cnum)));
    });
  };

  paintList();
  document.getElementById('cigano-search').addEventListener('input', (e) => {
    state.ciganoQuery = e.target.value;
    paintList();
  });
  main.querySelectorAll('[data-cf]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.ciganoFilter = chip.dataset.cf;
      main.querySelectorAll('[data-cf]').forEach((x) => x.classList.toggle('active', x.dataset.cf === state.ciganoFilter));
      paintList();
    });
  });
}

/* =====================================================================
   MODALS: TAROT & CIGANO DETAIL SHEETS
   ===================================================================== */
function updateModalFavBtn() {
  const btn = document.getElementById('btn-modal-fav');
  const key = `${state.modal.type}:${state.modal.id}`;
  const f = isFav(key);
  btn.textContent = f ? '★' : '☆';
  btn.style.color = f ? 'var(--gold-bright)' : '';
}

function openModal(type, id, initialTab = 'geral') {
  state.modal = { type, id, tab: initialTab };
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  updateModalFavBtn();
  if (type === 'tarot') renderTarotModal();
  else renderCiganoModal();
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  document.body.style.overflow = '';
}

function openTarotModal(id, tab = 'geral') { openModal('tarot', id, tab); }
function openCiganoModal(num, tab = 'geral') { openModal('cigano', num, tab); }

function renderTarotModal() {
  const c = getTarotCard(state.modal.id);
  if (!c) return;
  const key = `tarot:${c.id}`;
  const court = state.data.courtStudy.find((cs) => norm(cs.nome) === norm(c.nome));
  const sourcePages = tarotSourcePagesForCard(c.id);

  document.getElementById('modal-header-info').innerHTML = `
    <h2 id="modal-title">${c.arcano === 'maior' ? esc(c.romano) + ' • ' : suitIcon(c.naipe) + ' '}${esc(c.nome)}</h2>
    <div class="modal-header-sub">${esc(c.nomeEn)} • ${esc(c.tema)}</div>
  `;

  const tabs = [
    { id: 'geral', label: 'Geral' },
    { id: 'planos', label: '3 Planos' },
    { id: 'fonte', label: 'Transcrição' },
    ...(c.simbolos?.length ? [{ id: 'simbolos', label: 'Símbolos' }] : []),
    { id: 'light', label: 'Luz & Sombra' },
    ...(state.data.tarotContextos.cartas[c.id] ? [{ id: 'areas', label: 'Por área' }] : []),
    ...(court ? [{ id: 'corte', label: 'Estudo Profundo' }] : []),
    { id: 'notas', label: 'Notas' },
  ];

  const t = state.modal.tab;
  let content = '';
  if (t === 'geral') {
    content = `
      <div class="meta-kv-grid">
        <div class="meta-kv"><div class="meta-kv-k">Arcano</div><div class="meta-kv-v">${c.arcano === 'maior' ? 'Maior' : 'Menor • ' + esc(c.naipeNome)}</div></div>
        <div class="meta-kv"><div class="meta-kv-k">Elemento</div><div class="meta-kv-v">${elementIcon(c.elemento)} ${esc(c.elemento)}</div></div>
        ${c.astrologia ? `<div class="meta-kv"><div class="meta-kv-k">Astrologia</div><div class="meta-kv-v">${esc(c.astrologia)}</div></div>` : ''}
        <div class="meta-kv"><div class="meta-kv-k">Arquétipo</div><div class="meta-kv-v">${esc(c.arquetipo)}</div></div>
      </div>
      <div class="tarot-card-art-panel">
        <img src="${tarotImagePath(c)}" alt="Ilustração de ${esc(c.nome)}" loading="eager" decoding="async">
        <p class="text-muted">Ilustração Rider-Waite</p>
      </div>
      <div class="detail-block">
        <h4>Significado Geral</h4>
        <p>${esc(c.significadoGeral)}</p>
      </div>
      <div class="detail-block">
        <h4>Atributos</h4>
        <div class="card-badges">${(c.atributos || []).map((a) => `<span class="badge badge-pos">${esc(a)}</span>`).join('')}</div>
      </div>
      <div class="detail-block">
        <h4>Desafios</h4>
        <div class="card-badges">${(c.desafios || []).map((a) => `<span class="badge badge-neg">${esc(a)}</span>`).join('')}</div>
      </div>
      <div class="detail-block">
        <h4>Perguntas para estudo</h4>
        <p><strong>Risco:</strong> ${esc(c.risco)}</p>
        <p><strong>Objetivo:</strong> ${esc(c.objetivo)}</p>
        <p><strong>Tarefa:</strong> ${esc(c.tarefa)}</p>
      </div>
      <p class="text-muted">${esc(c.fonteEstudo || '')}</p>
      ${c.lenormandNum ? `
      <button class="btn btn-secondary btn-block" id="btn-jump-lenormand">
        ${ciganoGlyph(c.lenormandNum)} Ver correspondência no Baralho Cigano (Carta ${c.lenormandNum}) →
      </button>` : ''}
      ${externalLink(oraculoTarotUrl(c), 'Combinações no Oráculo dos Deuses')}
    `;
  } else if (t === 'planos') {
    content = `
      <div class="plano-box plano-esp">
        <h4 style="margin:0 0 6px;color:var(--gold-bright);font-family:'Cinzel',serif;font-size:13.5px">✧ Plano Espiritual</h4>
        <p style="margin:0;font-size:13.5px;line-height:1.56">${esc(c.planoEspiritual)}</p>
      </div>
      <div class="plano-box plano-psi">
        <h4 style="margin:0 0 6px;color:var(--rose);font-family:'Cinzel',serif;font-size:13.5px">◎ Plano Psicológico</h4>
        <p style="margin:0;font-size:13.5px;line-height:1.56">${esc(c.planoPsicologico)}</p>
      </div>
      <div class="plano-box plano-con">
        <h4 style="margin:0 0 6px;color:var(--pos);font-family:'Cinzel',serif;font-size:13.5px">❖ Plano Concreto</h4>
        <p style="margin:0;font-size:13.5px;line-height:1.56">${esc(c.planoConcreto)}</p>
      </div>
    `;
  } else if (t === 'simbolos') {
    content = `
      <div class="detail-block">
        <h4>Significado dos Símbolos (Rider-Waite)</h4>
        ${c.simbolos.map((s) => `
          <div style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--border)">
            <strong style="color:var(--gold-bright);font-size:13.2px">${esc(s.simbolo)}</strong>
            <p style="margin:3px 0 0;font-size:13px;color:var(--text-muted)">${esc(s.significado)}</p>
          </div>
        `).join('')}
      </div>
    `;
  } else if (t === 'light') {
    content = `
      <div class="detail-block">
        <h4>Recursos possíveis</h4>
        <p>${esc(c.lightSeer)}</p>
      </div>
      <div class="detail-block">
        <h4>Pontos de atenção</h4>
        <p>${esc(c.shadowSeer)}</p>
      </div>
      <div class="mantra-box">“${esc(c.afirmacao)}”</div>
    `;
  } else if (t === 'areas') {
    const area = state.data.tarotContextos.cartas[c.id] || {};
    content = `
      ${kvBlock('Leitura por área', [['Trabalho', area.trabalho], ['Consciência', area.consciencia], ['Relações', area.relacoes]])}
      <p class="text-muted">${esc(state.data.tarotContextos.fonte)}</p>
    `;
  } else if (t === 'fonte') {
    content = sourcePages.length
      ? `
        <div class="detail-block source-card-transcription">
          <div class="source-card-transcription-header">
            <div>
              <p class="source-transcription-kicker">Transcrição completa</p>
              <h3>${esc(c.nome)}</h3>
              <p class="source-card-transcription-subtitle">${esc(c.nomeEn)} • ${esc(c.tema)}</p>
            </div>
            <span class="badge badge-gold source-card-page-count">${sourcePages.length} ${sourcePages.length === 1 ? 'página' : 'páginas'}</span>
          </div>
          ${sourcePages.map((page) => `
            <section class="source-transcription-page">
              <h4>${esc(c.nome)} • página ${page.pagina}</h4>
              <p class="source-page-topic">${esc(page.titulo)}</p>
              <div class="source-transcription-text">${formatTarotSourceText(page.texto, c, page.titulo)}</div>
            </section>
          `).join('')}
        </div>
      `
      : '<div class="empty-state">A transcrição completa desta carta não foi localizada na fonte.</div>';
  } else if (t === 'corte' && court) {
    content = `
      <div class="detail-block">
        <h4>${esc(court.nome)} — Estudo Completo (Lenormand: ${court.lenormandNum} • ${esc(court.lenormandNome)})</h4>
        <div class="pre-study">${esc(court.texto)}</div>
      </div>
    `;
  } else if (t === 'notas') {
    const noteVal = state.persisted.notes[key] || '';
    content = `
      <div class="detail-block">
        <h4>Progresso</h4>
        <button class="btn ${isStudied(key) ? 'btn-primary' : 'btn-secondary'} btn-block" id="btn-toggle-studied">
          ${isStudied(key) ? '✓ Carta estudada (toque para desmarcar)' : 'Marcar como estudada'}
        </button>
      </div>
      <div class="detail-block">
        <h4>Minhas anotações pessoais</h4>
        <textarea class="textarea-field" id="card-note-input" placeholder="Escreva suas intuições, experiências e associações com esta carta…">${esc(noteVal)}</textarea>
        <button class="btn btn-primary btn-sm mt-1" id="btn-save-note">Salvar anotação</button>
      </div>
    `;
  }

  const body = document.getElementById('modal-body');
  body.innerHTML = `
    <div class="detail-tabs">
      ${tabs.map((tb) => `<button class="chip ${tb.id === t ? 'active' : ''}" data-mtab="${tb.id}">${tb.label}</button>`).join('')}
    </div>
    ${content}
  `;

  body.querySelectorAll('[data-mtab]').forEach((b) => {
    b.addEventListener('click', () => { state.modal.tab = b.dataset.mtab; renderTarotModal(); });
  });
  const jump = document.getElementById('btn-jump-lenormand');
  if (jump) jump.addEventListener('click', () => openCiganoModal(c.lenormandNum));
  wireNoteActions(key);
}

function renderCiganoModal() {
  const c = getCiganoCard(state.modal.id);
  if (!c) return;
  const key = `cigano:${c.numero}`;

  document.getElementById('modal-header-info').innerHTML = `
    <h2 id="modal-title">${String(c.numero).padStart(2, '0')} • ${ciganoGlyph(c.numero)} ${esc(c.nome)}</h2>
    <div class="modal-header-sub">${esc(c.cartaNaipe)} • ${esc(c.elemento)} • ${esc(c.orixa)}</div>
  `;

  const tabs = [
    { id: 'geral', label: 'Geral' },
    { id: 'reflexao', label: 'Reflexão' },
    { id: 'autoral', label: 'Resumo completo' },
    { id: 'mapaFonte', label: 'Mapa (PDF)' },
    { id: 'contextos', label: 'Contextos' },
    { id: 'pessoas', label: 'Pessoas' },
    { id: 'correspondencias', label: 'Correspondências' },
    { id: 'combos', label: 'Combinações' },
    { id: 'notas', label: 'Notas' },
  ];

  const t = state.modal.tab;
  let content = '';
  const polarityCaption = c.polaridadePessoal
    ? `Referências: 36 Tons — ${c.polaridade36Tons}; Linha das Águas — ${c.polaridadeLinhaAguas}.`
    : `(36T: ${c.polaridade36Tons})`;
  if (t === 'geral') {
    content = `
      ${c.frase ? `<div class="mantra-box">“${esc(c.frase)}”</div>` : ''}
      <div class="meta-kv-grid">
        <div class="meta-kv"><div class="meta-kv-k">Elemento</div><div class="meta-kv-v">${elementIcon(c.elemento)} ${esc(c.elemento)}</div></div>
        <div class="meta-kv"><div class="meta-kv-k">Carta / Naipe</div><div class="meta-kv-v">${esc(c.cartaNaipe)}</div></div>
        <div class="meta-kv"><div class="meta-kv-k">Planeta</div><div class="meta-kv-v">${esc(c.planeta)}</div></div>
        <div class="meta-kv"><div class="meta-kv-k">Signo</div><div class="meta-kv-v">${esc(c.signo)}</div></div>
        <div class="meta-kv"><div class="meta-kv-k">Orixá (Sincretismo)</div><div class="meta-kv-v">${esc(c.orixa)}</div></div>
        <div class="meta-kv"><div class="meta-kv-k">${c.polaridadePessoal ? 'Sua polaridade' : 'Polaridade'}</div><div class="meta-kv-v">${polBadge(getLenormandReadingPolarity(c))} <span style="font-size:11px;color:var(--text-dim)">${esc(polarityCaption)}</span></div></div>
      </div>
      <div class="detail-block">
        <h4>Palavras-chave</h4>
        <div class="card-badges">
          ${[...new Set([...(c.palavrasChave || []), ...(c.palavrasChaveMapa || [])])].map((k) => `<span class="badge badge-gold">${esc(k)}</span>`).join('')}
        </div>
      </div>
      <div class="detail-block">
        <h4>Interpretação Resumida Clássica</h4>
        <p>${esc(c.resumoClassico)}</p>
        ${c.naipeResumo ? `<p class="text-muted"><strong>Naipe/Elemento:</strong> ${esc(c.naipeResumo)}</p>` : ''}
      </div>
      <p class="text-muted">${esc(c.fonteEstudo || '')}</p>
      ${externalLink(`${ORACULO_URL}/baralho-cigano/combinacoes/${ORACULO_CIGANO[c.numero - 1]}`, 'Combinações no Oráculo dos Deuses')}
    `;
  } else if (t === 'reflexao') {
    content = `
      <div class="detail-block">
        <h4>Síntese para reflexão</h4>
        <p>${esc(c.intro36Tons)}</p>
      </div>
      <div class="detail-block">
        <h4>Tema da carta</h4>
        <p>${esc(c.significado36Tons)}</p>
      </div>
      <div class="plano-box plano-con">
        <h4 style="margin:0 0 6px;color:var(--pos);font-family:'Cinzel',serif;font-size:13px">＋ Em Leitura Positiva</h4>
        <p style="margin:0;font-size:13.3px;line-height:1.55">${esc(c.positivo36Tons)}</p>
      </div>
      <div class="plano-box plano-psi">
        <h4 style="margin:0 0 6px;color:var(--neg);font-family:'Cinzel',serif;font-size:13px">− Em Leitura Negativa</h4>
        <p style="margin:0;font-size:13.3px;line-height:1.55">${esc(c.negativo36Tons)}</p>
      </div>
      <div class="plano-box plano-esp">
        <h4 style="margin:0 0 6px;color:var(--gold-bright);font-family:'Cinzel',serif;font-size:13px">✧ Conselho</h4>
        <p style="margin:0;font-size:13.3px;line-height:1.55">${esc(c.conselho36Tons)}</p>
      </div>
    `;
  } else if (t === 'autoral') {
    const authored = getLenormandAuthorText(c.numero);
    const source = state.data.lenormandAuthor;
    content = authored ? `
      <div class="detail-block">
        <h4>Fonte: ${esc(source.fonte)}</h4>
        <p class="text-muted">${esc(source.aviso)}</p>
      </div>
      ${[
        ['Significado Geral', authored.significadoGeral],
        ['Aspectos positivos', authored.aspectosPositivos],
        ['Aspectos de atenção', authored.aspectosAtencao],
        ['No Amor', authored.amor],
        ['Trabalho e Finanças', authored.trabalhoFinancas],
        ['Saúde', authored.saude],
        ['Conselho', authored.conselho],
      ].filter(([, text]) => text).map(([title, text]) => `
        <div class="detail-block">
          <h4>${esc(title)}</h4>
          <p>${esc(text)}</p>
        </div>
      `).join('')}
    ` : '<div class="empty-state">Não há resumo disponível para esta carta.</div>';
  } else if (t === 'mapaFonte') {
    const page = state.data.lenormandMapSource.paginas.find((entry) => entry.carta === c.numero);
    content = page ? `
      <div class="lenormand-source-art-wrap">
        <img class="lenormand-source-art" src="${page.imagem}" alt="Ilustração da carta ${esc(c.nome)} retirada do mapa" loading="lazy" decoding="async">
      </div>
      <div class="detail-block">
        <h4>Transcrição da página ${page.pagina} do mapa</h4>
        <p class="pre-study">${esc(page.texto)}</p>
      </div>
      <p class="text-muted">${esc(state.data.lenormandMapSource.aviso)}</p>
    ` : '<div class="empty-state">A página desta carta não está disponível.</div>';
  } else if (t === 'contextos') {
    const contexts = c.contextos || {};
    content = `
      <div class="detail-block">
        <h4>Afetos e relações</h4>
        <p>${esc(contexts.afetivo || 'Observe os temas da carta nas trocas e nos limites entre as pessoas.')}</p>
      </div>
      <div class="detail-block">
        <h4>Trabalho e projetos</h4>
        <p>${esc(contexts.trabalho || 'Investigue se a carta descreve um recurso, uma etapa ou uma questão a esclarecer.')}</p>
      </div>
      <div class="detail-block">
        <h4>Bem-estar</h4>
        <p>${esc(contexts.bemEstar || 'Use a carta como reflexão pessoal, sem tratá-la como diagnóstico.')}</p>
      </div>
      <div class="detail-block">
        <h4>Prática de leitura</h4>
        <p>${esc(contexts.conselho || 'Anote a evidência que sustenta sua interpretação e uma ação possível.')}</p>
      </div>
    `;
  } else if (t === 'pessoas') {
    content = `
      <div class="detail-block">
        <h4>${c.cartaPessoa ? 'Possível carta-pessoa' : 'Leitura de pessoas'}</h4>
        <p>${esc(c.descricaoPessoas || 'Uma carta pode descrever uma pessoa, uma atitude ou uma circunstância. Evite fixar identidade sem apoio da pergunta e das cartas próximas.')}</p>
      </div>
      ${kvBlock('Retrato', [['Aparência', getCorrespondence(c.numero).aparencia], ['Jeito (luz; sombra)', getCorrespondence(c.numero).jeito], ['Como mãe (leitura com o Urso)', c.numero === 15 ? '' : getCorrespondence(c.numero).mae]])}
      <div class="detail-block">
        <h4>Associação de baralho</h4>
        <p>${esc(c.cartaNaipe)} • ${esc(c.elemento)}</p>
      </div>
    `;
  } else if (t === 'correspondencias') {
    const m = c.mapa || {};
    const k = getCorrespondence(c.numero);
    content = `
      ${kvBlock('Tempo', [['Ritmo', k.ritmo], ['Quando', k.quando], ['Dia da semana', k.dia], ['Marca no calendário', k.calendario]])}
      ${kvBlock('Vida prática', [['Profissões e áreas', k.profissoes], ['Dinheiro', k.dinheiro], ['Corpo e bem-estar', k.corpo], ['Lugares e objetos', k.lugares]])}
      <p class="text-muted">${esc(state.data.correspondencias.aviso)}</p>
      <div class="detail-block">
        <h4>Resumo</h4>
        <p>${esc(m.significadoGeral)}</p>
      </div>
      <div class="detail-block">
        <h4>Pontos Positivos × Negativos</h4>
        <p><strong style="color:var(--pos)">Positivos:</strong> ${esc(m.positivos)}</p>
        <p><strong style="color:var(--neg)">Negativos:</strong> ${esc(m.negativos)}</p>
      </div>
      ${c.polarityDiffers ? `
        <div class="detail-block">
          <h4>Variação entre referências</h4>
          <p>As fontes divergem na polaridade: 36 Tons classifica como ${esc(c.polaridade36Tons)} e Linha das Águas como ${esc(c.polaridadeLinhaAguas)}. Considere a pergunta, a posição e as cartas vizinhas em vez de tratar uma classificação como universal.</p>
        </div>
      ` : ''}
      <div class="detail-block">
        <h4>Naipe Associado</h4>
        <p>${esc(c.naipeResumo)}</p>
      </div>
      ${m.exemploCombinacao?.texto ? `
        <div class="detail-block">
          <h4>Exemplo de combinação</h4>
          <p><strong>${esc(m.exemploCombinacao.titulo)}:</strong> ${esc(m.exemploCombinacao.texto)}</p>
        </div>
      ` : ''}
      <p class="text-muted">${esc(c.fonteEstudo || '')}</p>
    `;
  } else if (t === 'combos') {
    const list = [];
    for (let other = 1; other <= 36; other++) {
      if (other === c.numero) continue;
      const otherCard = getCiganoCard(other);
      if (otherCard) list.push({ other, val: combineLenormandCards(c, otherCard) });
    }
    content = `
      <p class="section-meta mb-1">${list.length} pares de estudo. As sínteses relacionam temas das referências sem substituir a leitura do contexto.</p>
      <h4 class="section-title mt-2 mb-1" style="font-size:13px">Matriz de Pares (${esc(c.nome)} + …)</h4>
      ${list.map(({ other, val }) => {
        const oc = getCiganoCard(other);
        return `
          <div class="combo-item" style="cursor:pointer" data-jump-c="${other}">
            <div class="combo-item-title">${c.numero} ${esc(c.nome)} + ${other} ${esc(oc?.nome || '')}</div>
            <div class="combo-item-text">${esc(val)}</div>
            ${themedPairs(c.numero, other).map((e) => `<div class="combo-item-text"><strong>${esc(e.tema)}:</strong> ${esc(e.texto)}</div>`).join('')}
          </div>
        `;
      }).join('')}
    `;
  } else if (t === 'notas') {
    const noteVal = state.persisted.notes[key] || '';
    content = `
      <div class="detail-block">
        <h4>Progresso</h4>
        <button class="btn ${isStudied(key) ? 'btn-primary' : 'btn-secondary'} btn-block" id="btn-toggle-studied">
          ${isStudied(key) ? '✓ Carta estudada (toque para desmarcar)' : 'Marcar como estudada'}
        </button>
      </div>
      <div class="detail-block">
        <h4>Minhas anotações pessoais</h4>
        <textarea class="textarea-field" id="card-note-input" placeholder="Anote combinações que costumam sair nos seus jogos, insights…">${esc(noteVal)}</textarea>
        <button class="btn btn-primary btn-sm mt-1" id="btn-save-note">Salvar anotação</button>
      </div>
    `;
  }

  const body = document.getElementById('modal-body');
  body.innerHTML = `
    <div class="detail-tabs">
      ${tabs.map((tb) => `<button class="chip ${tb.id === t ? 'active' : ''}" data-mtab="${tb.id}">${tb.label}</button>`).join('')}
    </div>
    ${content}
  `;

  body.querySelectorAll('[data-mtab]').forEach((b) => {
    b.addEventListener('click', () => { state.modal.tab = b.dataset.mtab; renderCiganoModal(); });
  });
  body.querySelectorAll('[data-jump-c]').forEach((el) => {
    el.addEventListener('click', () => openCiganoModal(Number(el.dataset.jumpC)));
  });
  wireNoteActions(key);
}

function wireNoteActions(key) {
  const stBtn = document.getElementById('btn-toggle-studied');
  if (stBtn) {
    stBtn.addEventListener('click', () => {
      toggleStudied(key);
      if (state.modal.type === 'tarot') renderTarotModal();
      else renderCiganoModal();
      renderCurrentTab();
    });
  }
  const saveBtn = document.getElementById('btn-save-note');
  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      const val = document.getElementById('card-note-input').value.trim();
      if (val) state.persisted.notes[key] = val;
      else delete state.persisted.notes[key];
      savePersisted();
      showToast('Anotação salva!');
    });
  }
}

/* =====================================================================
   TAB 4: PRÁTICA (Combinações, Tiragens, Mesa Real, Flashcards, Referencial)
   ===================================================================== */
function renderPractice(main) {
  const tools = [
    { id: 'combos', icon: '🔗', title: 'Combinações', sub: 'Baralho Cigano' },
    { id: 'tiragens', icon: '🃏', title: 'Tiragens', sub: `${getAllSpreads().length} métodos` },
    { id: 'mesa', icon: '▦', title: 'Mesa Real', sub: 'Grand Tableau' },
    { id: 'flash', icon: '🧠', title: 'Flashcards', sub: 'Quiz de estudo' },
    { id: 'referencial', icon: '🧭', title: 'Referencial', sub: '13 Casas (Tarot)' },
  ];

  main.innerHTML = `
    <div class="chips-scroll mb-2">
      ${tools.map((t) => `<button class="chip ${state.practiceTool === t.id ? 'active' : ''}" data-pt="${t.id}">${t.icon} ${t.title}</button>`).join('')}
    </div>
    <div id="practice-body"></div>
  `;

  main.querySelectorAll('[data-pt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.practiceTool = btn.dataset.pt;
      renderPractice(main);
    });
  });

  const body = document.getElementById('practice-body');
  if (state.practiceTool === 'combos') renderCombosTool(body);
  else if (state.practiceTool === 'tiragens') renderSpreadsTool(body);
  else if (state.practiceTool === 'mesa') renderMesaRealTool(body);
  else if (state.practiceTool === 'flash') renderFlashcardsTool(body);
  else if (state.practiceTool === 'referencial') renderReferencialTool(body);
}

/* --- 4.1 Combinações Cigano --- */
function renderCombosTool(el) {
  const opts = (sel) => state.data.lenormand.map((c) => `<option value="${c.numero}" ${c.numero === sel ? 'selected' : ''}>${c.numero} – ${esc(c.nome)}</option>`).join('');
  const pairCount = state.data.lenormand.length * (state.data.lenormand.length - 1) / 2;

  el.innerHTML = `
    <div class="surface">
      <h3 class="section-title mb-1">Combinações Lenormand (${pairCount} pares)</h3>
      <p class="text-muted mb-1">Consulte sínteses temáticas nas duas ordens, compare os focos e formule uma leitura ligada à pergunta.</p>
      <div class="combo-selectors">
        <select class="select-field" id="sel-combo-a">${opts(state.comboA)}</select>
        <span class="combo-plus">+</span>
        <select class="select-field" id="sel-combo-b">${opts(state.comboB)}</select>
      </div>
      <div class="row-gap mt-1">
        <button class="btn btn-secondary btn-sm" id="btn-swap-combo">⇄ Inverter ordem</button>
        <button class="btn btn-secondary btn-sm" id="btn-rand-combo">🎲 Aleatória</button>
      </div>
      <div id="combo-output"></div>
    </div>

    <div class="surface mt-2">
      <h3 class="section-title mb-1">Prática de síntese em trio</h3>
      <p class="text-muted mb-1">Leia a primeira carta como tema inicial, a segunda como desenvolvimento e a terceira como nuance. A interpretação final é sua: registre como as palavras se conectam à pergunta.</p>
      <div class="trio-selectors">
        <select class="select-field" id="sel-trio-a">${opts(state.comboA)}</select>
        <select class="select-field" id="sel-trio-b">${opts(state.comboB)}</select>
        <select class="select-field" id="sel-trio-c">${opts(state.comboC)}</select>
      </div>
      <div class="row-gap mt-1">
        <button class="btn btn-secondary btn-sm" id="btn-rand-trio">🎲 Sortear trio</button>
      </div>
      <div id="trio-output"></div>
    </div>

    <div class="surface mt-2">
      <h3 class="section-title mb-1">Biblioteca de combinações das fontes</h3>
      <p class="text-muted mb-1">Índice de pares e sequências identificados nos PDFs de Lenormand e Tarot. As explicações são sínteses de estudo, não transcrições integrais. Leituras são simbólicas: não diagnosticam condições de saúde nem confirmam acidentes, morte ou outros eventos.</p>
      <div class="row-gap mt-1">
        <select class="select-field" id="combo-catalog-deck" aria-label="Filtrar combinações por baralho">
          <option value="todas" ${state.comboCatalogDeck === 'todas' ? 'selected' : ''}>Todos os baralhos</option>
          <option value="lenormand" ${state.comboCatalogDeck === 'lenormand' ? 'selected' : ''}>Lenormand</option>
          <option value="tarot" ${state.comboCatalogDeck === 'tarot' ? 'selected' : ''}>Tarot</option>
        </select>
        <input class="input-field" id="combo-catalog-search" type="search" value="${esc(state.comboSearch)}" placeholder="Buscar tema, carta ou fonte (ex.: viagem, dinheiro)">
      </div>
      <div id="combo-catalog-results" class="mt-1"></div>
    </div>
  `;

  const paintPair = () => {
    const a = state.comboA, b = state.comboB;
    const ca = getCiganoCard(a), cb = getCiganoCard(b);
    const out = document.getElementById('combo-output');
    if (a === b) {
      out.innerHTML = `<div class="combo-result"><p class="text-muted">Escolha duas cartas diferentes para consultar o par.</p></div>`;
      return;
    }
    const ab = combineLenormandCards(ca, cb);
    const ba = combineLenormandCards(cb, ca);
    out.innerHTML = `
      <div class="combo-result">
        <div class="row-gap mb-1" style="align-items:center">
          <span class="badge badge-gold">${ciganoGlyph(a)} ${esc(ca.nome)}</span>
          ${polBadge(getLenormandReadingPolarity(ca))}
          <span>+</span>
          <span class="badge badge-gold">${ciganoGlyph(b)} ${esc(cb.nome)}</span>
          ${polBadge(getLenormandReadingPolarity(cb))}
        </div>
        <div style="margin-top:8px">
          <strong style="color:var(--gold-bright);font-size:13px">${a} ${esc(ca.nome)} + ${b} ${esc(cb.nome)}:</strong>
          <p style="margin:3px 0 10px;font-size:14px;line-height:1.5">${esc(ab || 'Consulte a leitura inversa abaixo ou combine as palavras-chave.')}</p>
          <strong style="color:var(--rose);font-size:13px">Ordem inversa (${b} ${esc(cb.nome)} + ${a} ${esc(ca.nome)}):</strong>
          <p style="margin:3px 0 0;font-size:13.5px;color:var(--text-muted)">${esc(ba || '—')}</p>
        </div>
      </div>
    `;
  };

  const paintTrio = () => {
    const cards = [state.comboA, state.comboB, state.comboC].map(getCiganoCard);
    const out = document.getElementById('trio-output');
    if (new Set(cards.map((card) => card.numero)).size !== cards.length) {
      out.innerHTML = `<div class="empty-state">Escolha três cartas diferentes para montar o trio.</div>`;
      return;
    }
    out.innerHTML = `
      <div class="combo-result">
        ${cards.map((card, index) => `<p><strong>${index + 1}. ${esc(card.nome)}:</strong> ${esc((card.palavrasChave || []).slice(0, 3).join(' • '))}</p>`).join('')}
        <p class="text-muted">Síntese: conecte ${esc(cards.map((card) => card.nome).join(' → '))} à pergunta e anote uma ação prática possível.</p>
      </div>
    `;
  };

  paintPair();
  paintTrio();

  const paintCatalog = () => {
    const query = norm(state.comboSearch).trim();
    const matches = getSourceComboCatalog().filter((entry) => {
      if (state.comboCatalogDeck !== 'todas' && entry.deck !== state.comboCatalogDeck) return false;
      return !query || norm(comboSearchText(entry)).includes(query);
    });
    const shown = matches.slice(0, 30);
    const result = document.getElementById('combo-catalog-results');
    result.innerHTML = `
      <p class="text-muted">${matches.length} registro(s) encontrado(s)${matches.length > shown.length ? ` • mostrando ${shown.length}; refine a busca` : ''}.</p>
      ${shown.length ? shown.map((entry) => `
        <article class="combo-result mt-1">
          <div class="row-gap mb-1">
            <span class="badge badge-gold">${entry.deck === 'lenormand' ? 'Lenormand' : 'Tarot'}</span>
            <span class="text-muted">${esc(entry.fonte)}${entry.pagina ? ` • p. ${entry.pagina}` : ''}</span>
          </div>
          <strong style="color:var(--gold-bright);font-size:13px">${esc(entry.titulo)}</strong>
          <p style="margin:5px 0 0;font-size:13.5px;line-height:1.5">${esc(sourceComboSummary(entry))}</p>
        </article>
      `).join('') : '<div class="empty-state">Nenhuma combinação encontrada. Tente outro nome de carta ou fonte.</div>'}
    `;
  };

  paintCatalog();
  document.getElementById('combo-catalog-search').addEventListener('input', (event) => {
    state.comboSearch = event.target.value;
    paintCatalog();
  });
  document.getElementById('combo-catalog-deck').addEventListener('change', (event) => {
    state.comboCatalogDeck = event.target.value;
    paintCatalog();
  });

  document.getElementById('sel-combo-a').addEventListener('change', (e) => { state.comboA = Number(e.target.value); paintPair(); paintTrio(); });
  document.getElementById('sel-combo-b').addEventListener('change', (e) => { state.comboB = Number(e.target.value); paintPair(); paintTrio(); });
  document.getElementById('sel-trio-a').addEventListener('change', (e) => { state.comboA = Number(e.target.value); paintPair(); paintTrio(); });
  document.getElementById('sel-trio-b').addEventListener('change', (e) => { state.comboB = Number(e.target.value); paintPair(); paintTrio(); });
  document.getElementById('sel-trio-c').addEventListener('change', (e) => { state.comboC = Number(e.target.value); paintTrio(); });
  document.getElementById('btn-swap-combo').addEventListener('click', () => {
    [state.comboA, state.comboB] = [state.comboB, state.comboA];
    renderCombosTool(el);
  });
  document.getElementById('btn-rand-combo').addEventListener('click', () => {
    state.comboA = 1 + Math.floor(Math.random() * 36);
    do { state.comboB = 1 + Math.floor(Math.random() * 36); } while (state.comboB === state.comboA);
    paintTrio();
    renderCombosTool(el);
  });
  document.getElementById('btn-rand-trio').addEventListener('click', () => {
    [state.comboA, state.comboB, state.comboC] = shuffle(state.data.lenormand).slice(0, 3).map((card) => card.numero);
    renderCombosTool(el);
  });
}

/* --- 4.2 Tiragens Interativas --- */
function renderSpreadsTool(el) {
  if (state.activeSpread) {
    renderActiveSpread(el, state.activeSpread);
    return;
  }

  const list = state.spreadDeck === 'cigano' ? state.data.spreads.spreadsCigano : state.data.spreads.spreadsTarot;
  const cats = ['todas', ...new Set(list.map((s) => s.categoria))];

  const filtered = list.filter((s) => state.spreadCat === 'todas' || s.categoria === state.spreadCat);

  el.innerHTML = `
    <div class="row-gap mb-1">
      <button class="btn ${state.spreadDeck === 'cigano' ? 'btn-primary' : 'btn-secondary'} btn-sm" id="sd-cigano">Baralho Cigano (${state.data.spreads.spreadsCigano.length})</button>
      <button class="btn ${state.spreadDeck === 'tarot' ? 'btn-primary' : 'btn-secondary'} btn-sm" id="sd-tarot">Tarot (${state.data.spreads.spreadsTarot.length})</button>
    </div>
    <div class="chips-scroll mb-2">
      ${cats.map((ct) => `<button class="chip ${state.spreadCat === ct ? 'active' : ''}" data-sc="${esc(ct)}">${ct === 'todas' ? 'Todas' : esc(ct)}</button>`).join('')}
    </div>
    ${filtered.map((sp) => `
      <button class="spread-list-item" data-open-sp="${esc(sp.id)}">
        <div>
          <strong style="font-family:'Cinzel',serif;font-size:14px;color:var(--gold-bright)">${esc(sp.nome)}</strong>
          <div class="text-muted" style="font-size:12px;margin-top:2px">${sp.numCartas} carta(s) • ${esc(sp.categoria)} • ${esc(sp.fonte)}</div>
        </div>
        <span style="color:var(--gold);font-size:18px">›</span>
      </button>
    `).join('')}
  `;

  document.getElementById('sd-cigano').addEventListener('click', () => { state.spreadDeck = 'cigano'; state.spreadCat = 'todas'; renderSpreadsTool(el); });
  document.getElementById('sd-tarot').addEventListener('click', () => { state.spreadDeck = 'tarot'; state.spreadCat = 'todas'; renderSpreadsTool(el); });
  el.querySelectorAll('[data-sc]').forEach((b) => {
    b.addEventListener('click', () => { state.spreadCat = b.dataset.sc; renderSpreadsTool(el); });
  });
  el.querySelectorAll('[data-open-sp]').forEach((b) => {
    b.addEventListener('click', () => {
      const sp = getAllSpreads().find((x) => x.id === b.dataset.openSp);
      if (sp) {
        state.activeSpread = sp;
        state.drawnCards = [];
        renderSpreadsTool(el);
      }
    });
  });
}

function drawForSpread(sp) {
  if (sp.deck === 'cigano') {
    const pool = shuffle(state.data.lenormand);
    state.drawnCards = sp.posicoes.map((pos, i) => ({
      pos,
      card: pool[i % pool.length],
      reversed: false,
      revealed: false,
    }));
  } else {
    let pool = state.data.tarotAll;
    if (sp.id === 'tarot-relacionamento-momento' || sp.id === 'tarot-parceiros') pool = state.data.tarotMajor;
    if (sp.id === 'tarot-quimica-sexual') pool = state.data.tarotAll.filter((c) => c.arcano === 'maior' || c.numero === 1 || c.numero >= 11);
    const shuffled = shuffle(pool);
    state.drawnCards = sp.posicoes.map((pos, i) => ({
      pos,
      card: shuffled[i % shuffled.length],
      reversed: state.allowReversed && Math.random() < 0.35,
      revealed: false,
    }));
  }
}

function calcSimNaoResumo(sp, drawn) {
  if (!drawn.length || !drawn.every((d) => d.revealed)) return '';
  if (sp.id === 'cigano-sim-nao') {
    const pol = getLenormandReadingPolarity(drawn[0].card);
    const lbl = pol === 'positiva' ? 'Tendência ao SIM ✓' : pol === 'negativa' ? 'Tendência ao NÃO ✕' : 'DEPENDE (carta neutra) — tire uma carta de apoio';
    const cls = pol === 'positiva' ? 'badge-pos' : pol === 'negativa' ? 'badge-neg' : 'badge-neu';
    return `<div class="combo-result" style="text-align:center"><span class="badge ${cls}" style="font-size:13px;padding:6px 14px">${lbl}</span></div>`;
  }
  if (sp.id === 'cigano-jogo-3-cartas') {
    const counts = { positiva: 0, neutra: 0, negativa: 0 };
    drawn.forEach((d) => { counts[getLenormandReadingPolarity(d.card)]++; });
    let verdict = 'TALVEZ — tire mais 2 cartas para desempatar', cls = 'badge-neu';
    if (counts.positiva >= 2) { verdict = 'SIM (maioria positiva)'; cls = 'badge-pos'; }
    else if (counts.negativa >= 2) { verdict = 'NÃO (maioria negativa)'; cls = 'badge-neg'; }
    return `<div class="combo-result" style="text-align:center">
      <div class="mb-1"><span class="badge ${cls}" style="font-size:13px;padding:6px 14px">${verdict}</span></div>
      <div class="section-meta">${counts.positiva} Positiva(s) • ${counts.neutra} Neutra(s) • ${counts.negativa} Negativa(s)</div>
    </div>`;
  }
  return '';
}

function renderActiveSpread(el, sp) {
  const verdict = calcSimNaoResumo(sp, state.drawnCards);

  el.innerHTML = `
    <button class="btn btn-secondary btn-sm mb-1" id="btn-back-spreads">← Voltar às tiragens</button>
    <div class="surface">
      <h3 class="section-title">${esc(sp.nome)}</h3>
      <p class="section-meta mb-1">${sp.numCartas} carta(s) • Fonte: ${esc(sp.fonte)}</p>
      <p class="text-muted">${esc(sp.descricao)}</p>
      ${sp.regras ? `<ul class="detail-list mt-1">${sp.regras.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
      ${sp.variacoes ? `<ul class="detail-list mt-1">${sp.variacoes.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
      ${sp.exemplo ? `<div class="plano-box plano-esp mt-1"><p style="margin:0;font-size:12.5px"><strong>Exemplo:</strong> ${esc(sp.exemplo)}</p></div>` : ''}

      <div class="mt-2">
        <input class="input-field mb-1" id="spread-question" placeholder="Mentalize e escreva sua pergunta (opcional)…" />
        ${sp.deck === 'tarot' ? `
          <label style="display:flex;align-items:center;gap:8px;font-size:12.8px;color:var(--text-muted);margin-bottom:10px;cursor:pointer">
            <input type="checkbox" id="chk-rev" ${state.allowReversed ? 'checked' : ''} /> Incluir cartas invertidas (Sombra)
          </label>
        ` : ''}
        <div class="row-gap">
          <button class="btn btn-primary" id="btn-draw-spread">✦ Embaralhar &amp; Tirar</button>
          ${state.drawnCards.length ? `<button class="btn btn-secondary" id="btn-reveal-all">Revelar todas</button>` : ''}
          ${state.drawnCards.length ? `<button class="btn btn-secondary" id="btn-save-spread">💾 Salvar no Diário</button>` : ''}
        </div>
      </div>

      ${verdict}

      ${state.drawnCards.length ? `
        <div class="drawn-cards-grid">
          ${state.drawnCards.map((d, idx) => `
            <div class="drawn-slot ${d.revealed ? '' : 'facedown'} ${d.reversed ? 'reversed' : ''}" data-slot="${idx}">
              <div class="drawn-slot-pos">${d.pos.numero}. ${esc(d.pos.titulo)}</div>
              ${d.revealed ? `
                <div>
                  <div class="drawn-slot-name">${sp.deck === 'cigano' ? ciganoGlyph(d.card.numero) + ' ' : ''}${esc(d.card.nome)}${d.reversed ? ' (Inv.)' : ''}</div>
                  <div class="drawn-slot-desc">${esc(sp.deck === 'cigano' ? (d.card.frase || d.card.palavrasChave.slice(0,3).join(' • ')) : (d.reversed ? d.card.shadowSeer : d.card.lightSeer))}</div>
                </div>
                <div class="tap-hint" data-detail="${idx}">Ver estudo →</div>
              ` : `
                <div style="font-size:24px;color:var(--gold-bright)">✦</div>
                <div class="tap-hint">Toque para virar</div>
              `}
            </div>
          `).join('')}
        </div>
      ` : `
        <div class="section-head"><h4 class="section-title" style="font-size:13px">Posições</h4></div>
        <ol class="detail-list">
          ${sp.posicoes.map((p) => `<li><strong>${esc(p.titulo)}:</strong> ${esc(p.descricao)}</li>`).join('')}
        </ol>
      `}
    </div>
  `;

  document.getElementById('btn-back-spreads').addEventListener('click', () => { state.activeSpread = null; renderSpreadsTool(el); });
  const chk = document.getElementById('chk-rev');
  if (chk) chk.addEventListener('change', (e) => { state.allowReversed = e.target.checked; });
  document.getElementById('btn-draw-spread').addEventListener('click', () => {
    drawForSpread(sp);
    renderActiveSpread(el, sp);
  });
  const rev = document.getElementById('btn-reveal-all');
  if (rev) rev.addEventListener('click', () => {
    state.drawnCards.forEach((d) => { d.revealed = true; });
    renderActiveSpread(el, sp);
  });
  const sav = document.getElementById('btn-save-spread');
  if (sav) sav.addEventListener('click', () => {
    const q = document.getElementById('spread-question').value.trim();
    const cardsSummary = state.drawnCards.map((d) => `${d.pos.numero}. ${d.pos.titulo}: ${d.card.nome}${d.reversed ? ' (Invertida)' : ''}`).join('\n');
    state.persisted.diary.unshift({
      id: Date.now().toString(36),
      date: new Date().toLocaleDateString('pt-BR'),
      deck: sp.deck,
      title: sp.nome,
      question: q || 'Consulta livre',
      cards: cardsSummary,
      text: '',
    });
    savePersisted();
    showToast('Leitura salva no Diário!');
  });
  el.querySelectorAll('[data-slot]').forEach((slot) => {
    slot.addEventListener('click', (e) => {
      const idx = Number(slot.dataset.slot);
      if (e.target.closest('[data-detail]')) {
        const d = state.drawnCards[idx];
        if (sp.deck === 'cigano') openCiganoModal(d.card.numero);
        else openTarotModal(d.card.id);
        return;
      }
      state.drawnCards[idx].revealed = true;
      renderActiveSpread(el, sp);
    });
  });
}

/* --- 4.3 Mesa Real Interativa --- */
function renderMesaRealTool(el) {
  const g = state.data.spreads.mesaRealGuia;
  const cols = state.mesaLayout === '9x4' ? 9 : 8;
  const corners = state.mesaLayout === '9x4' ? [0, 8, 27, 35] : [0, 7, 24, 31];

  const mainCards = state.mesaCards.slice(0, 32);
  const bottom4 = state.mesaCards.slice(32, 36);

  const cellHtml = (num, idx, extraClass = '') => {
    const c = getCiganoCard(num);
    const isCorner = corners.includes(idx);
    const isSig = num === state.mesaSig;
    return `
      <button class="mesa-cell ${isCorner ? 'corner' : ''} ${isSig ? 'sig' : ''} ${extraClass}" data-mnum="${num}" data-midx="${idx}" title="Casa ${idx + 1}: ${esc(c.nome)}">
        <span class="mc-num">${num}</span>
        <span class="mc-name">${ciganoGlyph(num)}</span>
      </button>
    `;
  };

  el.innerHTML = `
    <div class="surface mb-2">
      <h3 class="section-title">${esc(g.titulo)}</h3>
      <p class="text-muted">${esc(g.duracao)}</p>
      <div class="row-gap mt-1 mb-1">
        <button class="btn ${state.mesaLayout === '4x8' ? 'btn-primary' : 'btn-secondary'} btn-sm" id="ml-4x8">4×8 + 4 (Linha das Águas)</button>
        <button class="btn ${state.mesaLayout === '9x4' ? 'btn-primary' : 'btn-secondary'} btn-sm" id="ml-9x4">9×4 (36 cartas)</button>
      </div>
      <div class="row-gap mb-1">
        <button class="btn btn-secondary btn-sm" id="btn-mesa-shuffle">↻ Embaralhar 36 cartas</button>
        <button class="btn btn-secondary btn-sm" id="btn-mesa-sig">Consulente: ${state.mesaSig === 29 ? '29 Mulher' : '28 Homem'}</button>
      </div>

      ${state.mesaLayout === '9x4'
        ? `<div class="mesa-grid cols-9">${state.mesaCards.map((num, idx) => cellHtml(num, idx)).join('')}</div>`
        : `<div class="mesa-grid">${mainCards.map((num, idx) => cellHtml(num, idx)).join('')}</div>
           <div class="mesa-grid" style="grid-template-columns:repeat(4,1fr);max-width:52%;margin:4px auto 0">${bottom4.map((num, idx) => cellHtml(num, 32 + idx)).join('')}</div>`
      }
      <p class="section-meta" style="text-align:center">Dourado = Cantos (A e B) • Rosa = Consulente (${state.mesaSig}) • Toque em qualquer carta para estudar</p>
    </div>

    <div class="detail-block">
      <h4>Cantos (Tônica do Jogo)</h4>
      <ul class="detail-list">${g.cantos.map((x) => `<li><strong>${esc(x.posicao)}:</strong> ${esc(x.significado)}</li>`).join('')}</ul>
    </div>
    <div class="detail-block">
      <h4>Localização do Consulente</h4>
      <ul class="detail-list">${g.posicoesConsulente.map((x) => `<li><strong>${esc(x.posicao)}:</strong> ${esc(x.significado)}</li>`).join('')}</ul>
    </div>
    <div class="detail-block">
      <h4>Passado / Presente / Futuro</h4>
      <ul class="detail-list">${g.linhasTempo.map((x) => `<li><strong>${esc(x.direcao)}:</strong> ${esc(x.significado)}</li>`).join('')}</ul>
    </div>
    <div class="detail-block">
      <h4>Os 9 Cruzamentos (4×8+4)</h4>
      <div class="card-badges">${g.cruzamentos4x8.map((x) => `<span class="badge badge-gold">${esc(x)}</span>`).join('')}</div>
    </div>
  `;

  document.getElementById('ml-4x8').addEventListener('click', () => { state.mesaLayout = '4x8'; renderMesaRealTool(el); });
  document.getElementById('ml-9x4').addEventListener('click', () => { state.mesaLayout = '9x4'; renderMesaRealTool(el); });
  document.getElementById('btn-mesa-shuffle').addEventListener('click', () => {
    state.mesaCards = shuffle(state.data.lenormand.map((c) => c.numero));
    renderMesaRealTool(el);
    showToast('Mesa Real embaralhada!');
  });
  document.getElementById('btn-mesa-sig').addEventListener('click', () => {
    state.mesaSig = state.mesaSig === 29 ? 28 : 29;
    renderMesaRealTool(el);
  });
  el.querySelectorAll('[data-mnum]').forEach((cell) => {
    cell.addEventListener('click', () => openCiganoModal(Number(cell.dataset.mnum)));
  });
}

/* --- 4.4 Flashcards / Quiz --- */
function resetFlashOrder() {
  let pool = [];
  if (state.flashDeck === 'cigano' || state.flashDeck === 'orixas') pool = state.data.lenormand.map((c) => ({ kind: 'cigano', id: c.numero }));
  else if (state.flashDeck === 'maiores') pool = state.data.tarotMajor.map((c) => ({ kind: 'tarot', id: c.id }));
  else pool = state.data.tarotAll.map((c) => ({ kind: 'tarot', id: c.id }));
  state.flashOrder = shuffle(pool);
  state.flashIndex = 0;
  state.flashFlipped = false;
}

function renderFlashcardsTool(el) {
  if (!state.flashOrder.length) resetFlashOrder();
  const cur = state.flashOrder[state.flashIndex % state.flashOrder.length];
  const card = cur.kind === 'cigano' ? getCiganoCard(cur.id) : getTarotCard(cur.id);
  const frontTitle = cur.kind === 'cigano'
    ? (state.flashDeck === 'orixas' ? `${ciganoGlyph(card.numero)} ${card.numero} • ${card.nome}` : `${ciganoGlyph(card.numero)} ${card.numero} • ${card.nome}`)
    : `${card.arcano === 'maior' ? card.romano + ' • ' : suitIcon(card.naipe) + ' '}${card.nome}`;
  const frontSub = state.flashDeck === 'orixas' ? 'Qual é o Orixá e o Planeta associados?' : 'Qual é o significado principal?';

  const backHtml = cur.kind === 'cigano'
    ? (state.flashDeck === 'orixas'
      ? `<h3>${esc(card.orixa)}</h3><p class="text-muted">Planeta: <strong>${esc(card.planeta)}</strong> • Signo: <strong>${esc(card.signo)}</strong><br/>Naipe: ${esc(card.cartaNaipe)}</p>`
      : `<h3>${esc(card.palavrasChave.slice(0, 4).join(' • '))}</h3><p class="text-muted">${esc(card.frase || card.mapa.significadoGeral)}</p>`)
    : `<h3>${esc(card.tema)}</h3><p class="text-muted"><strong>Luz:</strong> ${esc(card.lightSeer)}<br/><strong>Sombra:</strong> ${esc(card.shadowSeer)}</p>`;

  el.innerHTML = `
    <div class="chips-scroll mb-1">
      ${[
        ['cigano', 'Baralho Cigano'],
        ['orixas', 'Orixás (Cigano)'],
        ['maiores', 'Arcanos Maiores'],
        ['tarot', 'Tarot Completo'],
      ].map(([id, lbl]) => `<button class="chip ${state.flashDeck === id ? 'active' : ''}" data-fd="${id}">${lbl}</button>`).join('')}
    </div>
    <div class="stats-row mb-1">
      <div class="stat-pill"><span class="stat-val">${state.flashIndex + 1}/${state.flashOrder.length}</span><span class="stat-lbl">Carta</span></div>
      <div class="stat-pill"><span class="stat-val" style="color:var(--pos)">${state.flashHits}</span><span class="stat-lbl">Acertei</span></div>
      <div class="stat-pill"><span class="stat-val" style="color:var(--neg)">${state.flashMiss}</span><span class="stat-lbl">Revisar</span></div>
    </div>

    <div class="flashcard-wrap">
      <div class="flip-card flashcard ${state.flashFlipped ? 'flipped' : ''}" id="fc-card">
        <div class="flip-inner">
          <div class="flip-face flip-back" style="transform:rotateY(0deg);background:linear-gradient(160deg,var(--bg-card-2),var(--bg-card))">
            <span class="badge badge-gold">FRENTE</span>
            <h3>${esc(frontTitle)}</h3>
            <p class="text-muted">${esc(frontSub)}</p>
            <span class="tap-hint">Toque para virar e ver a resposta</span>
          </div>
          <div class="flip-face flip-front">
            <span class="badge badge-pos">RESPOSTA</span>
            ${backHtml}
            <span class="tap-hint" id="fc-open-detail">Ver ficha completa →</span>
          </div>
        </div>
      </div>
    </div>

    <div class="row-gap" style="justify-content:center">
      <button class="btn btn-danger" id="fc-miss">✕ Revisar depois</button>
      <button class="btn btn-primary" id="fc-hit">✓ Acertei!</button>
      <button class="btn btn-secondary" id="fc-reset">↻</button>
    </div>
  `;

  el.querySelectorAll('[data-fd]').forEach((b) => {
    b.addEventListener('click', () => { state.flashDeck = b.dataset.fd; resetFlashOrder(); renderFlashcardsTool(el); });
  });
  document.getElementById('fc-card').addEventListener('click', (e) => {
    if (e.target.id === 'fc-open-detail') {
      if (cur.kind === 'cigano') openCiganoModal(cur.id);
      else openTarotModal(cur.id);
      return;
    }
    state.flashFlipped = !state.flashFlipped;
    e.currentTarget.classList.toggle('flipped');
  });
  document.getElementById('fc-hit').addEventListener('click', () => {
    state.flashHits++;
    state.flashIndex = (state.flashIndex + 1) % state.flashOrder.length;
    state.flashFlipped = false;
    renderFlashcardsTool(el);
  });
  document.getElementById('fc-miss').addEventListener('click', () => {
    state.flashMiss++;
    state.flashIndex = (state.flashIndex + 1) % state.flashOrder.length;
    state.flashFlipped = false;
    renderFlashcardsTool(el);
  });
  document.getElementById('fc-reset').addEventListener('click', () => {
    state.flashHits = 0; state.flashMiss = 0;
    resetFlashOrder();
    renderFlashcardsTool(el);
  });
}

/* --- 4.5 Referencial de Nascimento (13 Casas - Georges Colleuil) --- */
function reduce22(n) {
  let x = Math.abs(Math.trunc(n));
  while (x > 22) {
    x = String(x).split('').reduce((a, b) => a + Number(b), 0);
  }
  return x;
}

function reduceUniversalYear(year) {
  let x = String(year).split('').reduce((a, b) => a + Number(b), 0);
  while (x > 9 && x !== 11 && x !== 22) {
    x = String(x).split('').reduce((a, b) => a + Number(b), 0);
  }
  return x;
}

function calcReferencial(dateStr, targetYear) {
  const [yr, mo, dy] = dateStr.split('-').map(Number);
  if (!yr || !mo || !dy) return null;
  const c1 = dy <= 22 ? dy : reduce22(dy);
  const c2 = mo;
  const c3 = reduce22(String(yr).split('').reduce((a, b) => a + Number(b), 0));
  const c4 = reduce22(yr + c2 + c1);
  const c5 = reduce22(c1 + c2 + c3 + c4);
  const c6 = reduce22(c1 + c2);
  const diff23 = Math.abs(c2 - c3);
  const c7 = diff23 === 0 ? 22 : reduce22(diff23);
  const anoUni = reduceUniversalYear(targetYear);
  const c8 = reduce22(c6 + anoUni);
  const c9 = reduce22(c6 + c7);
  const c10 = c9 === 22 ? 22 : Math.abs(22 - c9);
  const c11 = reduce22(c7 + c3 + c10);
  const c12 = reduce22(c6 + c2 + c4);
  const cintura = c9 + c2 + c5 + c4;
  const escada = c11 + c3 + c5 + c1 + c12;
  const c13 = reduce22(cintura + escada);
  return { c1, c2, c3, c4, c5, c6, c7, c8, c9, c10, c11, c12, c13, anoUni };
}

function majorByRefNum(n) {
  const target = (n === 22 || n === 0) ? 0 : n;
  return state.data.tarotMajor.find((c) => c.numero === target) || state.data.tarotMajor[0];
}

function renderReferencialTool(el) {
  el.innerHTML = `
    <div class="surface">
      <h3 class="section-title mb-1">Referencial de Nascimento (13 Casas)</h3>
      <p class="text-muted mb-1">Método terapêutico e humanista criado por <strong>Georges Colleuil</strong> (Tarô de Marselha). “O Tarô não serve para ler o futuro, mas para construí-lo.”</p>
      <div class="meta-kv-grid">
        <div>
          <label class="meta-kv-k" style="display:block;margin-bottom:4px">Data de Nascimento</label>
          <input class="input-field" id="ref-date" type="date" value="${esc(state.refBirth)}" />
        </div>
        <div>
          <label class="meta-kv-k" style="display:block;margin-bottom:4px">Ano p/ Casa 8</label>
          <input class="input-field" id="ref-year" type="number" min="1900" max="2100" value="${state.refYear}" />
        </div>
      </div>
      <button class="btn btn-primary btn-block" id="btn-calc-ref">Calcular meu Referencial</button>
    </div>
    <div id="ref-output"></div>
  `;

  const paintRef = () => {
    const out = document.getElementById('ref-output');
    if (!state.refBirth) {
      out.innerHTML = `<div class="empty-state">Informe sua data de nascimento (ex.: 27/10/1945) para calcular as 13 Casas.</div>`;
      return;
    }
    const r = calcReferencial(state.refBirth, state.refYear);
    if (!r) return;
    const casas = state.data.spreads.referencialCasas;
    out.innerHTML = `
      <div class="section-head">
        <h4 class="section-title">Suas 13 Casas</h4>
        <span class="section-meta">Ano Univ. ${state.refYear}: ${r.anoUni}</span>
      </div>
      <div class="ref-grid">
        ${casas.map((cs) => {
          const val = r[`c${cs.casa}`];
          const arc = majorByRefNum(val);
          return `
            <div class="ref-house" data-open-maj="${esc(arc.id)}">
              <div class="ref-num">${cs.casa}</div>
              <div class="ref-info">
                <div class="ref-house-name">${esc(cs.nome)}</div>
                <div class="ref-formula">${esc(cs.formula)}</div>
              </div>
              <div class="ref-arcano">${val === 22 ? '0/22' : arc.romano}<br/><span style="font-size:11px;font-family:'Inter',sans-serif">${esc(arc.nome)}</span></div>
            </div>
          `;
        }).join('')}
      </div>
      <p class="section-meta mt-1" style="text-align:center">Toque em qualquer casa para abrir o estudo completo do Arcano Maior.</p>
    `;
    out.querySelectorAll('[data-open-maj]').forEach((h) => {
      h.addEventListener('click', () => openTarotModal(h.dataset.openMaj));
    });
  };

  paintRef();
  document.getElementById('btn-calc-ref').addEventListener('click', () => {
    state.refBirth = document.getElementById('ref-date').value;
    state.refYear = Number(document.getElementById('ref-year').value) || new Date().getFullYear();
    paintRef();
  });
}

/* =====================================================================
   TAB 5: DIÁRIO & GUIAS
   ===================================================================== */
function renderDiary(main) {
  const tabs = [
    { id: 'leituras', label: `Diário (${state.persisted.diary.length})` },
    { id: 'favs', label: `Favoritas (${state.persisted.favorites.length})` },
    { id: 'backup', label: 'Backup' },
    { id: 'guias', label: 'Guias & Práticas' },
    { id: 'manual', label: 'Manual Tarot' },
    { id: 'mapa', label: 'Mapa Cigano' },
  ];

  main.innerHTML = `
    <div class="chips-scroll mb-2">
      ${tabs.map((t) => `<button class="chip ${state.diaryTab === t.id ? 'active' : ''}" data-dt="${t.id}">${t.label}</button>`).join('')}
    </div>
    <div id="diary-body"></div>
  `;

  main.querySelectorAll('[data-dt]').forEach((b) => {
    b.addEventListener('click', () => { state.diaryTab = b.dataset.dt; renderDiary(main); });
  });

  const body = document.getElementById('diary-body');
  if (state.diaryTab === 'leituras') {
    body.innerHTML = `
      <div class="surface mb-2">
        <h3 class="section-title mb-1">Nova Leitura no Diário</h3>
        <input class="input-field mb-1" id="dy-title" placeholder="Título ou método (ex.: Tiragem da Manhã)" />
        <select class="select-field mb-1" id="dy-deck">
          <option value="tarot">Tarot</option>
          <option value="cigano">Baralho Cigano</option>
          <option value="ambos">Tarot + Baralho Cigano</option>
        </select>
        <input class="input-field mb-1" id="dy-q" placeholder="Pergunta realizada" />
        <input class="input-field mb-1" id="dy-cards" placeholder="Cartas tiradas (ex.: Sol + Peixes + Chave)" />
        <textarea class="textarea-field mb-1" id="dy-text" placeholder="Sua interpretação, sentimentos e observações…"></textarea>
        <button class="btn btn-primary btn-block" id="btn-add-diary">Salvar leitura</button>
      </div>
      ${state.persisted.diary.length ? state.persisted.diary.map((e) => `
        <div class="diary-entry">
          <div class="diary-entry-head">
            <strong style="color:var(--gold-bright);font-size:14px">${esc(e.title)}</strong>
            <span class="diary-date">${esc(e.date)}</span>
          </div>
          <div class="card-badges mb-1"><span class="badge badge-gold">${e.deck === 'cigano' ? 'Baralho Cigano' : e.deck === 'tarot' ? 'Tarot' : 'Tarot + Cigano'}</span></div>
          ${e.question ? `<p style="margin:4px 0;font-size:13px"><strong>Pergunta:</strong> ${esc(e.question)}</p>` : ''}
          ${e.cards ? `<p style="margin:4px 0;font-size:12.5px;color:var(--gold);white-space:pre-line">${esc(e.cards)}</p>` : ''}
          ${e.text ? `<p class="text-muted" style="margin:6px 0 0">${esc(e.text)}</p>` : ''}
          <button class="btn btn-danger btn-sm mt-1" data-del-dy="${esc(e.id)}">Excluir</button>
        </div>
      `).join('') : `<div class="empty-state">Nenhuma leitura salva ainda. Você também pode salvar tiragens direto da aba <strong>Prática</strong>!</div>`}
    `;

    document.getElementById('btn-add-diary').addEventListener('click', () => {
      const title = document.getElementById('dy-title').value.trim() || 'Leitura Pessoal';
      state.persisted.diary.unshift({
        id: Date.now().toString(36),
        date: new Date().toLocaleDateString('pt-BR'),
        deck: document.getElementById('dy-deck').value,
        title,
        question: document.getElementById('dy-q').value.trim(),
        cards: document.getElementById('dy-cards').value.trim(),
        text: document.getElementById('dy-text').value.trim(),
      });
      savePersisted();
      showToast('Leitura adicionada!');
      renderDiary(main);
    });
    body.querySelectorAll('[data-del-dy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.persisted.diary = state.persisted.diary.filter((x) => x.id !== btn.dataset.delDy);
        savePersisted();
        renderDiary(main);
      });
    });
  } else if (state.diaryTab === 'favs') {
    const favs = state.persisted.favorites.map((k) => {
      const [type, id] = k.split(':');
      if (type === 'tarot') {
        const c = getTarotCard(id);
        return c ? { type, id, title: c.nome, sub: `Tarot • ${c.tema}`, icon: c.arcano === 'maior' ? '✦' : suitIcon(c.naipe) } : null;
      }
      const c = getCiganoCard(Number(id));
      return c ? { type, id: c.numero, title: `${c.numero} – ${c.nome}`, sub: `Baralho Cigano • ${c.orixa}`, icon: ciganoGlyph(c.numero) } : null;
    }).filter(Boolean);

    body.innerHTML = favs.length ? favs.map((f) => `
      <button class="spread-list-item" data-fk="${f.type}:${f.id}">
        <div>
          <strong style="font-size:14px">${f.icon} ${esc(f.title)}</strong>
          <div class="section-meta">${esc(f.sub)}</div>
        </div>
        <span style="color:var(--gold)">★</span>
      </button>
    `).join('') : `<div class="empty-state">Nenhuma carta favoritada ainda. Toque em ☆ ao abrir qualquer carta!</div>`;

    body.querySelectorAll('[data-fk]').forEach((b) => {
      b.addEventListener('click', () => {
        const [tp, id] = b.dataset.fk.split(':');
        if (tp === 'tarot') openTarotModal(id);
        else openCiganoModal(Number(id));
      });
    });
  } else if (state.diaryTab === 'backup') {
    body.innerHTML = `
      <div class="surface">
        <h3 class="section-title mb-1">Backup dos seus estudos</h3>
        <p class="text-muted mb-2">Exporte favoritos, progresso, anotações e diário para um arquivo JSON. Guarde-o em um local seguro e importe-o neste ou em outro dispositivo quando precisar.</p>
        <div class="row-gap">
          <button class="btn btn-primary" id="btn-export-backup">Exportar backup</button>
          <button class="btn btn-secondary" id="btn-import-backup">Importar backup</button>
          <input class="hidden" id="backup-file" type="file" accept="application/json,.json" />
        </div>
        <p class="text-muted mt-2">A importação substitui os dados locais atuais. Confira se exportou um backup recente antes de restaurar.</p>
      </div>
    `;
    document.getElementById('btn-export-backup').addEventListener('click', exportStudyBackup);
    const fileInput = document.getElementById('backup-file');
    document.getElementById('btn-import-backup').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      try {
        await importStudyBackup(fileInput.files[0]);
      } catch (error) {
        console.error('Falha ao importar backup:', error);
        showToast(error instanceof Error ? `Não foi possível importar: ${error.message}` : 'Não foi possível importar o backup.');
      } finally {
        fileInput.value = '';
      }
    });
  } else if (state.diaryTab === 'manual') {
    renderTarotSourceBook(body);
  } else if (state.diaryTab === 'mapa') {
    renderLenormandMapSource(body);
  } else {
    const g = state.data.spreads.mesaRealGuia;
    const pr = state.data.spreads.praticasRapidasTarot || [];
    body.innerHTML = `
      <div class="detail-block">
        <h4>Roteiro de leitura</h4>
        <ul class="detail-list">${(g.etapasLeitura || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      </div>
      <div class="detail-block">
        <h4>Ritual de Encerramento</h4>
        <ul class="detail-list">${(g.ritualEncerramento || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      </div>
      <div class="section-head">
        <h3 class="section-title">${pr.length} Práticas Rápidas de Tarot</h3>
        <span class="section-meta">Exercícios originais</span>
      </div>
      ${pr.map((p) => `
        <div class="combo-item">
          <div class="combo-item-title">${esc(p.titulo)}</div>
          <div class="combo-item-text">${esc(p.instrucao)}</div>
        </div>
      `).join('')}
      <div class="section-head">
        <h3 class="section-title">Carta pessoal (Baralho Cigano)</h3>
      </div>
      <div class="surface">
        <p class="text-muted mb-1">Soma dia, mês e ano de nascimento e depois os algarismos. Para a carta do ano, o ano atual entra na soma. A data não é salva.</p>
        <input class="input-field" id="birth-date" type="date" aria-label="Data de nascimento">
        <div id="personal-card-output" class="mt-1"></div>
      </div>
      <div class="section-head">
        <h3 class="section-title">Tempo e calendário</h3>
      </div>
      ${state.data.correspondencias.referencias.map((ref) => `
        <div class="detail-block">
          <h4>${esc(ref.titulo)}</h4>
          <ul class="detail-list">${ref.linhas.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>
        </div>
      `).join('')}
      <div class="section-head">
        <h3 class="section-title">Oráculo dos Deuses</h3>
      </div>
      <div class="surface">
        <p class="text-muted">Conteúdo externo, aberto no próprio site (precisa de internet).</p>
        ${externalLink(`${ORACULO_URL}/combinacoes`, 'Combinações de Tarot')}
        ${externalLink(`${ORACULO_URL}/baralho-cigano/combinacoes`, 'Combinações do Baralho Cigano')}
        ${externalLink(`${ORACULO_URL}/orixas`, 'Orixás')}
        ${externalLink(`${ORACULO_URL}/vela`, 'Velas')}
      </div>
      <div class="section-head">
        <h3 class="section-title">Fontes de estudo</h3>
      </div>
      <div class="surface">
        <p class="text-muted">As interpretações e correspondências podem variar entre autores e tradições. Consulte as obras para contexto e aprofundamento.</p>
        <ul class="detail-list">
          <li>Resumo dos Significados das Cartas do Petit Lenormand — Rana George</li>
          <li>36 Tons do Baralho Cigano: O Guia Completo das Cartas Lenormand</li>
          <li>Combinações de Cartas; Combinação das Cartas</li>
          <li>Como Descrever Pessoas no Baralho Cigano; Cartas que Representam Pessoas no Baralho Cigano</li>
          <li>Mapa do Baralho Cigano Atualizado</li>
          <li>Métodos para Leitura de Baralho Cigano: estações, semanas e tiragens (comp. Cigana Vida)</li>
          <li>Guia Completo do Tarô — Hajo Banzhaf</li>
          <li>Cartas e Destino de Hadés — combinações de Tarot</li>
          <li>The Light Seer’s Tarot</li>
          <li><a href="https://jvitoraraujo.github.io/manual-de-tarot/" target="_blank" rel="noopener noreferrer">Manual de Tarot — referência de estudo e leitura</a></li>
        </ul>
      </div>
    `;
    document.getElementById('birth-date').addEventListener('change', (event) => {
      const [year, month, day] = event.target.value.split('-').map(Number);
      const out = document.getElementById('personal-card-output');
      if (!day || !month || year < 1900) {
        out.innerHTML = '';
        return;
      }
      const results = [['Carta pessoal', personalCard(day, month, year)], [`Carta de ${new Date().getFullYear()}`, personalCard(day, month, year, new Date().getFullYear())]];
      out.innerHTML = results.map(([label, num]) => `<button class="btn btn-secondary btn-block mt-1" data-personal="${num}">${label}: ${num} • ${esc(getCiganoCard(num).nome)}</button>`).join('');
      out.querySelectorAll('[data-personal]').forEach((b) => b.addEventListener('click', () => openCiganoModal(Number(b.dataset.personal))));
    });
  }
}

/* =====================================================================
   GLOBAL SEARCH
   ===================================================================== */
function renderTarotSourceBook(el) {
  const source = state.data.tarotSourceBook;
  if (!source.paginas.length) {
    el.innerHTML = '<div class="empty-state">O conteúdo do manual não está disponível.</div>';
    return;
  }

  el.innerHTML = `
    <div class="surface">
      <h3 class="section-title mb-1">Manual Tarot</h3>
      <p class="text-muted mb-1">${source.paginas.length} páginas • ${esc(source.fonte)}</p>
      <p class="text-muted mb-1">${esc(source.aviso)}</p>
      <input class="input-field" id="source-book-search" type="search" value="${esc(state.sourceBookQuery)}" placeholder="Buscar pelo nome da carta, tema ou trecho">
      <div id="source-book-results" class="mt-1"></div>
    </div>
  `;

  const paintPages = () => {
    const query = norm(state.sourceBookQuery).trim();
    let matches = source.paginas.map((page) => ({
      page,
      card: getTarotCard(tarotSourceCardIdForPage(page.pagina)),
    })).filter(({ page, card }) => {
      return !query || norm(`${card?.nome || ''} ${card?.nomeEn || ''} ${card?.tema || ''} ${page.titulo} ${page.texto}`).includes(query);
    });
    if (query) {
      const relevance = ({ page, card }) => {
        if (norm(page.titulo).trim() === query) return 0;
        if ([card?.nome, card?.nomeEn].some((name) => name && norm(name).trim() === query)) return 1;
        if (card?.tema && norm(card.tema).trim() === query) return 2;
        return 3;
      };
      matches = matches.sort((first, second) =>
        relevance(first) - relevance(second) || first.page.pagina - second.page.pagina
      );
    }
    const results = document.getElementById('source-book-results');
    results.innerHTML = `
      <p class="section-meta">${matches.length} de ${source.paginas.length} páginas</p>
      ${matches.length ? matches.map(({ page, card }) => {
        const continuation = card && TAROT_SOURCE_CONTINUATION_CARD_PAGES[page.pagina] === card.id;
        return `
          <details class="combo-result mt-1">
            <summary><strong>${card ? esc(card.nome) : `p. ${page.pagina} • ${esc(page.titulo)}`}</strong>${card ? `<span> • p. ${page.pagina}${continuation ? ' • continuação' : ''} • ${esc(page.titulo)}</span>` : ''}</summary>
            ${card ? `<img class="source-book-card-art" src="${tarotImagePath(card)}" alt="Ilustração de ${esc(card.nome)}" loading="lazy" decoding="async">` : ''}
            <p style="white-space:pre-line;margin:8px 0 0;font-size:13.5px;line-height:1.55">${esc(page.texto)}</p>
          </details>
        `;
      }).join('') : '<div class="empty-state">Nenhuma página corresponde à busca.</div>'}
    `;
  };

  paintPages();
  document.getElementById('source-book-search').addEventListener('input', (event) => {
    state.sourceBookQuery = event.target.value;
    paintPages();
  });
}

function renderLenormandMapSource(el) {
  const source = state.data.lenormandMapSource;
  if (source.paginas.length !== 47) {
    el.innerHTML = '<div class="empty-state">O conteúdo do mapa do Baralho Cigano não está disponível.</div>';
    return;
  }

  el.innerHTML = `
    <div class="surface">
      <h3 class="section-title mb-1">${esc(source.titulo)}</h3>
      <p class="text-muted mb-1">47 páginas • 36 cartas ilustradas • ${source.combinacoes.length} combinações</p>
      <p class="text-muted mb-1">${esc(source.aviso)}</p>
      <input class="input-field" id="lenormand-map-search" type="search" value="${esc(state.lenormandMapQuery)}" placeholder="Buscar carta, combinação, tiragem ou trecho">
      <div id="lenormand-map-results" class="mt-1"></div>
    </div>
  `;

  const paintPages = () => {
    const query = norm(state.lenormandMapQuery).trim();
    const matches = source.paginas.filter((page) => !query || norm(`${page.titulo} ${page.texto}`).includes(query));
    const results = document.getElementById('lenormand-map-results');
    results.innerHTML = `
      <p class="section-meta">${matches.length} de ${source.paginas.length} páginas</p>
      ${matches.length ? matches.map((page) => `
        <details class="combo-result mt-1">
          <summary><strong>p. ${page.pagina} • ${esc(page.titulo)}</strong></summary>
          ${page.imagem ? `
            <div class="lenormand-source-art-wrap">
              <img class="lenormand-source-art" src="${page.imagem}" alt="Ilustração de ${esc(page.titulo)}" loading="lazy" decoding="async">
            </div>
          ` : ''}
          ${page.combinacoes ? `
            <div class="detail-block">
              <h4>Combinações desta página</h4>
              ${page.combinacoes.map((entry) => `<p><strong>${esc(entry.titulo)}:</strong> ${esc(entry.texto)}</p>`).join('')}
            </div>
          ` : ''}
          <p class="pre-study">${esc(page.texto)}</p>
        </details>
      `).join('') : '<div class="empty-state">Nenhuma página corresponde à busca.</div>'}
    `;
  };

  paintPages();
  document.getElementById('lenormand-map-search').addEventListener('input', (event) => {
    state.lenormandMapQuery = event.target.value;
    paintPages();
  });
}

function openSearch() {
  document.getElementById('search-overlay').classList.remove('hidden');
  const inp = document.getElementById('global-search-input');
  inp.value = '';
  inp.focus();
  renderGlobalSearch('');
}

function closeSearch() {
  document.getElementById('search-overlay').classList.add('hidden');
}

function renderGlobalSearch(raw) {
  const q = norm(raw).trim();
  const wrap = document.getElementById('global-search-results');
  if (!q) {
    wrap.innerHTML = `<div class="empty-state">Digite qualquer termo: <em>ex. Louco, Oxóssi, traição, gravidez, Cruz Celta, Afrodite…</em></div>`;
    return;
  }
  const hits = [];

  state.data.tarotSourceBook.paginas.forEach((page) => {
    if (norm(`${page.titulo} ${page.texto}`).includes(q)) {
      hits.push({
        kicker: `Manual Tarot • Página ${page.pagina}`,
        title: page.titulo,
        snippet: page.texto.slice(0, 170),
        action: () => {
          closeSearch();
          state.sourceBookQuery = raw;
          switchTab('diario', { diaryTab: 'manual' });
        },
      });
    }
  });

  state.data.lenormandMapSource.paginas.forEach((page) => {
    if (!norm(`${page.titulo} ${page.texto}`).includes(q)) return;
    hits.push({
      kicker: `Mapa Cigano • Página ${page.pagina}`,
      title: page.titulo,
      snippet: page.texto.slice(0, 170),
      action: () => {
        closeSearch();
        if (page.carta) {
          openCiganoModal(page.carta, 'mapaFonte');
          return;
        }
        state.lenormandMapQuery = raw;
        switchTab('diario', { diaryTab: 'mapa' });
      },
    });
  });

  state.data.tarotAll.forEach((c) => {
    if (norm(`${c.nome} ${c.nomeEn} ${c.tema} ${c.arquetipo} ${c.lightSeer} ${c.shadowSeer} ${c.significadoGeral}`).includes(q)) {
      hits.push({ kicker: 'Tarot', title: c.nome, snippet: `${c.tema} — ${c.lightSeer}`, action: () => { closeSearch(); openTarotModal(c.id); } });
    }
  });
  state.data.lenormand.forEach((c) => {
    const authoredText = getLenormandAuthorText(c.numero);
    if (norm(`${c.numero} ${c.nome} ${c.orixa} ${c.signo} ${c.cartaNaipe} ${c.frase} ${(c.palavrasChave || []).join(' ')} ${Object.values(authoredText || {}).join(' ')}`).includes(q)) {
      hits.push({ kicker: 'Baralho Cigano', title: `${c.numero} • ${c.nome}`, snippet: `${c.cartaNaipe} • ${c.orixa} — ${c.frase}`, action: () => { closeSearch(); openCiganoModal(c.numero, 'autoral'); } });
    }
  });
  getAllSpreads().forEach((s) => {
    if (norm(`${s.nome} ${s.descricao} ${s.categoria}`).includes(q)) {
      hits.push({ kicker: `Tiragem (${s.deck === 'cigano' ? 'Cigano' : 'Tarot'})`, title: s.nome, snippet: s.descricao, action: () => {
        closeSearch();
        state.activeSpread = s;
        state.drawnCards = [];
        switchTab('pratica', { practiceTool: 'tiragens' });
      }});
    }
  });
  state.data.combos.extras.forEach((ex) => {
    if (norm(`${ex.titulo} ${ex.texto}`).includes(q)) {
      hits.push({ kicker: `Combinação • ${ex.fonte}`, title: ex.titulo, snippet: ex.texto, action: () => {
        closeSearch();
        state.comboSearch = raw;
        switchTab('pratica', { practiceTool: 'combos' });
      }});
    }
  });
  getSourceComboCatalog().forEach((entry) => {
    if (norm(comboSearchText(entry)).includes(q)) {
      hits.push({ kicker: `Combinação ${entry.deck === 'lenormand' ? 'Lenormand' : 'Tarot'} • ${entry.fonte}`, title: entry.titulo, snippet: sourceComboSummary(entry), action: () => {
        closeSearch();
        state.comboSearch = raw;
        switchTab('pratica', { practiceTool: 'combos' });
      }});
    }
  });

  const shown = hits.slice(0, 40);
  if (!shown.length) {
    wrap.innerHTML = `<div class="empty-state">Nenhum resultado encontrado para “${esc(raw)}”.</div>`;
    return;
  }
  wrap.innerHTML = shown.map((h, i) => `
    <div class="search-hit" data-hi="${i}">
      <div class="search-hit-kicker">${esc(h.kicker)}</div>
      <div class="search-hit-title">${esc(h.title)}</div>
      <div class="search-hit-snippet">${esc(h.snippet)}</div>
    </div>
  `).join('');
  wrap.querySelectorAll('[data-hi]').forEach((el) => {
    el.addEventListener('click', () => shown[Number(el.dataset.hi)].action());
  });
}

document.addEventListener('DOMContentLoaded', init);
