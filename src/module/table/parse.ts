import { cleanName, nameFromFile, parseResultText, textToEntry } from '../formatters';
import { addWeight, breakLines, hasWeights, rangeStringMap } from './lineManipulators';
import { hasDieNumber } from './stringInspectors';
import { BasicTable, FoundryTable, TableData, TableEntry } from './types';

export type { TableData, TableEntry, FoundryTable, BasicTable };

// ─── Type guards ─────────────────────────────────────────────────────────────

export function isFoundryTable(table: FoundryTable | BasicTable): table is FoundryTable {
  // A Foundry-style table has object results (with range), not plain strings.
  // formula may be absent and should be inferred.
  const results = (table as FoundryTable).results;
  return Array.isArray(results) && results.length > 0 && typeof results[0] === 'object';
}

export function isCSVTable(data: string): boolean {
  // parseFromCSV only splits on '|', so a comma alone (common in result
  // text) must not route the input there.
  const firstLine = data.split('\n')[0];
  return firstLine.includes('|');
}

export function isJSONTable(data: string): boolean {
  try {
    JSON.parse(data);
    return true;
  } catch {
    return false;
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function formulaFromEntries(entries: TableEntry[]): string {
  return `1d${entries[entries.length - 1].range[1]}`;
}

function wrapDescription(description: string): string {
  if (!description) return '';
  return `<p>${description.replace(/\n/g, '</p><p>').trim()}</p>`;
}

/**
 * Normalises a legacy "text" field (pre-v13) or a current "name"/"description"
 * pair into a TableEntry. Applies ### splitting when reading legacy text.
 */
function normaliseLegacyEntry(entry: {
  range: [number, number];
  text?: string;
  name?: string;
  description?: string;
}): TableEntry {
  if (entry.name !== undefined || entry.description !== undefined) {
    return {
      range: entry.range,
      name: entry.name ?? '',
      description: entry.description ?? '',
    };
  }
  const { name, description } = parseResultText(entry.text ?? '');
  return { range: entry.range, name, description };
}

// ─── JSON parsers ─────────────────────────────────────────────────────────────

export function parseFoundryJSON(table: FoundryTable): TableData {
  const results = table.results.map(normaliseLegacyEntry);
  const formula = table.formula ?? formulaFromEntries(results);
  return {
    name: table.name,
    formula,
    description: wrapDescription(table.description ?? ''),
    results,
  };
}

export function parseBasicJSON(table: BasicTable): TableData {
  const results = table.results.map(textToEntry);
  return {
    name: table.name,
    description: wrapDescription(table.description ?? ''),
    formula: formulaFromEntries(results),
    results,
  };
}

// ─── CSV parser ───────────────────────────────────────────────────────────────

/** Appends a line without its own range to the previous result's description. */
function appendToLast(acc: TableEntry[], line: string): void {
  const last = acc[acc.length - 1];
  if (!last) return;
  const text = line.trim();
  last.description = last.description ? `${last.description} ${text}` : text;
}

export function parseFromCSV(filename: string, lines: string[]): TableData {
  const results = lines.reduce<TableEntry[]>((acc, line) => {
    const separatorIndex = line.indexOf('|');
    if (separatorIndex < 0) {
      // No "range|" prefix: a wrapped line belonging to the previous result.
      appendToLast(acc, line);
      return acc;
    }
    const rangeStr = line.slice(0, separatorIndex);
    const { name, description } = parseResultText(line.slice(separatorIndex + 1));
    acc.push({ name, description, range: rangeStringMap(rangeStr) });
    return acc;
  }, []);
  return {
    name: nameFromFile(filename),
    description: '',
    formula: formulaFromEntries(results),
    results,
  };
}

// ─── TXT parser ───────────────────────────────────────────────────────────────

/** A formula line leads with the die ("d8 Device"); a result row like "0 Inflict +1d6" does not. */
const FORMULA_LINE_REGEX = /^[0-9]*d[0-9]{1,4}\b/;

const trimDieLine = (line: string): string => `1d${line.trim().split(' ')[0].replace('1d', '').replace('d', '')}`;

/** True when the first line of a file looks like a table title rather than a result row. */
function looksLikeTitleLine(line: string, followingLines: string[]): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (hasDieNumber(trimmed)) return true;
  if (trimmed.startsWith('###')) return false;
  if (hasWeights(trimmed)) return false;
  if (followingLines.some(hasWeights)) return true;
  return false;
}

export interface ParseFromTxtOptions {
  /** Used for file imports when the content has no title line. */
  fallbackName?: string;
}

const entryTxtReduce = (acc: TableEntry[], curr: string): TableEntry[] => {
  if (hasWeights(curr)) {
    // Split on any whitespace: text copied from PDFs often has a tab or a
    // non-breaking space between the range and the result.
    const trimmed = curr.trim();
    const rangeStr = trimmed.split(/\s/, 1)[0];
    const { name, description } = parseResultText(trimmed.slice(rangeStr.length));
    acc.push({ name, description, range: rangeStringMap(rangeStr) });
  } else {
    // A range on its own line ("1-50") starts with an empty description; don't prefix a space.
    appendToLast(acc, curr);
  }
  return acc;
};

export function parseFromTxt(input: string, options?: ParseFromTxtOptions): FoundryTable {
  const lines = breakLines(input);
  let rawName: string;

  if (
    options?.fallbackName &&
    lines.length > 0 &&
    !looksLikeTitleLine(lines[0], lines.slice(1))
  ) {
    rawName = options.fallbackName;
  } else {
    rawName = lines.shift() ?? 'Parsed Table';
  }
  let formula: string | undefined;

  if (hasDieNumber(rawName)) {
    const split = rawName.split(/(d[0-9]{1,4})/);
    formula = trimDieLine(split[1]);
    const beforeDie = split[0]?.trim() ?? '';
    const afterDie = split[2]?.trim() ?? '';
    rawName = beforeDie || afterDie;
  } else if (lines.length > 0 && FORMULA_LINE_REGEX.test(lines[0].trim())) {
    formula = trimDieLine(lines.shift() ?? '');
  }

  let tableDescription = '';
  if (lines.length > 0 && lines[0].startsWith('###')) {
    tableDescription = (lines.shift() ?? '').replace(/###/, '').trim().replace(/\\n/g, '</p><p>');
  }

  const numWeighted = lines.filter(hasWeights).length;
  let results: TableEntry[];

  if (numWeighted > 0) {
    const firstWeightIndex = lines.findIndex(hasWeights);
    results = lines.slice(firstWeightIndex).reduce(entryTxtReduce, []);
  } else {
    results = lines.map(textToEntry);
  }

  return {
    name: cleanName(rawName) || 'Parsed Table',
    formula: formula ?? formulaFromEntries(results),
    description: tableDescription,
    results,
  };
}

// ─── Reddit / weighted collection parsing ─────────────────────────────────────

/** A die at the start of a title line, e.g. "d12 The castle..." or "1d100 Odors". */
const LEADING_DIE_REGEX = /^\s*\d*d(\d{1,4})\b/;

/** Splits a collection before each line that starts with a die. */
const COLLECTION_SPLIT_REGEX = /\n(?=d\d{1,4}\b)/;

function formulaFromTitle(title: string): string | undefined {
  const match = title.match(LEADING_DIE_REGEX);
  return match ? `1d${match[1]}` : undefined;
}

/**
 * Builds a table from Reddit-style lines. If the first line has a range, every
 * line with a range starts a result and lines without one continue it.
 * Otherwise each line is its own result.
 */
function applyWeights(name: string, description: string, lines: string[], formula?: string): FoundryTable {
  const results: TableEntry[] = hasWeights(lines[0])
    ? lines.reduce<TableEntry[]>((acc, line) => {
        if (hasWeights(line)) acc.push(addWeight(line));
        else appendToLast(acc, line);
        return acc;
      }, [])
    : lines.map(textToEntry);
  return { name, description, formula: formula ?? formulaFromEntries(results), results };
}

function parseRedditName(raw: string): string {
  return raw.replace(LEADING_DIE_REGEX, '').trim();
}

function extractTableDescription(lines: string[]): string {
  if (lines.length > 0 && lines[0].startsWith('###')) {
    const raw = (lines.shift() ?? '').replace(/###/, '').trim();
    return `<p>${raw.replace(/\\n/g, '</p><p>')}</p>`;
  }
  return '';
}

export function parseWeightedTable(userInput: string): FoundryTable {
  const lines = breakLines(userInput).filter((l) => l !== '');
  let rawName = 'Parsed Table';
  if (!hasWeights(lines[0]) || hasDieNumber(lines[0])) {
    rawName = lines.shift() ?? 'Parsed Table';
  }
  const description = extractTableDescription(lines);
  return applyWeights(parseRedditName(rawName), description, lines, formulaFromTitle(rawName));
}

export interface TableCollection {
  name: string;
  collection: FoundryTable[];
}

function parseRedditTable(input: string): FoundryTable {
  const lines = breakLines(input).filter((l) => l !== '');
  const rawName = lines.shift() ?? 'No Name';
  const description = extractTableDescription(lines);
  if (lines.length === 0) throw new Error('No result lines found');
  return applyWeights(parseRedditName(rawName), description, lines, formulaFromTitle(rawName));
}

export function parseRedditCollection(userInput: string): TableCollection {
  // Split *before* each die line so the die stays with its table (the old split
  // consumed it, turning "d100" into "d10" plus a stray "0").
  const parts = userInput.split(COLLECTION_SPLIT_REGEX);
  const name = (parts.shift() ?? 'No Name').trim();
  return { name, collection: parts.map(parseRedditTable) };
}

export function isRedditTable(userInput: string): boolean {
  return /^d[0-9]{1,3}/.test(userInput.trim());
}

export function isRedditCollection(userInput: string): boolean {
  return userInput.split(COLLECTION_SPLIT_REGEX).length > 2;
}
