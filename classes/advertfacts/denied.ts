// The denial test of classes/terrenos/text.ts, kept inside the line: sellers write lists, and the
// "no" of "Permuta: no" says nothing of the line below it.
import { denied as deniedBefore } from "../terrenos/text";

export const lineBefore = (text: string, index: number): string => text.slice(text.lastIndexOf("\n", index - 1) + 1, index);

export function denied(text: string, index: number): boolean {
  const before = lineBefore(text, index);
  return deniedBefore(before, before.length);
}

/** The text says it at least once without denying it. */
export const states = (text: string, pattern: RegExp): boolean =>
  [...text.matchAll(pattern)].some(match => !denied(text, match.index!));
