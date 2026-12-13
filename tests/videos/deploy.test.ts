import { expect, it } from "vitest";

it("runs currency-videos hourly except for the 04:26–07:26 UTC YouTube outage window", () => {
  // BACKEND-27 includes a 07:28 failure. Resume at 08:26 UTC, before X starts at 11:30 UTC.
  const { apps } = require("../../ecosystem.config.js");
  const jobs = apps.filter((app: { script: string }) => app.script === "dist/sync_videos.js");
  expect(jobs).toMatchObject([
    { name: "currency-videos", cron_restart: "26 0-3,8-23 * * *", autorestart: false, exec_mode: "fork" },
  ]);
});
