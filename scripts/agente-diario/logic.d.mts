export interface Check {
  name: string;
  conclusion?: string | null;
  status?: string | null;
}

export interface PullRequest {
  state: string;
  isDraft: boolean;
  mergeable: string;
  createdAt: string;
  statusCheckRollup: Check[] | null;
}

export interface Decision {
  action: "merged" | "closed" | "ready" | "fix" | "retrigger" | "wait";
  reason?: string;
}

export const BRANCH_PREFIX: string;
export const PROTECTED_PATHS: string[];
export function failingChecks(checks: Check[] | null): string[];
export function decide(pr: PullRequest, now?: number): Decision;
export function protectedTouched(files: string[]): string[];
export function parsePr(text: string): { title: string; body: string; routes: string[]; replaces: number[] };
export function isTransientNetwork(text: string | null | undefined): boolean;
export function branchFor(mode: string, day: string): string;
export const MODES: string[];
export function missingModes(history: string, day: string): string[];
export function dueErrand(files: string[], day: string): string | undefined;
