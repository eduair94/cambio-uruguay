import { afterEach, describe, expect, it, vi } from "vitest";
import { CaptureSession } from "../../classes/apps-uy/session";

function fakeChrome(close: () => Promise<void> = async () => undefined) {
  const kill = vi.fn();
  return { page: {}, browser: { close: vi.fn(close), process: () => ({ kill }) }, kill };
}

afterEach(() => vi.useRealTimers());

describe("CaptureSession", () => {
  it("reusa la misma pestaña mientras nada falla", async () => {
    const launch = vi.fn(async () => fakeChrome());
    const session = new CaptureSession(launch);
    expect(await session.page()).toBe(await session.page());
    expect(launch).toHaveBeenCalledTimes(1);
  });

  it("después de una falla abre otro Chrome y cierra el anterior", async () => {
    const chromes = [fakeChrome(), fakeChrome()];
    const session = new CaptureSession(vi.fn(async () => chromes.shift()!));
    const [dead, fresh] = [...chromes];
    expect(await session.page()).toBe(dead.page);
    await session.discard();
    expect(dead.browser.close).toHaveBeenCalledTimes(1);
    expect(await session.page()).toBe(fresh.page);
  });

  it("termina el proceso de un Chrome que no contesta al cierre", async () => {
    vi.useFakeTimers();
    const hung = fakeChrome(() => new Promise(() => undefined));
    const session = new CaptureSession(async () => hung);
    await session.page();
    const closing = session.discard();
    await vi.advanceTimersByTimeAsync(10_000);
    await closing;
    expect(hung.kill).toHaveBeenCalledWith("SIGKILL");
  });

  it("corta si ya reemplazó demasiados", async () => {
    const launch = vi.fn(async () => fakeChrome());
    const session = new CaptureSession(launch, 2);
    for (let i = 0; i < 2; i++) {
      expect(await session.page()).not.toBeNull();
      await session.discard();
    }
    expect(await session.page()).toBeNull();
    expect(launch).toHaveBeenCalledTimes(2);
  });

  it("si Chrome no arranca no insiste con cada ficha", async () => {
    const launch = vi.fn(async () => null);
    const session = new CaptureSession(launch);
    expect(await session.page()).toBeNull();
    expect(await session.page()).toBeNull();
    expect(launch).toHaveBeenCalledTimes(1);
  });
});
