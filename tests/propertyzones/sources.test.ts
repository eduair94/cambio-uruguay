import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { aggregateCrimeCsv, crimeCsvRows, crimeReportingPeriod } from '../../classes/propertyzones/sources/crime';
import { loadOfficialPropertyZoneGeometry, officialCrimeNeighborhoodCodes } from '../../classes/propertyzones/sources/geometry';
import { CRIME_CSV_URL, CRIME_METADATA_URL, CRIME_RESOURCE_ID, CRIME_RESOURCE_NAME, CrimeDownloadError, findCrimeResource, loadPropertyZoneSources } from '../../classes/propertyzones/sources';

// Keep fixtures compatible with the backend's TypeScript 4.9 DOM declarations.
const jsonResponse = (value: unknown) => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
const NOW = new Date('2026-09-08T12:00:00Z');
const PERIOD = { periodFrom: '2025-07-01', periodTo: '2026-06-30' };
const HEADER = 'ID_EVENTO;DELITO;VICT_RAP;VICT_HUR;TENTATIVA;FECHA;AÑO;MES;SEMESTRE;TRIMESTRE;DIA_SEMANA;HORA;DEPTO;JURISDICCION;BARRIO_MONTEVIDEO';
const MONTHS = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SETIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
const zones = loadOfficialPropertyZoneGeometry(NOW).zones;
const row = (index: number, overrides: Record<number, string> = {}) => {
  const date = new Date(Date.UTC(2025, 6 + index % 12, 1));
  const cells = [`synthetic${index}`, 'HURTO', 'UNNEEDED_VICTIM_CATEGORY', 'PRIVATE_FIELD', 'NO',
    `01.${String(date.getUTCMonth() + 1).padStart(2, '0')}.${date.getUTCFullYear()}`,
    String(date.getUTCFullYear()), MONTHS[date.getUTCMonth()], '1', '1', 'LUNES', 'NO CORRESPONDE', 'MONTEVIDEO', '1', 'CORDON'];
  for (const [key, value] of Object.entries(overrides)) cells[Number(key)] = value;
  return cells.join(';');
};
const csv = (count = 12, overrides: Record<number, string> = {}) => `${HEADER}\r\n${Array.from({ length: count }, (_, index) => row(index, overrides)).join('\r\n')}\r\n`;
async function* chunks(value: string | Uint8Array, size = 31) {
  const bytes = typeof value === 'string' ? Buffer.from(value) : value;
  for (let index = 0; index < bytes.length; index += size) yield bytes.subarray(index, index + size);
}
const aggregate = (input: string) => aggregateCrimeCsv(chunks(input), zones, PERIOD, { minimumEvents: 1 });
const metadata = (size: number, override: Record<string, unknown> = {}) => ({
  success: true,
  result: {
    id: '999f2edc-5ef5-4d41-bed7-824a5635ea8d', license_id: 'odc-uy',
    resources: [{ id: CRIME_RESOURCE_ID, name: CRIME_RESOURCE_NAME, state: 'active', format: 'CSV', url: CRIME_CSV_URL, size,
      temporal_coverage: '2013-01 – 2026-06', last_modified: '2026-07-24T13:44:16.419527', datastore_active: true, ...override }],
  },
});
function fixtureFetcher(input = csv(1200), override: Record<string, unknown> = {}) {
  return vi.fn(async (url: string | URL | Request) => {
    if (url === CRIME_METADATA_URL) return jsonResponse(metadata(Buffer.byteLength(input), override));
    if (url === CRIME_CSV_URL) return new Response(input, { headers: { 'content-length': String(Buffer.byteLength(input)) } });
    throw new Error('Unexpected URL');
  });
}

describe('finding the crime CSV in the catalog', () => {
  const resource = (id: string, file = 'otros-delitos.csv', extra: Record<string, unknown> = {}) => ({
    id, name: CRIME_RESOURCE_NAME, state: 'active', format: 'CSV',
    url: `https://catalogodatos.gub.uy/dataset/999f2edc-5ef5-4d41-bed7-824a5635ea8d/resource/${id}/download/${file}`, ...extra,
  });
  const OLD = 'c8c4cc18-57cf-448b-9c68-901b3752fc11';
  it('follows a re-upload under a new id (2026-10-20: c8c4cc18 → 4d76b716, otros-delitos-2.csv)', () => {
    expect(findCrimeResource([resource(OLD)])?.id).toBe(OLD);
    expect(findCrimeResource([{ id: 'x', name: 'Homicidios dolosos consumados', format: 'CSV' }, resource(CRIME_RESOURCE_ID, 'otros-delitos-2.csv')])?.id)
      .toBe(CRIME_RESOURCE_ID);
  });
  it('abstains when ambiguous, inactive, not CSV, or downloaded from elsewhere', () => {
    expect(findCrimeResource([resource(OLD), resource(CRIME_RESOURCE_ID, 'otros-delitos-2.csv')])).toBeNull();
    expect(findCrimeResource([resource(CRIME_RESOURCE_ID, 'otros-delitos.csv', { state: 'deleted' })])).toBeNull();
    expect(findCrimeResource([resource(CRIME_RESOURCE_ID, 'otros-delitos.csv', { format: 'XLSX' })])).toBeNull();
    // The id in the URL must be the resource's own, and the path this dataset's.
    expect(findCrimeResource([{ ...resource(CRIME_RESOURCE_ID), id: OLD }])).toBeNull();
    expect(findCrimeResource([{ ...resource(CRIME_RESOURCE_ID), url: `https://example.com/resource/${CRIME_RESOURCE_ID}/download/otros-delitos.csv` }])).toBeNull();
    expect(findCrimeResource([])).toBeNull();
  });
});

describe('official INE 2011 neighborhood geometry', () => {
  it('contains exactly the 62 native codes, not the different 63-area cadastral map', () => {
    expect(zones.map(zone => Number(zone.officialCode))).toEqual(Array.from({ length: 62 }, (_, index) => index + 1));
    expect(zones.find(zone => zone.officialCode === '4')?.name).toBe('Cordon');
    expect(zones.every(zone => zone.id === `uy-mo-barrio-${zone.officialCode}` && zone.department === 'Montevideo')).toBe(true);
    expect(zones.some(zone => /puerto/i.test(zone.name))).toBe(false);
  });
  it('contains finite WGS84 closed polygon rings with the source vertices retained', () => {
    let vertices = 0;
    for (const zone of zones) {
      const polygons = zone.geometry.type === 'Polygon' ? [zone.geometry.coordinates] : zone.geometry.coordinates;
      for (const polygon of polygons) for (const ring of polygon) {
        expect(ring.length).toBeGreaterThanOrEqual(4);
        expect(ring.at(-1)).toEqual(ring[0]);
        for (const [lng, lat] of ring) {
          expect(lng).toBeGreaterThan(-56.6); expect(lng).toBeLessThan(-55.9);
          expect(lat).toBeGreaterThan(-35); expect(lat).toBeLessThan(-34.6);
          vertices++;
        }
      }
    }
    expect(vertices).toBeGreaterThan(30_000);
  });
  it('has reproducible source hashes and only exact published labels/one documented DBF expansion', () => {
    const pinned = JSON.parse(readFileSync('classes/propertyzones/sources/ine2011.json', 'utf8'));
    expect(pinned.archiveSha256).toBe('e4cc9f5abc5baee44c43fa54077d540241457186fdbb19a02a93149d403c51c6');
    const codes = officialCrimeNeighborhoodCodes(zones);
    expect(codes.get('CORDON')).toBe('4');
    expect(codes.get('VILLA GARCIA MANGA RURAL')).toBe('61');
    expect(codes.get('PUNTA CARRETAS POCITOS')).toBeUndefined();
    expect(codes.get('MANGA RURAL')).toBeUndefined();
  });
});

describe('crime temporal coverage', () => {
  it('derives July through June from publisher metadata, not the download date', () => {
    expect(crimeReportingPeriod('2013-01 – 2026-06', NOW)).toEqual(PERIOD);
  });
  it.each(['2013-01 – 2026-09', '2026-01 – 2026-06', '2013-00 – 2026-06', '2013-01 – 2026-13', 'hoy', '2026-06'])('rejects incomplete or malformed coverage %s', value => {
    expect(() => crimeReportingPeriod(value, NOW)).toThrow();
  });
});

describe('bounded crime CSV streaming', () => {
  it('handles a BOM, CRLF, UTF-8 characters and quoted delimiters/newlines across single-byte chunks', async () => {
    const rows = [];
    for await (const value of crimeCsvRows(chunks('\ufeffone;"Peñarol; \"\"calle\"\"\ncontinuación"\r\ntwo;three', 1))) rows.push(value);
    expect(rows).toEqual([['one', 'Peñarol; "calle"\ncontinuación'], ['two', 'three']]);
  });
  it.each(['a;"unterminated', 'a;bad"quote', 'a;"closed"bad'])('rejects malformed CSV quoting', async value => {
    await expect((async () => { for await (const _ of crimeCsvRows(chunks(value))) { /* consume */ } })()).rejects.toThrow();
  });
  it('rejects a malformed UTF-8 stream, an oversized row and a stream over the byte budget', async () => {
    const consume = async (input: Uint8Array | string, max?: number) => { for await (const _ of crimeCsvRows(chunks(input), max)) { /* consume */ } };
    await expect(consume(Uint8Array.from([0xc3, 0x28]))).rejects.toThrow();
    await expect(consume('x'.repeat(32769))).rejects.toThrow(/row/);
    await expect(consume('a;b\n', 3)).rejects.toThrow(/byte/);
  });
});

describe('registered events, not victims or neighborhood risk', () => {
  it('counts each event once, keeps attempts, and returns only aggregate fields', async () => {
    const result = await aggregate(csv(12, { 1: 'RAPIÑA', 4: 'SI' }));
    expect(result.countsByOfficialCode['4']).toEqual({ total: 12, byOffense: { hurto: 0, rapina: 12, lesiones: 0, 'violencia-domestica': 0, abigeato: 0 } });
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain('PRIVATE_FIELD');
    expect(serialized).not.toContain('synthetic');
    expect(serialized).not.toContain('VICT_');
  });
  it('keeps national department counts separate and never invents neighborhoods outside Montevideo', async () => {
    const result = await aggregate(`${csv()}${row(100, { 12: 'CANELONES', 14: 'CORDON' })}\n`);
    expect(result.countsByDepartment.Canelones.total).toBe(1);
    expect(result.countsByOfficialCode['4'].total).toBe(12);
  });
  it('keeps unclassified events visible without assigning their count to any neighborhood', async () => {
    const result = await aggregate(`${csv()}${row(100, { 14: 'SIN CLASIFICAR' })}\n`);
    expect(result.unassignedCount).toBe(1);
    expect(result.countsByDepartment.Montevideo.total).toBe(13);
    expect(result.countsByOfficialCode['4'].total).toBe(12);
  });
  it('abstains on excessive unmatched geography, unknown offenses, missing months, invalid dates and duplicates', async () => {
    for (const value of [csv(12, { 14: 'UNKNOWN' }), csv(12, { 1: 'HOMICIDIO' }), csv(11), csv(12, { 5: '31.02.2026' }), `${csv()}${row(0)}\n`]) await expect(aggregate(value)).rejects.toThrow();
  });
  it('filters by occurrence date and does not move old incidents into the current reporting window', async () => {
    const result = await aggregate(`${csv()}${row(100, { 5: '30.06.2025', 6: '2025', 7: 'JUNIO' })}\n`);
    expect(result.diagnostics.scannedRows).toBe(13);
    expect(result.diagnostics.includedEvents).toBe(12);
  });
  it('rejects malformed headers instead of consuming the broken CKAN DataStore structure', async () => {
    await expect(aggregate('ID_EVENTO;DELITO\n1;1\n')).rejects.toThrow(/header/);
  });
});

describe('offline metadata-versioned source loader', () => {
  it('loads the whole native CSV once and reuses validated aggregates while the resource version is unchanged', async () => {
    const fetcher = fixtureFetcher();
    const first = await loadPropertyZoneSources({ now: NOW, fetchImpl: fetcher as typeof fetch });
    expect(first.crime.countsByOfficialCode['4'].total).toBe(1200);
    expect(first.crime.includesAttempts).toBe(true);
    expect(fetcher.mock.calls.map(call => call[0])).toEqual([CRIME_METADATA_URL, CRIME_CSV_URL]);
    fetcher.mockClear();
    const second = await loadPropertyZoneSources({ now: NOW, fetchImpl: fetcher as typeof fetch, previous: first });
    expect(second).toEqual(first);
    expect(fetcher.mock.calls.map(call => call[0])).toEqual([CRIME_METADATA_URL]);
  });
  it('falls back one month when the catalog declares a month the file does not have yet', async () => {
    // The 2026-10-20 upload declares "2013-01 – 2026-10"; its last event is from 2026-09.
    const input = csv(1200); // events July 2025 .. June 2026
    const declaredAhead = fixtureFetcher(input, { temporal_coverage: '2013-01 – 2026-07' });
    const loaded = await loadPropertyZoneSources({ now: NOW, fetchImpl: declaredAhead as typeof fetch });
    expect({ from: loaded.crime.periodFrom, to: loaded.crime.periodTo, asOf: loaded.crime.source.dataAsOf }).toEqual(
      { from: '2025-07-01', to: '2026-06-30', asOf: '2026-06-30' });
    expect(loaded.crime.countsByOfficialCode['4'].total).toBe(1200);
    // The fallback window is cached like the declared one.
    const again = fixtureFetcher(input, { temporal_coverage: '2013-01 – 2026-07' });
    expect(await loadPropertyZoneSources({ now: NOW, fetchImpl: again as typeof fetch, previous: loaded })).toEqual(loaded);
    expect(again.mock.calls.map(call => call[0])).toEqual([CRIME_METADATA_URL]);
    // Two months ahead is not a lag the import absorbs: it still refuses.
    const twoAhead = fixtureFetcher(input, { temporal_coverage: '2013-01 – 2026-08' });
    await expect(loadPropertyZoneSources({ now: NOW, fetchImpl: twoAhead as typeof fetch })).rejects.toThrow(/Incomplete crime aggregation/);
  });
  it('imports a CSV copied to disk when its size is exactly the catalog\'s, without downloading it', async () => {
    // 2026-11-22: the catalog serves the VPS at ~80 KB/s and cuts the connection; the file is
    // downloaded in Uruguay and copied to <dir>/<resource id>.csv.
    const dir = mkdtempSync(join(tmpdir(), 'crime-csv-'));
    try {
      const input = csv(1200);
      writeFileSync(join(dir, `${CRIME_RESOURCE_ID}.csv`), input);
      const fetcher = fixtureFetcher(input);
      const fromDisk = await loadPropertyZoneSources({ now: NOW, fetchImpl: fetcher as typeof fetch, localDir: dir });
      expect(fetcher.mock.calls.map(call => call[0])).toEqual([CRIME_METADATA_URL]);
      const downloaded = await loadPropertyZoneSources({ now: NOW, fetchImpl: fixtureFetcher(input) as typeof fetch });
      expect(fromDisk.crime).toEqual({ ...downloaded.crime, source: { ...downloaded.crime.source, fetchedAt: fromDisk.crime.source.fetchedAt } });
      // A file of another size is not the resource the catalog describes: it downloads instead.
      writeFileSync(join(dir, `${CRIME_RESOURCE_ID}.csv`), input.slice(0, -10));
      const other = fixtureFetcher(input);
      await loadPropertyZoneSources({ now: NOW, fetchImpl: other as typeof fetch, localDir: dir });
      expect(other.mock.calls.map(call => call[0])).toEqual([CRIME_METADATA_URL, CRIME_CSV_URL]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('reloads after a resource modification and never returns old counts when that reload fails', async () => {
    const first = await loadPropertyZoneSources({ now: NOW, fetchImpl: fixtureFetcher() as typeof fetch });
    const fail = vi.fn(async (url: string | URL | Request) => url === CRIME_METADATA_URL
      ? jsonResponse(metadata(Buffer.byteLength(csv(1200)), { last_modified: '2026-08-01T00:00:00' })) : new Response('', { status: 503 }));
    await expect(loadPropertyZoneSources({ now: NOW, previous: first, fetchImpl: fail as typeof fetch })).rejects.toThrow(/unavailable/);
    expect(fail).toHaveBeenCalledTimes(2);
  });
  it('refuses metadata failure even when a valid previous aggregate exists', async () => {
    const first = await loadPropertyZoneSources({ now: NOW, fetchImpl: fixtureFetcher() as typeof fetch });
    await expect(loadPropertyZoneSources({ now: NOW, previous: first, fetchImpl: vi.fn(async () => new Response('', { status: 503 })) as typeof fetch })).rejects.toThrow();
  });
  it('projects reused cache values without unknown fields or persisted private payloads', async () => {
    const first = await loadPropertyZoneSources({ now: NOW, fetchImpl: fixtureFetcher() as typeof fetch });
    Object.assign(first.crime.countsByOfficialCode['4'], { secret: 'PRIVATE_FIELD' });
    const second = await loadPropertyZoneSources({ now: NOW, previous: first, fetchImpl: fixtureFetcher() as typeof fetch });
    expect(JSON.stringify(second)).not.toContain('PRIVATE_FIELD');
  });
  it('reloads corrupt aggregates and supports explicit forced revalidation', async () => {
    const first = await loadPropertyZoneSources({ now: NOW, fetchImpl: fixtureFetcher() as typeof fetch });
    for (const force of [true, false]) {
      if (!force) first.crime.countsByOfficialCode['4'].total++;
      const fetcher = fixtureFetcher();
      const next = await loadPropertyZoneSources({ now: NOW, previous: first, force, fetchImpl: fetcher as typeof fetch });
      expect(next.crime.countsByOfficialCode['4'].total).toBe(1200);
      expect(fetcher).toHaveBeenCalledTimes(2);
    }
  });
  it.each([{ url: 'https://attacker.invalid/data.csv' }, { size: 512 * 1024 ** 2 + 1 }, { format: 'XLSX' }])('rejects untrusted resource metadata before starting a CSV fetch', async override => {
    const fetcher = fixtureFetcher(csv(1200), override);
    await expect(loadPropertyZoneSources({ now: NOW, fetchImpl: fetcher as typeof fetch })).rejects.toThrow();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('refuses a truncated download even if all twelve months happen to precede the cut', async () => {
    const input = csv(1200);
    const fetcher = vi.fn(async (url: string | URL | Request) => url === CRIME_METADATA_URL
      ? jsonResponse(metadata(Buffer.byteLength(input) + 100)) : new Response(input));
    await expect(loadPropertyZoneSources({ now: NOW, fetchImpl: fetcher as typeof fetch })).rejects.toThrow(/metadata size/);
  });
  it('never fetches the CSV again while the published version is the same, on any later day', async () => {
    // Sentry CAMBIO-URUGUAY-BACKEND-1R: the catalog drops the VPS after ~225 s, so a daily run must
    // not depend on the download unless the Ministry published a new file.
    for (const coverage of ['2013-01 – 2026-06', '2013-01 – 2026-07']) { // declared window, then the one-month fallback
      const first = await loadPropertyZoneSources({ now: NOW, fetchImpl: fixtureFetcher(csv(1200), { temporal_coverage: coverage }) as typeof fetch });
      for (const now of [new Date('2026-10-01T00:00:00Z'), new Date('2026-12-03T05:00:00Z')]) {
        const fetcher = fixtureFetcher(csv(1200), { temporal_coverage: coverage });
        const again = await loadPropertyZoneSources({ now, fetchImpl: fetcher as typeof fetch, previous: first });
        expect(fetcher.mock.calls.map(call => call[0])).toEqual([CRIME_METADATA_URL]);
        expect({ ...again.crime, source: { ...again.crime.source, fetchedAt: '' } }).toEqual({ ...first.crime, source: { ...first.crime.source, fetchedAt: '' } });
      }
    }
  });
});

describe('resuming the official CSV between scheduled runs', () => {
  const bytes = Buffer.from(csv(1200));
  const tag = '"published-v1"';
  const cut = bytes.indexOf('Ñ') + 1; // inside the two-byte header character
  let dir: string;
  afterEach(() => {
    vi.restoreAllMocks();
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  function setup() {
    dir = mkdtempSync(join(tmpdir(), 'crime-resume-'));
    const run = async (response: Response, offset = 0, override = {}, resume = true) => {
      const fetcher = vi.fn(async (url: string | URL | Request, _init?: RequestInit) =>
        url === CRIME_METADATA_URL ? jsonResponse(metadata(bytes.length, override)) : response);
      try {
        return await loadPropertyZoneSources({ now: NOW, fetchImpl: fetcher as typeof fetch, localDir: dir, resume });
      } finally {
        expect(fetcher).toHaveBeenCalledTimes(2);
        const headers = new Headers(fetcher.mock.calls[1][1]?.headers);
        expect(headers.get('range')).toBe(offset ? `bytes=${offset}-` : null);
        expect(headers.get('if-range')).toBe(offset ? tag : null);
        expect(headers.get('accept-encoding')).toBe('identity');
      }
    };
    return run;
  }

  const start = (etag = tag) => new Response(bytes.subarray(0, cut), {
    headers: { etag, 'content-length': String(bytes.length) },
  });
  const remaining = (offset: number, end = bytes.length, headers = {}) => new Response(bytes.subarray(offset, end), {
    status: 206,
    headers: { etag: tag, 'content-range': `bytes ${offset}-${bytes.length - 1}/${bytes.length}`, ...headers },
  });

  it('retains a byte prefix over two cuts and a 503, then validates the whole stream and cleans up', async () => {
    const run = setup();
    await expect(run(start())).rejects.toBeInstanceOf(CrimeDownloadError);
    await expect(run(new Response('', { status: 503 }), cut)).rejects.toBeInstanceOf(CrimeDownloadError);
    await expect(run(remaining(cut, 5000), cut)).rejects.toBeInstanceOf(CrimeDownloadError);
    const loaded = await run(remaining(5000), 5000);
    expect(loaded.crime.countsByOfficialCode['4'].total).toBe(1200);
    expect(readdirSync(dir)).toEqual([]);
  });

  it('resumes after a socket reset and accepts a validated local file in preference to the prefix', async () => {
    const run = setup();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) { controller.enqueue(bytes.subarray(0, cut)); },
      pull(controller) { controller.error(new Error('ECONNRESET')); },
    });
    await expect(run(new Response(stream, { headers: { etag: tag } }))).rejects.toBeInstanceOf(CrimeDownloadError);
    await expect(run(remaining(cut, 5000), cut)).rejects.toBeInstanceOf(CrimeDownloadError);
    const file = `${CRIME_RESOURCE_ID}.csv`;
    writeFileSync(join(dir, file), bytes);
    const fetcher = fixtureFetcher();
    const result = await loadPropertyZoneSources({ now: NOW, fetchImpl: fetcher as typeof fetch, localDir: dir, resume: true });
    expect(result.crime.countsByOfficialCode['4'].total).toBe(1200);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(readdirSync(dir)).toEqual([file]);
  });

  it('starts over on a full response to If-Range and never overwrites a manual file', async () => {
    const run = setup();
    const local = join(dir, `${CRIME_RESOURCE_ID}.csv`);
    writeFileSync(local, 'operator file');
    await expect(run(start())).rejects.toBeInstanceOf(CrimeDownloadError);
    const loaded = await run(new Response(bytes, { headers: { etag: '"replaced"' } }), cut);
    expect(loaded.crime.countsByDepartment.Montevideo.total).toBe(1200);
    expect(readFileSync(local, 'utf8')).toBe('operator file');
    expect(readdirSync(dir)).toHaveLength(1);
  });

  it.each([
    { etag: '"changed"' }, { etag: 'W/"published-v1"' }, { 'content-range': 'bytes 0-10/11' },
    { 'content-range': `bytes ${cut - 1}-${bytes.length - 1}/${bytes.length}` },
    { 'content-range': `bytes ${cut}-${bytes.length - 1}/${bytes.length + 1}` },
    { 'content-encoding': 'gzip' }, { 'content-length': '1' },
  ])('never splices mismatched responses %j', async headers => {
    const run = setup();
    await expect(run(start())).rejects.toBeInstanceOf(CrimeDownloadError);
    await expect(run(remaining(cut, bytes.length, headers), cut)).rejects.toBeInstanceOf(CrimeDownloadError);
    await run(new Response(bytes));
  });

  it('does not resume with a weak validator or across metadata versions', async () => {
    const run = setup();
    await expect(run(start('W/"weak"'))).rejects.toBeInstanceOf(CrimeDownloadError);
    expect(readdirSync(dir)).toEqual([]);
    await expect(run(start())).rejects.toBeInstanceOf(CrimeDownloadError);
    await run(new Response(bytes), 0, { last_modified: '2026-08-01T00:00:00' });
    expect(readdirSync(dir)).toEqual([]);
  });

  it('ignores partial files in read-only mode and rejects a modified prefix of the same length', async () => {
    const run = setup();
    await expect(run(start())).rejects.toBeInstanceOf(CrimeDownloadError);
    await run(new Response(bytes), 0, {}, false);
    const prefix = readdirSync(dir).find(file => file.endsWith('.part'))!;
    writeFileSync(join(dir, prefix), Buffer.alloc(cut));
    await run(new Response(bytes));
    expect(readdirSync(dir)).toEqual([]);
  });

  it('reports a complete but invalid CSV as a content error, not a transfer warning', async () => {
    const run = setup();
    await expect(run(start())).rejects.toBeInstanceOf(CrimeDownloadError);
    const invalid = remaining(cut);
    const body = Buffer.from(await invalid.arrayBuffer());
    body[2] = 88;
    await expect(run(new Response(body, { status: 206, headers: invalid.headers }), cut)).rejects.toThrow(/header/);
    expect(readdirSync(dir)).toEqual([]);
  });
});

describe('a failed CSV transfer is told apart from an invalid CSV', () => {
  const input = csv(1200);
  const size = Buffer.byteLength(input);
  // Script the CSV response; the metadata always declares the whole file.
  const load = (csvResponse: () => Response | Promise<Response>, declared = size) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetcher = vi.fn(async (url: string | URL | Request) => url === CRIME_METADATA_URL ? jsonResponse(metadata(declared)) : csvResponse());
    return loadPropertyZoneSources({ now: NOW, fetchImpl: fetcher as typeof fetch }).then(() => null, (error: unknown) => error);
  };
  const stream = (parts: string[], error?: Error) => new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of parts) controller.enqueue(Buffer.from(part));
      if (error) controller.error(error); else controller.close();
    },
  });
  afterEach(() => { vi.restoreAllMocks(); });

  it.each([
    ['an HTTP error', () => new Response('', { status: 503 })],
    ['a network error', () => Promise.reject(new TypeError('fetch failed'))],
    ['a connection reset mid-file', () => new Response(stream([input.slice(0, 5000)], new Error('ECONNRESET')))],
    ['a body that ends before the catalog size', () => new Response(stream([input.slice(0, 5000)]))],
    ['a body shorter than its content-length', () => new Response(stream([input.slice(0, 5000)]), { headers: { 'content-length': String(size) } })],
  ])('%s is a CrimeDownloadError', async (_, response) => {
    expect(await load(response)).toBeInstanceOf(CrimeDownloadError);
  });
  it('a whole file with invalid content is a plain error, even when it is rejected before the last byte', async () => {
    const bad = `ID_EVENTO;DELITO\n${'1;1\n'.repeat(5000)}`;
    const error = await load(() => new Response(stream([bad.slice(0, 100), bad.slice(100)])), Buffer.byteLength(bad));
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(CrimeDownloadError);
    expect((error as Error).message).toMatch(/header/);
    // Twelve months that do not all arrive in the file are content too, not a transfer failure.
    const short = csv(11);
    const incomplete = await load(() => new Response(short), Buffer.byteLength(short));
    expect(incomplete).not.toBeInstanceOf(CrimeDownloadError);
    expect((incomplete as Error).message).toMatch(/Incomplete crime aggregation/);
  });
  it('a metadata failure is never a CrimeDownloadError', async () => {
    const fetcher = vi.fn(async () => new Response('', { status: 503 }));
    const error = await loadPropertyZoneSources({ now: NOW, fetchImpl: fetcher as typeof fetch }).then(() => null, (e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(CrimeDownloadError);
  });
});
