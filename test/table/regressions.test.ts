import { cleanName, nameFromFile } from '../../src/module/formatters';
import { hasInput } from '../../src/module/importForm';
import { limitFolderPath } from '../../src/module/table/process';
import { parseFromCSV, parseRedditCollection, parseWeightedTable } from '../../src/module/table/parse';

describe('pasted die tables (parseWeightedTable)', () => {
  it('uses the die from the title, not the number of entries', () => {
    const table = parseWeightedTable('d12 Things\none\ntwo\nthree\nfour\nfive\nsix\nseven\neight\nnine\nten');
    expect(table.formula).toBe('1d12');
    expect(table.results).toHaveLength(10);
  });

  it('joins a wrapped line onto the result above instead of failing', () => {
    const table = parseWeightedTable('d100 Places\n1-50 A long result that\ncontinues here\n51-100 Short');
    expect(table.results).toEqual([
      { name: '', description: 'A long result that continues here', range: [1, 50] },
      { name: '', description: 'Short', range: [51, 100] },
    ]);
  });

  it('keeps numbers that are part of the table name', () => {
    expect(parseWeightedTable('d6 Top 10 Taverns\nOne\nTwo').name).toBe('Top 10 Taverns');
  });
});

describe('pasted collections (parseRedditCollection)', () => {
  const collection = [
    'Random Dungeons',
    '',
    'd12 The place is occupied by...',
    'Outlaw',
    'Lord',
    '',
    'd100 This place is located...',
    '1-8 Beneath a cold mountain.',
    '9-100 Elsewhere.',
  ].join('\n');

  it('keeps each table’s stated die, including d100', () => {
    const parsed = parseRedditCollection(collection);
    expect(parsed.name).toBe('Random Dungeons');
    expect(parsed.collection.map((t) => [t.name, t.formula])).toEqual([
      ['The place is occupied by...', '1d12'],
      ['This place is located...', '1d100'],
    ]);
  });
});

describe('CSV', () => {
  it('treats a line without "|" as a continuation, not a NaN range', () => {
    const table = parseFromCSV('goods.csv', ['01-04|Backpacks or', 'sacks', '05-06|Baskets']);
    expect(table.formula).toBe('1d6');
    expect(table.results).toEqual([
      { name: '', description: 'Backpacks or sacks', range: [1, 4] },
      { name: '', description: 'Baskets', range: [5, 6] },
    ]);
  });
});

describe('table names', () => {
  it.each([
    ['test table', 'Test Table'],
    ['goods_list', 'Goods List'],
    ['NPC Names', 'NPC Names'],
    ['Crit Table, 0-Level Characters', 'Crit Table, 0-Level Characters'],
  ])('cleanName(%j) is %j', (input, expected) => {
    expect(cleanName(input)).toBe(expected);
  });

  it('decodes URL escapes in Foundry server paths', () => {
    expect(nameFromFile('worlds/w/tables/Bob%27s%20Tavern.txt')).toBe("Bob's Tavern");
    expect(nameFromFile('worlds/w/tables/100%.txt')).toBe('100%');
  });
});

describe('folder depth (limitFolderPath)', () => {
  it('keeps at most the configured number of folder levels', () => {
    expect(limitFolderPath(['Tables', 'Places', 'Cities', 'Taverns', 'Rooms'], 4)).toEqual([
      'Tables',
      'Places',
      'Cities',
      'Taverns',
    ]);
    expect(limitFolderPath(['Tables', 'Places'], 4)).toEqual(['Tables', 'Places']);
  });

  it('creates no folders when the depth is 0, and ignores empty path segments', () => {
    expect(limitFolderPath(['Tables', 'Places'], 0)).toEqual([]);
    expect(limitFolderPath(['Tables', '', 'Places'], 4)).toEqual(['Tables', 'Places']);
  });
});

describe('import dialog input check (hasInput)', () => {
  it('is false when nothing was pasted or chosen', () => {
    expect(hasInput({ clipboardInput: '   ' })).toBe(false);
    expect(hasInput({})).toBe(false);
  });

  it('is true for pasted text or a chosen file or directory', () => {
    expect(hasInput({ clipboardInput: 'd6 Table' })).toBe(true);
    expect(hasInput({ foundryDirectory: 'worlds/w/tables' })).toBe(true);
    expect(hasInput({ selectedFiles: { length: 1 } as FileList })).toBe(true);
  });
});
