import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BOOK_DIR = path.join(
  ROOT,
  'public',
  'data',
  'books',
  'bi-with-power-bi-and-tableau-complete'
);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readJson(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(`Invalid JSON in ${path.relative(ROOT, filePath)}: ${error.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function loadLocalEnv() {
  const env = { ...process.env };
  const envPath = path.join(ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return env;

  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*(SUPABASE_URL|SUPABASE_SERVICE_ROLE_KEY|VITE_SUPABASE_URL)\s*=\s*(.*)\s*$/);
    if (!match || env[match[1]]) continue;
    env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return env;
}

function buildPayload() {
  const book = readJson(path.join(BOOK_DIR, 'book.json'));
  const manifest = readJson(path.join(BOOK_DIR, 'book_manifest.json'));
  const domains = readJson(path.join(ROOT, 'public', 'data', 'domains.json'));
  const domain = domains.find((item) => item.slug === book.domain_slug);

  assert(domain, `Unknown domain_slug "${book.domain_slug}".`);
  assert(manifest.book_slug === book.slug, 'book.json slug does not match book_manifest.json.');
  assert(manifest.domain_slug === book.domain_slug, 'book.json domain_slug does not match book_manifest.json.');
  assert(UUID_RE.test(book.id), 'book.json has an invalid book UUID.');
  assert(Array.isArray(manifest.chapters) && manifest.chapters.length > 0, 'Manifest has no chapters.');

  const seenChapterIds = new Set();
  const seenQuestionIds = new Set();
  const seenFlashcardIds = new Set();
  const chapters = manifest.chapters.map((meta) => {
    assert(UUID_RE.test(meta.id), `Invalid chapter UUID "${meta.id}".`);
    assert(!seenChapterIds.has(meta.id), `Duplicate chapter UUID "${meta.id}".`);
    seenChapterIds.add(meta.id);

    const filePath = path.join(BOOK_DIR, 'chapters', `${meta.id}.json`);
    assert(fs.existsSync(filePath), `Missing chapter file ${path.relative(ROOT, filePath)}.`);
    const content = readJson(filePath);
    assert(content.chapter_id === meta.id, `Chapter file ${meta.id}.json has a mismatched chapter_id.`);
    assert(Array.isArray(content.questions), `${meta.slug}: questions must be an array.`);
    assert(Array.isArray(content.flashcards), `${meta.slug}: flashcards must be an array.`);
    assert(content.questions.length === meta.questionCount, `${meta.slug}: question count differs from manifest.`);
    assert(content.flashcards.length === meta.flashcardCount, `${meta.slug}: flashcard count differs from manifest.`);

    const questions = content.questions.map((question, index) => {
      assert(UUID_RE.test(question.id), `${meta.slug}: question #${index + 1} has an invalid UUID.`);
      assert(!seenQuestionIds.has(question.id), `Duplicate question UUID "${question.id}".`);
      seenQuestionIds.add(question.id);
      assert(question.chapter_id === meta.id, `${meta.slug}: question #${index + 1} has a mismatched chapter_id.`);
      assert(
        question.question_type === 'single_choice' || question.question_type === 'multi_select',
        `${meta.slug}: question #${index + 1} has an invalid question_type.`
      );
      assert(typeof question.prompt === 'string' && question.prompt.trim(), `${meta.slug}: question #${index + 1} has no prompt.`);
      assert(Array.isArray(question.options) && question.options.length > 0, `${meta.slug}: question #${index + 1} has no options.`);
      assert(
        Array.isArray(question.correct_option_ids) && question.correct_option_ids.length > 0,
        `${meta.slug}: question #${index + 1} has no correct answers.`
      );
      const optionIds = new Set(question.options.map((option) => option.id));
      assert(
        question.correct_option_ids.every((id) => optionIds.has(id)),
        `${meta.slug}: question #${index + 1} refers to an unknown correct option.`
      );
      assert(Number.isInteger(question.order_index) && question.order_index > 0, `${meta.slug}: question #${index + 1} has an invalid order_index.`);
      return question;
    });

    const flashcards = content.flashcards.map((flashcard, index) => {
      assert(UUID_RE.test(flashcard.id), `${meta.slug}: flashcard #${index + 1} has an invalid UUID.`);
      assert(!seenFlashcardIds.has(flashcard.id), `Duplicate flashcard UUID "${flashcard.id}".`);
      seenFlashcardIds.add(flashcard.id);
      assert(flashcard.chapter_id === meta.id, `${meta.slug}: flashcard #${index + 1} has a mismatched chapter_id.`);
      assert(typeof flashcard.front_text === 'string' && flashcard.front_text.trim(), `${meta.slug}: flashcard #${index + 1} has no front_text.`);
      assert(typeof flashcard.back_text === 'string' && flashcard.back_text.trim(), `${meta.slug}: flashcard #${index + 1} has no back_text.`);
      assert(Number.isInteger(flashcard.order_index) && flashcard.order_index > 0, `${meta.slug}: flashcard #${index + 1} has an invalid order_index.`);
      return flashcard;
    });

    return {
      id: meta.id,
      chapter_number: meta.chapter_number,
      slug: meta.slug,
      title: meta.title,
      summary: meta.summary || '',
      questions,
      flashcards,
    };
  });

  const files = fs.readdirSync(path.join(BOOK_DIR, 'chapters'))
    .filter((name) => name.endsWith('.json'));
  assert(files.length === chapters.length, 'Chapter folder contains JSON files not listed in the manifest.');

  return {
    book: {
      id: book.id,
      domain_id: domain.id,
      domain_slug: book.domain_slug,
      slug: book.slug,
      title: book.title,
      author: book.author || '',
      description: book.description || '',
      cover: book.cover || null,
      cover_style: book.cover_style || 'editorial-slate',
      official_url: book.official_url || null,
      order_index: book.order_index,
    },
    chapters,
  };
}

async function importPayload(payload, env) {
  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
  assert(supabaseUrl, 'Set SUPABASE_URL or VITE_SUPABASE_URL before importing.');
  assert(serviceRoleKey, 'Set SUPABASE_SERVICE_ROLE_KEY; the anon key cannot perform this import.');

  const response = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/rest/v1/rpc/import_book_content`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_payload: payload }),
  });
  const responseText = await response.text();
  if (!response.ok) {
    throw new Error(`Supabase import failed (${response.status}): ${responseText}`);
  }
  return responseText ? JSON.parse(responseText) : {};
}

async function main() {
  const args = process.argv.slice(2);
  assert(args.every((arg) => arg === '--commit' || arg === '--dry-run'), `Unknown argument(s): ${args.join(' ')}`);
  assert(!(args.includes('--commit') && args.includes('--dry-run')), 'Choose either --commit or --dry-run, not both.');

  const payload = buildPayload();
  const totals = payload.chapters.reduce(
    (result, chapter) => ({
      questions: result.questions + chapter.questions.length,
      flashcards: result.flashcards + chapter.flashcards.length,
    }),
    { questions: 0, flashcards: 0 }
  );
  console.log(
    `Validated "${payload.book.slug}": ${payload.chapters.length} chapters, ` +
    `${totals.questions} questions, ${totals.flashcards} flashcards.`
  );

  if (!args.includes('--commit')) {
    console.log('Dry run only. Use --commit after applying modeling/004_book_content_import.sql.');
    return;
  }

  const result = await importPayload(payload, loadLocalEnv());
  console.log(`Supabase import completed: ${JSON.stringify(result)}`);
}

main().catch((error) => {
  console.error(`[import-book-db ERROR] ${error.message}`);
  process.exitCode = 1;
});
