import { parseResultText } from '../formatters';
import { TableEntry } from './types';

export const WEIGHT_RANGE_REGEX = /^[0-9]{1,3}-[0-9]{1,3}./;
export const WEIGHT_REGEX = /^[0-9]{1,3}./;

export function hasWeightsRange(item: string) {
  return WEIGHT_RANGE_REGEX.test(item.trim());
}

export function hasWeights(item: string): boolean {
  return WEIGHT_REGEX.test(item.trim());
}

export const breakLines = (data: string): string[] => data.split('\n').filter((line) => line !== '');

/** "00" is the d100 convention for 100; a lone "0" is a real zero roll (e.g. a modified d6 table). */
const rangeBound = (part: string): number => (part.trim().replace(/\D+$/, '') === '00' ? 100 : Number(part));

export const rangeStringMap = (current: string): [number, number] => {
  let start: number, end: number;
  const dash = ['–', '-'].find((d) => current.includes(d));
  if (dash) {
    const [first, last] = current.split(dash);
    start = Number(first);
    end = rangeBound(last);
  } else if (/^\d+\+$/.test(current.trim())) {
    // Open-ended "N+" row, e.g. "32+".
    start = end = parseInt(current, 10);
  } else {
    start = end = rangeBound(current);
  }
  return [start, end];
};

export function addWeight(line: string): TableEntry {
  const regex = hasWeightsRange(line) ? WEIGHT_RANGE_REGEX : WEIGHT_REGEX;
  const matches = line.trim().match(regex);
  if (!matches) throw new Error(`Invalid weighted line: ${line}`);
  const text = line.replace(regex, '').trim();
  const { name, description } = parseResultText(text);
  return { name, description, range: rangeStringMap(matches[0]) };
}
