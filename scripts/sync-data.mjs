import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'public', 'data');
const DOMAINS_PATH = path.join(DATA_DIR, 'domains.json');
const BOOKS_DIR = path.join(DATA_DIR, 'books');
const CATALOG_PATH = path.join(DATA_DIR, 'catalog.json');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readJson(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON in ${path.relative(ROOT, filePath)}: ${err.message}`);
  }
}

function fail(msg) {
  console.error(`\x1b[31m[sync-data ERROR]\x1b[0m ${msg}`);
  process.exit(1);
}

if (!fs.existsSync(DOMAINS_PATH)) {
  fail(`Missing ${path.relative(ROOT, DOMAINS_PATH)}.`);
}

const domainsRaw = readJson(DOMAINS_PATH);
if (!Array.isArray(domainsRaw)) {
  fail('public/data/domains.json must be a JSON array.');
}

const domainBySlug = new Map();
const domainById = new Map();
for (const d of domainsRaw) {
  if (!d.id || !d.slug || !d.title) {
    fail(`Domain entry missing id/slug/title: ${JSON.stringify(d)}`);
  }
  if (domainBySlug.has(d.slug)) fail(`Duplicate domain slug: ${d.slug}`);
  if (domainById.has(d.id)) fail(`Duplicate domain id: ${d.id}`);
  domainBySlug.set(d.slug, d);
  domainById.set(d.id, d);
}

const domains = [...domainsRaw].sort((a, b) => (a.order_index ?? 999) - (b.order_index ?? 999));

if (!fs.existsSync(BOOKS_DIR)) {
  fail(`Missing ${path.relative(ROOT, BOOKS_DIR)} directory.`);
}

const bookFolders = fs
  .readdirSync(BOOKS_DIR, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort();

const books = [];
const chapters = [];
const seenBookIds = new Set();
const seenBookSlugs = new Set();
const seenChapterIds = new Set();

for (const folderName of bookFolders) {
  const bookDir = path.join(BOOKS_DIR, folderName);
  const bookJsonPath = path.join(bookDir, 'book.json');
  if (!fs.existsSync(bookJsonPath)) {
    fail(`Missing book.json in public/data/books/${folderName}/`);
  }

  const book = readJson(bookJsonPath);
  if (!book.id || !book.slug || !book.title || !book.domain_slug) {
    fail(`book.json in ${folderName} missing required fields (id, slug, title, domain_slug).`);
  }
  if (book.slug !== folderName) {
    fail(`Folder name "${folderName}" does not match book.slug "${book.slug}" in book.json.`);
  }
  const dom = domainBySlug.get(book.domain_slug);
  if (!dom) {
    fail(`Book "${book.slug}" references unknown domain_slug "${book.domain_slug}".`);
  }
  if (seenBookIds.has(book.id)) fail(`Duplicate book id: ${book.id}`);
  if (seenBookSlugs.has(book.slug)) fail(`Duplicate book slug: ${book.slug}`);
  seenBookIds.add(book.id);
  seenBookSlugs.add(book.slug);

  const normalizedBook = {
    id: book.id,
    domain_id: dom.id,
    domain_slug: dom.slug,
    slug: book.slug,
    title: book.title,
    author: book.author || '',
    description: book.description || '',
    ...(book.cover ? { cover: book.cover } : {}),
    cover_style: book.cover_style || 'editorial-slate',
    order_index: book.order_index ?? 1,
    ...(book.official_url ? { official_url: book.official_url } : {}),
  };
  books.push(normalizedBook);

  const chaptersDir = path.join(bookDir, 'chapters');
  if (!fs.existsSync(chaptersDir)) continue;

  const chapterFiles = fs
    .readdirSync(chaptersDir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.json'))
    .map((e) => e.name)
    .sort();

  const seenChapterSlugsInBook = new Set();
  for (const fileName of chapterFiles) {
    const chPath = path.join(chaptersDir, fileName);
    const chData = readJson(chPath);
    const relLabel = `books/${folderName}/chapters/${fileName}`;

    const chapterId = chData.chapter_id || chData.id;
    if (!chapterId || !UUID_RE.test(chapterId)) {
      fail(`${relLabel}: missing or invalid UUID chapter_id ("${chapterId}").`);
    }
    if (seenChapterIds.has(chapterId)) {
      fail(`${relLabel}: duplicate chapter_id "${chapterId}".`);
    }
    seenChapterIds.add(chapterId);

    const baseSlug = fileName.replace(/\.json$/i, '');
    const chSlug = chData.slug || baseSlug;
    if (seenChapterSlugsInBook.has(chSlug)) {
      fail(`${relLabel}: duplicate chapter slug "${chSlug}" in book "${book.slug}".`);
    }
    seenChapterSlugsInBook.add(chSlug);

    let chNumber = chData.chapter_number;
    if (typeof chNumber !== 'number') {
      const m = chSlug.match(/^ch-(\d+)/i);
      if (m) chNumber = Number(m[1]);
    }
    if (typeof chNumber !== 'number' || Number.isNaN(chNumber)) {
      fail(`${relLabel}: missing numeric chapter_number.`);
    }

    if (!chData.title) {
      fail(`${relLabel}: missing chapter title.`);
    }

    const questions = Array.isArray(chData.questions) ? chData.questions : [];
    const flashcards = Array.isArray(chData.flashcards) ? chData.flashcards : [];

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.id || (q.chapter_id && q.chapter_id !== chapterId)) {
        fail(`${relLabel}: question #${i + 1} has missing id or mismatched chapter_id.`);
      }
      if (q.question_type !== 'single_choice' && q.question_type !== 'multi_select') {
        fail(`${relLabel}: question #${i + 1} has invalid question_type "${q.question_type}".`);
      }
      if (!Array.isArray(q.correct_option_ids) || q.correct_option_ids.length === 0) {
        fail(`${relLabel}: question #${i + 1} must have at least 1 correct_option_ids.`);
      }
    }

    for (let i = 0; i < flashcards.length; i++) {
      const f = flashcards[i];
      if (!f.id || (f.chapter_id && f.chapter_id !== chapterId)) {
        fail(`${relLabel}: flashcard #${i + 1} has missing id or mismatched chapter_id.`);
      }
    }

    chapters.push({
      id: chapterId,
      book_id: book.id,
      book_slug: book.slug,
      chapter_number: chNumber,
      slug: chSlug,
      title: chData.title,
      summary: chData.summary || '',
      questionCount: questions.length,
      flashcardCount: flashcards.length,
      content_path: `books/${folderName}/chapters/${fileName}`,
    });
  }
}

const domainOrder = new Map(domains.map((d) => [d.id, d.order_index ?? 999]));
books.sort((a, b) => {
  const da = domainOrder.get(a.domain_id) ?? 999;
  const db = domainOrder.get(b.domain_id) ?? 999;
  if (da !== db) return da - db;
  return (a.order_index ?? 999) - (b.order_index ?? 999);
});

const bookOrder = new Map(books.map((b, i) => [b.id, i]));
chapters.sort((a, b) => {
  const ba = bookOrder.get(a.book_id) ?? 999;
  const bb = bookOrder.get(b.book_id) ?? 999;
  if (ba !== bb) return ba - bb;
  return a.chapter_number - b.chapter_number;
});

const catalog = { domains, books, chapters };
fs.writeFileSync(CATALOG_PATH, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');

console.log(
  `\x1b[32m✓ Synced catalog.json:\x1b[0m ${domains.length} domains, ${books.length} books, ${chapters.length} chapters`
);
