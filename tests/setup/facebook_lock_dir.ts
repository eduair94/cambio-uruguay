// Every test file gets its own Facebook lock directory. The seat lock and the shared session pause
// (`<lockDir>.paused-until`, classes/facebook/instances.ts) are files: with the default path a test
// that makes a reader hit a wall would pause the real profile browsers of the machine running the
// tests, and the next test file would find no seat. `tests/facebook/lock_isolation.test.ts`.
import fs from "fs";
import os from "os";
import path from "path";

process.env.FB_PROFILE_LOCK_DIR = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cu-fb-test-")), "profile.lock");
