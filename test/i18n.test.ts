import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const en = JSON.parse(readFileSync(path.join(root, 'src/lang/en.json'), 'utf8'));

/** Every leaf key in en.json, e.g. "roll-table-importer.Dialog.Title". */
function leafKeys(node: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(node).flatMap(([key, value]) => {
    const full = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'object' && value !== null ? leafKeys(value as Record<string, unknown>, full) : [full];
  });
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    return statSync(file).isDirectory() ? sourceFiles(file) : /\.(ts|hbs)$/.test(name) ? [file] : [];
  });
}

/** Keys used in code via t('...') / i18nKey('...') and in templates via {{localize "..."}}. */
function usedKeys(): Set<string> {
  const used = new Set<string>();
  for (const file of sourceFiles(path.join(root, 'src'))) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/\b(?:t|i18nKey)\(\s*'([^']+)'/g)) used.add(`roll-table-importer.${m[1]}`);
    for (const m of text.matchAll(/localize\s+["'](roll-table-importer\.[^"']+)["']/g)) used.add(m[1]);
  }
  return used;
}

describe('lang/en.json', () => {
  const defined = new Set(leafKeys(en));
  const used = usedKeys();

  it('finds the keys used in the code and templates', () => {
    expect(used.size).toBeGreaterThan(20);
  });

  it('defines every key the code and templates use', () => {
    expect([...used].filter((key) => !defined.has(key))).toEqual([]);
  });

  it('has no unused keys', () => {
    expect([...defined].filter((key) => !used.has(key))).toEqual([]);
  });

  it('has no empty strings', () => {
    expect(leafKeys(en).filter((key) => !key.split('.').reduce((node, part) => node[part], en))).toEqual([]);
  });
});
