import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as frozen from "../classes/frozen_marks";
import { cambio_info } from "../classes/cambioInfo";
import { boardAtDayChange, DAY_CHANGE_MS, inDayChange } from "../classes/day_change";

// 00:00 in Montevideo on 2026-12-31, and the day before.
const TODAY = new Date("2026-12-31T03:00:00.000Z");
const YESTERDAY = new Date("2026-12-30T03:00:00.000Z");
const row = (origin: string, code: string, date: Date, buy = 1) => ({ origin, code, type: "", buy, sell: 2, date });

describe("boardAtDayChange", () => {
  it("keeps today's row over yesterday's and fills only what is missing", () => {
    const board = boardAtDayChange(
      [row("brou", "USD", TODAY, 9)],
      [row("brou", "USD", YESTERDAY), row("brou", "EUR", YESTERDAY), row("gales", "USD", YESTERDAY)]
    );
    expect(board.map(({ origin, code, buy }) => `${origin} ${code} ${buy}`)).toEqual(["brou USD 9", "brou EUR 1", "gales USD 1"]);
    expect(board[1]!.date).toEqual(YESTERDAY);
  });

  it("lasts ten minutes and never covers another day", () => {
    expect(inDayChange(TODAY, TODAY)).toBe(true);
    expect(inDayChange(new Date(TODAY.getTime() + DAY_CHANGE_MS - 1), TODAY)).toBe(true);
    expect(inDayChange(new Date(TODAY.getTime() + DAY_CHANGE_MS), TODAY)).toBe(false);
    expect(inDayChange(new Date(TODAY.getTime() - 1), TODAY)).toBe(false);
  });
});

describe("CambioInfo.get_board at midnight (CAMBIO-URUGUAY-BACKEND-4C)", () => {
  const allEntriesSort = vi.fn(async ({ date }: { date: Date }) =>
    date.getTime() === YESTERDAY.getTime() ? [row("brou", "USD", YESTERDAY), row("gales", "USD", YESTERDAY)] : []
  );
  const self = { db: { allEntriesSort }, get_data: cambio_info.get_data } as unknown as typeof cambio_info;
  const read = (date?: Date) => cambio_info.get_board.call(self, date);

  beforeEach(() => {
    allEntriesSort.mockClear();
    vi.useFakeTimers({ toFake: ["Date"] });
  });
  afterEach(() => vi.useRealTimers());

  it("answers with the last board while today's is empty", async () => {
    vi.setSystemTime(new Date("2026-12-31T03:00:17.000Z"));
    expect((await read()).map(({ origin }) => origin)).toEqual(["brou", "gales"]);
    expect(await read(TODAY)).toHaveLength(2);
  });

  it("reads one day only the rest of the day, and for an older date", async () => {
    vi.setSystemTime(new Date("2026-12-31T03:20:00.000Z"));
    expect(await read()).toEqual([]);
    vi.setSystemTime(new Date("2026-12-31T03:00:17.000Z"));
    allEntriesSort.mockClear();
    expect(await read(YESTERDAY)).toHaveLength(2);
    expect(allEntriesSort).toHaveBeenCalledTimes(1);
  });

  it("keeps the mark of a board that has not moved for weeks", async () => {
    vi.setSystemTime(new Date("2026-12-31T03:00:17.000Z"));
    const marks = vi
      .spyOn(frozen, "currentFrozenMarks")
      .mockReturnValue([{ origin: "gales", code: "USD", type: "", buy: 1, sell: 2, daysFrozen: 40 }]);
    expect((await read()).map((quote: any) => [quote.origin, quote.frozenDays])).toEqual([
      ["brou", undefined],
      ["gales", 40],
    ]);
    marks.mockRestore();
  });

  it("leaves get_data with today's rows only: jobs store what it returns", async () => {
    vi.setSystemTime(new Date("2026-12-31T03:00:17.000Z"));
    expect(await cambio_info.get_data.call(self)).toEqual([]);
  });
});
