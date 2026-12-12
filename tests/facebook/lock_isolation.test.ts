import os from "os";
import path from "path";
import { describe, expect, it } from "vitest";
import { facebookInstances } from "../../classes/facebook/instances";

// A test that makes a reader lose its session writes the shared pause beside the lock
// (`<lockDir>.paused-until`). With the default lock directory that is the REAL one of the machine
// running the tests: on 2026-12-12 one such test left a 6 h pause behind and broke the next file.
describe("Facebook locks under test", () => {
  it("never use the machine's real lock directory", () => {
    const real = path.join(os.tmpdir(), "cambio-facebook-profile.lock");
    for (const instance of facebookInstances()) expect(path.resolve(instance.lockDir).startsWith(real)).toBe(false);
  });
});
