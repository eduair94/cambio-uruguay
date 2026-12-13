import { createHash } from 'node:crypto';
import { constants, createReadStream } from 'node:fs';
import { type FileHandle, lstat, mkdir, open, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** A transfer failure may keep the last compatible aggregate. Content errors must still fail the job. */
export class CrimeDownloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CrimeDownloadError';
  }
}

class SourceTooLarge extends Error {}

export async function* responseChunks(response: Response, maximumBytes: number): AsyncGenerator<Uint8Array> {
  const length = response.headers.get('content-length');
  if (!response.body) throw new Error('Official source body unavailable');
  const reader = response.body.getReader();
  let bytes = 0;
  try {
    if (length && (!/^\d+$/.test(length) || Number(length) > maximumBytes)) throw new Error('Official source exceeds byte limit');
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maximumBytes) throw new SourceTooLarge('Official source exceeds byte limit');
      yield value;
    }
    if (length && bytes !== Number(length)) throw new Error('Official source truncated');
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

const strongTag = (tag: unknown): tag is string =>
  typeof tag === 'string' && /^"[!#-~]{1,256}"$/.test(tag);
const prefixPath = (directory: string) => join(directory, 'otros-delitos.csv.part');

/** One private prefix and one small checkpoint per worker directory. Never touch <id>.csv. */
export async function discardCrimePrefix(directory: string) {
  const path = prefixPath(directory);
  await unlink(path + '.json').catch(() => {});
  await unlink(path).catch(() => {});
}

async function readPrefix(path: string, version: string, size: number) {
  try {
    const info = await lstat(path + '.json');
    if (!info.isFile() || info.size > 1024) return null;
    const saved = JSON.parse(await readFile(path + '.json', 'utf8'));
    const file = await lstat(path);
    if (!file.isFile() || file.nlink !== 1 || !file.size || file.size >= size || file.size !== saved.offset
      || saved.version !== version || saved.size !== size || !strongTag(saved.etag)) return null;
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(path)) hash.update(chunk);
    if (hash.copy().digest('hex') !== saved.digest) return null;
    return { offset: file.size, etag: saved.etag as string, hash };
  } catch {
    // Absent, torn or unreadable checkpoint: start with a normal full request.
    return null;
  }
}

interface CrimeTransfer {
  url: string;
  size: number;
  /** Includes the catalog resource id, last modification, size and reporting period. */
  version: string;
  directory?: string;
  request: (headers: Record<string, string>) => Promise<Response>;
}

/**
 * One GET per run. With a strong validator, save the bytes on disk before parsing:
 * a cut can be in the middle of a UTF-8 character or quoted row. Only replay a
 * complete file, so a long download never has to reparse its prefix every day.
 */
export async function* downloadCrimeCsv({ url, size, version, directory, request }: CrimeTransfer): AsyncGenerator<Uint8Array> {
  const path = directory && prefixPath(directory);
  const identity = createHash('sha256').update(JSON.stringify([url, version])).digest('hex');
  const prefix = path ? await readPrefix(path, identity, size) : null;
  if (directory && !prefix) await discardCrimePrefix(directory);

  const headers: Record<string, string> = { Accept: 'text/csv', 'Accept-Encoding': 'identity' };
  if (prefix) {
    headers.Range = `bytes=${prefix.offset}-`;
    headers['If-Range'] = prefix.etag;
  }
  const response = await request(headers).catch(() => { throw new CrimeDownloadError('Official crime CSV unavailable'); });
  const etag = response.headers.get('etag');
  const range = response.headers.get('content-range');
  const length = response.headers.get('content-length');
  const encoding = response.headers.get('content-encoding');
  const partial = response.status === 206;
  if (response.status !== 200 && !partial) {
    if (directory && response.status === 416) await discardCrimePrefix(directory);
    throw new CrimeDownloadError('Official crime CSV unavailable');
  }
  // A full 200 after If-Range is the replacement, never a continuation.
  if (directory && prefix && !partial) await discardCrimePrefix(directory);
  const offset = partial && prefix ? prefix.offset : 0;
  const validRange = partial
    ? prefix && etag === prefix.etag && range === `bytes ${offset}-${size - 1}/${size}`
    : range === null;
  if (!validRange || (encoding && encoding !== 'identity') || (length !== null && length !== String(size - offset))) {
    if (directory) await discardCrimePrefix(directory);
    throw new CrimeDownloadError('Official crime CSV does not match metadata size or range');
  }

  let output: FileHandle | undefined;
  if (path && strongTag(etag)) {
    try {
      await mkdir(directory!, { recursive: true, mode: 0o700 });
      output = await open(path, offset ? constants.O_WRONLY | constants.O_APPEND | constants.O_NOFOLLOW : 'wx', 0o600);
    } catch {
      // Without a writable cache a full response can still be consumed directly.
      if (offset) throw new CrimeDownloadError('Official crime CSV could not be resumed');
    }
  }
  const hash = offset ? prefix!.hash : createHash('sha256');
  let received = offset;
  try {
    for await (const chunk of responseChunks(response, size - offset)) {
      if (output) {
        await output.writeFile(chunk);
        hash.update(chunk);
      } else yield chunk;
      received += chunk.byteLength;
    }
    if (received !== size) throw new CrimeDownloadError('Official crime CSV does not match metadata size');
  } catch (error) {
    // Only completed writes count. A crash during this write leaves a checkpoint
    // that readPrefix rejects on the next run.
    if (output && !(error instanceof SourceTooLarge) && received > offset && received < size) {
      const state = { version: identity, size, etag, offset: received, digest: hash.digest('hex') };
      await unlink(path + '.json').catch(() => {});
      await writeFile(path + '.json', JSON.stringify(state), { flag: 'wx', mode: 0o600 }).catch(() => {});
    }
    if (error instanceof CrimeDownloadError) throw error;
    throw new CrimeDownloadError('Official crime CSV download failed');
  } finally {
    await output?.close();
  }
  if (!output) return;
  try {
    yield* createReadStream(path, { highWaterMark: 1024 * 1024 });
  } finally {
    await discardCrimePrefix(directory!);
  }
}
