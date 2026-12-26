import type { Level, Unit } from './types';
import { unit1, unit2, unit3, unit4 } from './units-01-04';
import { unit5, unit6, unit7, unit8, unit9 } from './units-05-09';
import { unit10, unit11, unit12, unit13 } from './units-10-13';
import { unit14, unit15, unit16, unit17 } from './units-14-17';

export const UNITS: Unit[] = [
  unit1, unit2, unit3, unit4, unit5, unit6, unit7, unit8, unit9,
  unit10, unit11, unit12, unit13, unit14, unit15, unit16, unit17,
];
export const LEVELS: Level[] = UNITS.flatMap((u) => u.levels);
export const levelById = (id: string) => LEVELS.find((l) => l.id === id);
