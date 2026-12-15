import { UserData } from '../importForm';
import { nameFromFile } from '../formatters';
import { t } from '../i18n';
import { Config } from '../settings';
import { breakLines } from './lineManipulators';
import {
  BasicTable,
  FoundryTable,
  isCSVTable,
  isFoundryTable,
  isJSONTable,
  isRedditCollection,
  isRedditTable,
  parseBasicJSON,
  parseFoundryJSON,
  parseFromCSV,
  parseFromTxt,
  parseRedditCollection,
  parseWeightedTable,
  TableCollection,
  TableData,
} from './parse';

export type TableParser = (input: string) => FoundryTable;

/** Outcome of importing one file. */
type FileResult = 'imported' | 'skipped';

interface ImportSummary {
  imported: number;
  skipped: number;
  failed: number;
}

const SUPPORTED_EXTENSIONS = ['json', 'csv', 'txt', ''];

// ─── Table creation ───────────────────────────────────────────────────────────

async function createTable(data: TableData, folderId?: string): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await RollTable.create({ ...(data as any), folder: folderId });
}

async function createTableFromJSON(tableJSON: FoundryTable | BasicTable, folderId?: string): Promise<void> {
  const parsed = isFoundryTable(tableJSON) ? parseFoundryJSON(tableJSON) : parseBasicJSON(tableJSON as BasicTable);
  await createTable(parsed, folderId);
}

// ─── Folder helpers ───────────────────────────────────────────────────────────

/**
 * Finds or creates a RollTable folder. If Foundry refuses to create it (for example because it
 * would exceed the maximum folder depth), the tables go into the parent folder instead of
 * aborting the whole import.
 */
async function getOrCreateFolder(name: string, parentId?: string): Promise<string | undefined> {
  const existing = (game as Game).folders?.find(
    (f) => f.type === 'RollTable' && f.name === name && (f.folder?.id ?? undefined) === parentId,
  );
  if (existing) return existing.id as string;
  try {
    const folder = await Folder.create({ name, type: 'RollTable', sorting: 'm', folder: parentId });
    return (folder?.id as string | undefined) ?? parentId;
  } catch (e) {
    console.warn(`roll-table-importer | Could not create folder "${name}"; using its parent folder instead.`, e);
    return parentId;
  }
}

/** The "Folder Depth" setting: how many levels of folders an import may create. */
function maxFolderDepth(): number {
  const depth = Number(Config._load().folderDepth);
  return Number.isFinite(depth) ? Math.max(0, Math.floor(depth)) : CONST.FOLDER_MAX_DEPTH;
}

/** Keeps only the first `maxDepth` folder levels; deeper files go into the deepest kept folder. */
export function limitFolderPath(parts: string[], maxDepth: number): string[] {
  return parts.filter((part) => part !== '').slice(0, Math.max(0, maxDepth));
}

/**
 * Ensures the folder path exists and returns the leaf folder id.
 * e.g. ["Locations", "Temples"] creates Locations → Temples.
 */
async function ensureFolderPath(parts: string[]): Promise<string | undefined> {
  let parentId: string | undefined;
  for (const part of parts) {
    parentId = await getOrCreateFolder(part, parentId);
  }
  return parentId;
}

// ─── JSON sanitization ────────────────────────────────────────────────────────

// Replaces raw control characters inside JSON string literals with their
// escape sequences. Handles backslash-escaped characters and unicode escapes
// so it doesn't corrupt already-valid content.
function sanitizeJSON(raw: string): string {
  let out = '';
  let inString = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inString) {
      if (ch === '\\') {
        out += ch + raw[++i]; // pass escaped pair through unchanged
      } else if (ch === '"') {
        inString = false;
        out += ch;
      } else {
        const code = ch.charCodeAt(0);
        if (code < 0x20) {
          // Escape raw control character
          out += '\\u' + code.toString(16).padStart(4, '0');
        } else {
          out += ch;
        }
      }
    } else {
      if (ch === '"') inString = true;
      out += ch;
    }
  }
  return out;
}

// ─── Route handlers ───────────────────────────────────────────────────────────

async function jsonRoute(data: string, folderId?: string): Promise<void> {
  const json = JSON.parse(sanitizeJSON(data)) as FoundryTable | BasicTable;
  await createTableFromJSON(json, folderId);
}

async function csvRoute(filename: string, data: string, folderId?: string): Promise<void> {
  const lines = breakLines(data);
  await createTable(parseFromCSV(filename, lines), folderId);
}

async function txtRoute(data: string, folderId?: string, fallbackName?: string): Promise<void> {
  await createTable(parseFoundryJSON(parseFromTxt(data, { fallbackName })), folderId);
}

async function redditCollectionRoute(input: string): Promise<number> {
  const parsed: TableCollection = parseRedditCollection(input);
  const folderId = await getOrCreateFolder(parsed.name);
  for (let i = 0; i < parsed.collection.length; i++) {
    await RollTable.create({ ...parsed.collection[i], folder: folderId, sort: i });
  }
  return parsed.collection.length;
}

// ─── Clipboard / paste input ─────────────────────────────────────────────────

/** Imports pasted text and returns the number of tables created. */
async function processText(input: string): Promise<number> {
  if (isJSONTable(input)) {
    await jsonRoute(input);
  } else if (isCSVTable(input)) {
    await csvRoute('CSV Imported Table', input);
  } else if (isRedditCollection(input)) {
    return redditCollectionRoute(input);
  } else if (isRedditTable(input)) {
    await createTable(parseWeightedTable(input));
  } else {
    await txtRoute(input);
  }
  return 1;
}

// ─── File / directory input ───────────────────────────────────────────────────

/**
 * Processes a single File object, placing the resulting table into the given folder.
 * The folder path mirrors the file's directory structure within the chosen root.
 */
function fileExtension(filename: string): string {
  const dotIndex = filename.lastIndexOf('.');
  return dotIndex >= 0 ? filename.slice(dotIndex + 1).toLowerCase() : '';
}

async function processFile(file: File, folderId?: string): Promise<FileResult> {
  const ext = fileExtension(file.name);
  if (!SUPPORTED_EXTENSIONS.includes(ext)) {
    console.warn(`roll-table-importer | Skipping unsupported file type: ${file.name}`);
    return 'skipped';
  }
  const text = await file.text();
  if (ext === 'json') await jsonRoute(text, folderId);
  else if (ext === 'csv') await csvRoute(file.name, text, folderId);
  else await txtRoute(text, folderId, nameFromFile(file.name));
  return 'imported';
}

/** Runs one file import, recording the outcome instead of letting one bad file stop the rest. */
async function track(summary: ImportSummary, label: string, run: () => Promise<FileResult>): Promise<void> {
  try {
    summary[await run()] += 1;
  } catch (e) {
    summary.failed += 1;
    console.error(`roll-table-importer | Failed to import ${label}:`, e);
  }
}

const emptySummary = (): ImportSummary => ({ imported: 0, skipped: 0, failed: 0 });

function notifySummary({ imported, skipped, failed }: ImportSummary): void {
  if (imported > 0) ui.notifications?.info(t('Notifications.Imported', { count: imported }));
  if (failed > 0) ui.notifications?.error(t('Notifications.FilesFailed', { count: failed }));
  if (imported === 0 && failed === 0) {
    ui.notifications?.warn(
      skipped > 0
        ? t('Notifications.NothingImportedSkipped', { count: skipped })
        : t('Notifications.NothingImportedNoFiles'),
    );
  }
}

/**
 * Processes a FileList from a directory picker (<input webkitdirectory>).
 * Mirrors the directory structure as Foundry RollTable folders.
 */
async function processDirectory(files: FileList, summary: ImportSummary): Promise<void> {
  const maxDepth = maxFolderDepth();
  // Group files by their (depth-limited) directory path
  const byFolder = new Map<string, { file: File; dirParts: string[] }[]>();

  for (const file of Array.from(files)) {
    // webkitRelativePath is "rootDir/subDir/file.ext"
    const allParts = file.webkitRelativePath.split('/');
    allParts.pop(); // remove filename, keep directory parts
    const parts = limitFolderPath(allParts, maxDepth);
    const key = parts.join('/');
    if (!byFolder.has(key)) byFolder.set(key, []);
    byFolder.get(key)?.push({ file, dirParts: parts });
  }

  // Cache folder IDs so we don't recreate them for each file
  const folderCache = new Map<string, string | undefined>();
  folderCache.set('', undefined);

  for (const [key, entries] of byFolder) {
    if (!folderCache.has(key)) {
      const folderId = await ensureFolderPath(entries[0].dirParts);
      folderCache.set(key, folderId);
    }
    const folderId = folderCache.get(key);
    for (const { file } of entries) {
      await track(summary, file.webkitRelativePath, () => processFile(file, folderId));
    }
  }
}

// ─── Main entry point ─────────────────────────────────────────────────────────

const basenameOf = (path: string): string => path.split('/').filter(Boolean).pop() ?? path;

async function fetchAndRoute(path: string, folderId?: string): Promise<FileResult> {
  const basename = basenameOf(path);
  const ext = fileExtension(basename);
  if (!SUPPORTED_EXTENSIONS.includes(ext)) {
    console.warn(`roll-table-importer | Skipping unsupported file type: ${path}`);
    return 'skipped';
  }
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not fetch: ${path}`);
  const text = await response.text();
  if (ext === 'json') await jsonRoute(text, folderId);
  else if (ext === 'csv') await csvRoute(basename, text, folderId);
  else await txtRoute(text, folderId, nameFromFile(basename));
  return 'imported';
}

async function processFoundryDirectory(dirPath: string, summary: ImportSummary): Promise<void> {
  const maxDepth = maxFolderDepth();
  // Use Foundry's FilePicker API to list files in the directory recursively.
  // `depth` is the folder level this directory maps to; below the limit, files share the deepest folder.
  const browse = async (path: string, parentId: string | undefined, depth: number) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await (foundry as any).applications.apps.FilePicker.implementation.browse('data', path);
    const folderId = depth <= maxDepth ? await getOrCreateFolder(basenameOf(path), parentId) : parentId;
    for (const file of result.files as string[]) {
      if (!SUPPORTED_EXTENSIONS.includes(fileExtension(basenameOf(file)))) continue;
      await track(summary, file, () => fetchAndRoute(file, folderId));
    }
    for (const subDir of result.dirs as string[]) {
      await browse(subDir, folderId, depth + 1);
    }
  };
  await browse(dirPath.replace(/\/+$/, ''), undefined, 1);
}

export async function processTableJSON({
  clipboardInput,
  foundryFile,
  foundryDirectory,
  directoryFiles,
  selectedFiles,
}: UserData): Promise<void> {
  if (clipboardInput?.trim()) {
    try {
      const count = await processText(clipboardInput);
      ui.notifications?.info(t('Notifications.Imported', { count }));
    } catch (e) {
      console.error(`roll-table-importer | Error parsing pasted text:`, e);
      ui.notifications?.error(t('Notifications.ParseFailed'));
    }
    return;
  }

  const summary = emptySummary();
  try {
    if (foundryFile?.trim()) {
      await track(summary, foundryFile, () => fetchAndRoute(foundryFile));
    } else if (foundryDirectory?.trim()) {
      await processFoundryDirectory(foundryDirectory, summary);
    } else if (directoryFiles && directoryFiles.length > 0) {
      await processDirectory(directoryFiles, summary);
    } else if (selectedFiles && selectedFiles.length > 0) {
      for (const file of Array.from(selectedFiles)) {
        await track(summary, file.name, () => processFile(file));
      }
    } else {
      return;
    }
  } catch (e) {
    // Listing a directory or creating its folders failed before any per-file handling.
    console.error(`roll-table-importer | Import failed:`, e);
    ui.notifications?.error(t('Notifications.ImportFailed'));
    return;
  }
  notifySummary(summary);
}
