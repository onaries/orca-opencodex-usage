import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import activate, { deactivate } from "./worker.mjs";

test("This computer reads the selected executable and keeps working when one provider fails", { timeout: 5_000 }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "orca-usage-"));
  t.after(async () => {
    deactivate();
    await rm(dir, { recursive: true, force: true });
  });
  const cli = join(dir, "fixture ocx");
  await writeFile(cli, `#!/bin/sh
[ "$1 $2 $4 $5 $#" = 'account list --quota --json 5' ] || exit 9
case "$3" in
  openai) printf '%s\\n' '{"accounts":[{"active":false,"quota":{"weeklyPercent":99}},{"active":true,"label":"fixture-private-metadata","weeklyQuotaConflicts":[{}],"quota":{"fiveHourPercent":37,"weeklyPercent":100}}]}' ;;
  anthropic) printf '%s\\n' 'fixture-private-metadata' >&2; exit 1 ;;
  google-antigravity) printf '%s\\n' '{"accounts":[{"id":"c","quota":{"customWindows":[{"label":"Gem","percent":95}]}},{"id":"b","active":true,"quota":{"customWindows":[{"label":"Gem","percent":70}]}},{"id":"a","quota":{"customWindows":[{"label":"Gem","percent":18}]}}]}' ;;
esac
`, { mode: 0o700 });

  /** @type {Map<string, {id: string, text: string, tooltip: string}>} */
  const updates = new Map();
  /** @type {string[]} */
  const logs = [];
  await new Promise((resolve) => {
    activate({
      host: { async call(method, item) {
        if (method === "settings.get") return { settings: { source: "local", localOcxPath: cli } };
        assert.equal(method, "statusBar.update");
        updates.set(item.id, item);
        if (updates.size === 4) resolve(undefined);
        return { ok: true };
      } },
      log(message) { logs.push(message); },
    });
  });

  const items = [...updates.values()];
  assert.deepEqual(Object.fromEntries(items.map(({ id, text }) => [id, text])), {
    codex: "Codex · 5시간 63% 남음",
    claude: "Claude · 조회 실패",
    "antigravity-a": "Gemini A · 5시간 82% 남음",
    "antigravity-b": "Gemini B · 5시간 30% 남음",
  });
  assert.doesNotMatch(JSON.stringify({ items, logs }), /fixture-private-metadata/);
});
