// The letters on answer choices (pack.yaml `choiceLetters`). One set, or several that take turns by the question's
// place in its round or test section: with ["ABCDE", "JKLMN"] the 1st question reads A–E, the 2nd J–N, and so on. A
// question with n choices uses the first n letters of its set.
import { config } from '../pack';

const SETS: string[] = config.choiceLetters?.length ? config.choiceLetters : ['ABCDEF'];

/** The letter set for the question at `pos` (0-based place in its round or section). */
export const lettersAt = (pos = 0) => SETS[((pos % SETS.length) + SETS.length) % SETS.length];
/** The letter of choice k for the question at `pos`. */
export const letterOf = (k: number, pos = 0) => lettersAt(pos)[k] ?? String(k + 1);
