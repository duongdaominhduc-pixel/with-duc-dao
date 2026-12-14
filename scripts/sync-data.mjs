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
const LANGUAGE_SLUGS = new Set(['english', 'german', 'japanese']);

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

const WRITING_TASK_TYPES = new Set(['task_1', 'task_2']);
const WRITING_OUTLINE_PARTS = new Set(['Introduction', 'Body 1', 'Body 2 & Conclusion']);
const BOOK_TRACK_TYPES = new Set(['domain', 'language', 'uel']);

// Basic structural validity for the optional Writing Lab object. Only invoked
// when a chapter actually carries `writing`; older chapters omitting it are
// untouched (returns null) so existing books keep syncing seamlessly.
function validateWriting(writing, relLabel) {
  if (!writing) return null;
  if (typeof writing !== 'object' || Array.isArray(writing)) {
    fail(`${relLabel}: writing must be an object.`);
  }
  if (!writing.id || typeof writing.id !== 'string') fail(`${relLabel}: writing.id is required.`);
  if (!WRITING_TASK_TYPES.has(writing.task_type)) {
    fail(`${relLabel}: writing.task_type must be "task_1" or "task_2" (got "${writing.task_type}").`);
  }
  for (const field of ['selection_rationale', 'title', 'prompt_text']) {
    if (typeof writing[field] !== 'string' || !writing[field].trim()) {
      fail(`${relLabel}: writing.${field} must be a non-empty string.`);
    }
  }
  const wl = writing.word_limit;
  if (!wl || typeof wl.min !== 'number' || typeof wl.max !== 'number' || wl.min < 0 || wl.max < wl.min) {
    fail(`${relLabel}: writing.word_limit must be { min, max } numbers with max >= min.`);
  }
  if (typeof writing.estimated_minutes !== 'number' || !(writing.estimated_minutes > 0)) {
    fail(`${relLabel}: writing.estimated_minutes must be a positive number.`);
  }
  if (!Array.isArray(writing.outline) || writing.outline.length === 0) {
    fail(`${relLabel}: writing.outline must be a non-empty array.`);
  }
  for (const [i, item] of writing.outline.entries()) {
    if (!WRITING_OUTLINE_PARTS.has(item?.part)) {
      fail(`${relLabel}: writing.outline[${i}].part must be Introduction | Body 1 | Body 2 & Conclusion.`);
    }
    if (typeof item.label !== 'string' || typeof item.hint !== 'string') {
      fail(`${relLabel}: writing.outline[${i}] must have string label and hint.`);
    }
  }
  if (!Array.isArray(writing.key_terms)) fail(`${relLabel}: writing.key_terms must be an array.`);
  for (const [i, term] of writing.key_terms.entries()) {
    if (typeof term?.term !== 'string' || typeof term?.meaning !== 'string') {
      fail(`${relLabel}: writing.key_terms[${i}] must have string term and meaning.`);
    }
  }
  const rubric = writing.rubric_focus;
  if (!rubric || typeof rubric !== 'object') fail(`${relLabel}: writing.rubric_focus is required.`);
  for (const field of ['task_response', 'coherence_cohesion', 'lexical_resource', 'grammatical_range_accuracy']) {
    if (typeof rubric[field] !== 'string') fail(`${relLabel}: writing.rubric_focus.${field} must be a string.`);
  }
  const sample = writing.band_85_sample;
  if (!sample || typeof sample.text !== 'string' || typeof sample.word_count !== 'number' || typeof sample.examiner_notes !== 'string') {
    fail(`${relLabel}: writing.band_85_sample must be { text: string, word_count: number, examiner_notes: string }.`);
  }
  return writing;
}

function getReadingQuestionCount(reading, relLabel) {
  if (!reading) return null;
  if (!Array.isArray(reading.sections)) {
    fail(`${relLabel}: reading.sections must be an array.`);
  }

  return reading.sections.reduce((count, section) => {
    if (section.engine === 'choice' || section.engine === 'matching') {
      if (!Array.isArray(section.items)) {
        fail(`${relLabel}: ${section.engine} reading section must contain an items array.`);
      }
      return count + section.items.length;
    }

    if (['text_gap', 'structured_gap', 'diagram_label'].includes(section.engine)) {
      if (!Array.isArray(section.gaps)) {
        fail(`${relLabel}: ${section.engine} reading section must contain a gaps array.`);
      }
      return count + section.gaps.length;
    }

    fail(`${relLabel}: reading section has invalid engine "${section.engine}".`);
  }, 0);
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
  const manifestPath = path.join(bookDir, 'book_manifest.json');
  const manifest = fs.existsSync(manifestPath) ? readJson(manifestPath) : null;
  // Track resolution: explicit track_type/category wins; otherwise infer from
  // the legacy slugs so existing domain/language books keep working unchanged.
  const rawTrack = book.track_type || book.category;
  const trackType =
    rawTrack === 'uel' || book.category === 'uel'
      ? 'uel'
      : rawTrack || (book.language_slug ? 'language' : 'domain');
  if (!BOOK_TRACK_TYPES.has(trackType)) {
    fail(`book.json in ${folderName} has unsupported track_type/category "${rawTrack}".`);
  }
  const isUelBook = trackType === 'uel';
  if (!book.id || !book.slug || !book.title) {
    fail(`book.json in ${folderName} must include id, slug, and title.`);
  }
  if (!isUelBook && !book.domain_slug && !book.language_slug) {
    fail(`book.json in ${folderName} must include id, slug, title, and either domain_slug or language_slug.`);
  }
  if (isUelBook && (book.domain_slug || book.language_slug)) {
    fail(`UEL book "${book.slug}" must not also specify domain_slug/language_slug — use track_type: "uel" (category: "uel") with the full Vietnamese course title.`);
  }
  if (book.language_slug && !LANGUAGE_SLUGS.has(book.language_slug)) {
    fail(`book.json in ${folderName} has unsupported language_slug "${book.language_slug}".`);
  }
  if (book.language_slug && book.domain_slug) {
    fail(`Language book "${book.slug}" must not also specify domain_slug.`);
  }
  if (book.slug !== folderName && manifest?.book_slug !== book.slug) {
    fail(`Folder name "${folderName}" does not match book.slug "${book.slug}" in book.json.`);
  }
  const dom = book.domain_slug ? domainBySlug.get(book.domain_slug) : null;
  if (book.domain_slug && !dom) {
    fail(`Book "${book.slug}" references unknown domain_slug "${book.domain_slug}".`);
  }
  if (manifest) {
    const manifestTrack = manifest.track_type || manifest.category;
    if (manifestTrack && manifestTrack !== trackType) {
      fail(`book_manifest.json in ${folderName} track_type/category "${manifestTrack}" does not match book.json "${trackType}".`);
    }
    if (manifest.book_slug !== book.slug) {
      fail(`book_manifest.json in ${folderName} does not match book.json slug.`);
    }
    if (!isUelBook && manifest.domain_slug !== book.domain_slug) {
      fail(`book_manifest.json in ${folderName} does not match book.json slug/domain_slug.`);
    }
  }
  const manifestChapters = new Map();
  if (manifest && !Array.isArray(manifest.chapters)) {
    fail(`book_manifest.json in ${folderName} must contain a chapters array.`);
  }
  for (const chapter of manifest?.chapters || []) {
    if (!chapter.id || manifestChapters.has(chapter.id)) {
      fail(`book_manifest.json in ${folderName} has a missing or duplicate chapter id.`);
    }
    manifestChapters.set(chapter.id, chapter);
  }
  if (seenBookIds.has(book.id)) fail(`Duplicate book id: ${book.id}`);
  if (seenBookSlugs.has(book.slug)) fail(`Duplicate book slug: ${book.slug}`);
  seenBookIds.add(book.id);
  seenBookSlugs.add(book.slug);

  const normalizedBook = {
    id: book.id,
    domain_id: dom?.id || null,
    domain_slug: dom?.slug || null,
    ...(book.language_slug ? { language_slug: book.language_slug } : {}),
    // UEL courses: track_type + category both normalised to "uel"; the full
    // Vietnamese title in `book.title` is what the stitched Bookplate renders.
    track_type: trackType,
    category: trackType,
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
  const seenChapterIdsInBook = new Set();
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
    seenChapterIdsInBook.add(chapterId);

    const baseSlug = fileName.replace(/\.json$/i, '');
    const manifestChapter = manifestChapters.get(chapterId);
    const chSlug = chData.slug || manifestChapter?.slug || baseSlug;
    if (seenChapterSlugsInBook.has(chSlug)) {
      fail(`${relLabel}: duplicate chapter slug "${chSlug}" in book "${book.slug}".`);
    }
    seenChapterSlugsInBook.add(chSlug);

    let chNumber = chData.chapter_number ?? manifestChapter?.chapter_number;
    if (typeof chNumber !== 'number') {
      const m = chSlug.match(/^ch-(\d+)/i);
      if (m) chNumber = Number(m[1]);
    }
    if (typeof chNumber !== 'number' || Number.isNaN(chNumber)) {
      fail(`${relLabel}: missing numeric chapter_number.`);
    }

    const title = chData.title || manifestChapter?.title;
    const summary = chData.summary || manifestChapter?.summary || '';
    if (!title) {
      fail(`${relLabel}: missing chapter title.`);
    }

    const questions = Array.isArray(chData.questions) ? chData.questions : [];
    const flashcards = Array.isArray(chData.flashcards) ? chData.flashcards : [];
    const readingCount = getReadingQuestionCount(chData.reading, relLabel);
    const writing = validateWriting(chData.writing, relLabel);
    if (manifestChapter && (
      manifestChapter.questionCount !== questions.length ||
      manifestChapter.flashcardCount !== flashcards.length
    )) {
      fail(`${relLabel}: question/flashcard counts do not match book_manifest.json.`);
    }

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
      title,
      summary,
      questionCount: questions.length,
      flashcardCount: flashcards.length,
      ...(readingCount === null ? {} : { readingCount }),
      ...(writing ? { writing } : {}),
      content_path: `books/${folderName}/chapters/${fileName}`,
    });
  }

  if (manifest) {
    for (const chapterId of manifestChapters.keys()) {
      if (!seenChapterIdsInBook.has(chapterId)) {
        fail(`book_manifest.json in ${folderName} references missing chapter file "${chapterId}.json".`);
      }
    }
    if (manifestChapters.size !== chapterFiles.length) {
      fail(`book_manifest.json in ${folderName} has a different number of chapters than its chapter files.`);
    }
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
