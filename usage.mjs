import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const providers = /** @type {const} */ ([
  { id: "codex", label: "Codex", upstream: "openai" },
  { id: "claude", label: "Claude", upstream: "anthropic" },
  { id: "antigravity", label: "Antigravity", upstream: "google-antigravity" },
]);

// Run the fixed script in Bash regardless of the SSH login shell. jq sends only quota windows
// and status, never account labels, identifiers, or credentials.
export const remoteCommand = String.raw`exec /bin/bash -c '
set -o pipefail
for provider in ${providers.map(({ upstream }) => upstream).join(" ")}; do
  /usr/bin/timeout 8s "$HOME/.bun/bin/ocx" account list "$provider" --quota --json 2>/dev/null |
    /usr/bin/jq -ec --arg p "$provider" "
      if (.accounts | type) != \"array\" then error(\"invalid accounts\") else
        {provider:\$p, accounts:(.accounts |
          if \$p == \"google-antigravity\" then sort_by(.id) | .[:2] else map(select(.active == true)) end |
          map({active,
          paused, needsReauth, quotaUnavailable, weeklyConflict: ((.weeklyQuotaConflicts // []) | length > 0),
          quota:(.quota|if type == \"object\" then {
            fiveHourPercent,fiveHourResetAt,shortPercent,shortResetAt,shortWindowSeconds,
            weeklyPercent,weeklyResetAt,monthlyPercent,monthlyResetAt,
            customWindows:[.customWindows[]?|select(.label | IN(\"Gem\",\"Gem (Weekly)\"))|{label,percent,resetAt}]
          } else null end)
        }))}
      end" || printf "{\"provider\":\"%s\",\"failed\":true}\n" "$provider"
done'`;

const resetTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const formatPercent = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
/** @typedef {{id: "codex" | "claude" | "antigravity-a" | "antigravity-b", label: string, upstream: string, slot?: 0 | 1}} Provider */
/** @type {readonly Provider[]} */
const chips = [
  providers[0], providers[1],
  { id: "antigravity-a", label: "Gemini A", upstream: "google-antigravity", slot: 0 },
  { id: "antigravity-b", label: "Gemini B", upstream: "google-antigravity", slot: 1 },
];
/** @typedef {{ label: string, remaining: number, resetAt: number | null }} QuotaWindow */
/** @typedef {{ kind: "ok", windows: QuotaWindow[], active: boolean } | { kind: "unknown" | "failed" }} QuotaResult */
/** @typedef {{ id: Provider['id'], text: string, tooltip: string, tone: "warning" | "danger" | "neutral" }} StatusItem */

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function record(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** @param {unknown} value @returns {number | null} */
function resetMs(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  const ms = value < 1e11 ? value * 1000 : value;
  return ms <= 8.64e15 ? ms : null;
}

/** @param {unknown} row @param {Provider} provider @param {number} now @returns {QuotaResult} */
function readQuota(row, provider, now) {
  if (!record(row) || row["failed"] === true || !Array.isArray(row["accounts"])) return { kind: "failed" };
  if (provider.slot === undefined && row["accounts"].length !== 1) return { kind: "unknown" };
  const account = row["accounts"][provider.slot ?? 0];
  if (!record(account) || account["paused"] === true || account["needsReauth"] === true || account["quotaUnavailable"] === true || !record(account["quota"])) {
    return { kind: "unknown" };
  }
  const quota = account["quota"];
  /** @type {QuotaWindow[]} */
  const windows = [];

  /** @param {string} label @param {unknown} percent @param {unknown} rawReset */
  function add(label, percent, rawReset) {
    if (typeof percent !== "number" || !Number.isFinite(percent) || percent < 0 || percent > 100) return;
    const resetAt = resetMs(rawReset);
    if (resetAt !== null && resetAt <= now) return;
    windows.push({ label, remaining: 100 - percent, resetAt });
  }

  if (provider.slot !== undefined) {
    const custom = quota["customWindows"];
    for (const [key, label] of [["Gem", "5시간"], ["Gem (Weekly)", "주간"]]) {
      const matches = Array.isArray(custom) ? custom.filter((entry) => record(entry) && entry["label"] === key) : [];
      if (matches.length === 1) add(label, matches[0]["percent"], matches[0]["resetAt"]);
    }
  } else {
    if (typeof quota["fiveHourPercent"] === "number") {
      add("5시간", quota["fiveHourPercent"], quota["fiveHourResetAt"]);
    } else {
      add(quota["shortWindowSeconds"] === 18_000 ? "5시간" : "단기", quota["shortPercent"], quota["shortResetAt"]);
    }
    if (account["weeklyConflict"] !== true) add("주간", quota["weeklyPercent"], quota["weeklyResetAt"]);
    add("월간", quota["monthlyPercent"], quota["monthlyResetAt"]);
  }
  return windows.length > 0 ? { kind: "ok", windows, active: account["active"] === true } : { kind: "unknown" };
}

/** @param {Provider} provider @param {QuotaResult} quota @returns {StatusItem} */
function statusFor(provider, quota) {
  const scope = provider.slot === undefined
    ? `OpenCodex 활성 계정 · ${provider.label}`
    : `OpenCodex Antigravity · ${provider.label}${quota.kind === "ok" && quota.active ? " (활성)" : ""}`;
  if (quota.kind !== "ok") {
    const failure = quota.kind === "failed";
    return { id: provider.id, text: `${provider.label} · ${failure ? "조회 실패" : "한도 —"}`, tooltip: `${scope} · ${failure ? "일시적으로 조회할 수 없음" : "보고된 잔여 한도 없음"}`, tone: "warning" };
  }

  const { windows } = quota;
  const tightest = windows.reduce((min, window) => window.remaining < min.remaining ? window : min);
  /** @param {QuotaWindow} window */
  const line = ({ label, remaining }) => `${label} ${remaining > 0 && remaining < 0.1 ? "<0.1" : formatPercent.format(remaining)}%`;
  const detail = windows.map((window) => `${line(window)}${window.resetAt === null ? "" : ` (리셋 ${resetTime.format(window.resetAt)} KST)`}`);
  return {
    id: provider.id,
    text: `${provider.label} · ${windows.map(line).join(" · ")} 남음`,
    tooltip: `${scope} · 잔여 ${detail.join(" · ")}`,
    tone: tightest.remaining === 0 ? "danger" : tightest.remaining <= 20 ? "warning" : "neutral",
  };
}

/** @param {ReadonlyMap<string, unknown>} rows @param {number} now @returns {StatusItem[]} */
function renderRows(rows, now) {
  return chips.map((provider) => statusFor(provider, readQuota(rows.get(provider.upstream), provider, now)));
}

/** @param {string} jsonl @param {number} [now] @returns {StatusItem[]} */
export function statusesFromReport(jsonl, now = Date.now()) {
  /** @type {Map<string, unknown>} */
  const rows = new Map();
  for (const line of jsonl.trim().split("\n")) {
    try {
      /** @type {unknown} */
      const row = JSON.parse(line);
      if (record(row) && typeof row["provider"] === "string") {
        const key = row["provider"];
        rows.set(key, rows.has(key) ? undefined : row);
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }
  return renderRows(rows, now);
}

/** @param {AbortSignal} signal @returns {Promise<StatusItem[]>} */
export async function readSshStatuses(signal) {
  const { stdout } = await run(
    "/usr/bin/ssh",
    [
      "-T", "-a", "-x", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes",
      "-o", "ConnectTimeout=4", "-o", "ClearAllForwardings=yes", "opencodex-host", remoteCommand,
    ],
    { encoding: "utf8", timeout: 30_000, maxBuffer: 16 * 1024, signal },
  );
  return statusesFromReport(stdout);
}

/** @param {Record<string, unknown>} account */
const accountId = (account) => typeof account["id"] === "string" ? account["id"] : "";

/** @param {string} provider @param {string} executable @param {AbortSignal} signal */
async function readLocalAccounts(provider, executable, signal) {
  try {
    const { stdout } = await run(executable, ["account", "list", provider, "--quota", "--json"], {
      cwd: homedir(), encoding: "utf8", timeout: 8_000, maxBuffer: 1024 * 1024, signal,
    });
    /** @type {unknown} */
    const report = JSON.parse(stdout);
    if (!record(report) || !Array.isArray(report["accounts"])) return undefined;
    /** @type {unknown[]} */
    const accounts = report["accounts"];
    const valid = accounts.filter(record);
    const selected = provider === "google-antigravity"
      ? valid.map((account) => ({ account, id: accountId(account) }))
        .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).slice(0, 2).map(({ account }) => account)
      : valid.filter((account) => account["active"] === true);
    return { accounts: selected.map((account) => ({
      active: account["active"],
      paused: account["paused"],
      needsReauth: account["needsReauth"],
      quotaUnavailable: account["quotaUnavailable"],
      weeklyConflict: Array.isArray(account["weeklyQuotaConflicts"]) && account["weeklyQuotaConflicts"].length > 0,
      quota: account["quota"],
    })) };
  } catch (error) {
    if (signal.aborted || !(error instanceof Error)) throw error;
    return undefined;
  }
}

/** @param {string} path @param {AbortSignal} signal @returns {Promise<StatusItem[]>} */
export async function readLocalStatuses(path, signal) {
  const value = path.trim() || "~/.bun/bin/ocx";
  const executable = value.startsWith("~/") ? join(homedir(), value.slice(2)) : value;
  if (!isAbsolute(executable) || executable.includes("\0")) return statusesForFailure();

  /** @type {Map<string, unknown>} */
  const rows = new Map();
  for (const { upstream } of providers) {
    signal.throwIfAborted();
    rows.set(upstream, await readLocalAccounts(upstream, executable, signal));
  }
  signal.throwIfAborted();
  return renderRows(rows, Date.now());
}

export function statusesForFailure() {
  return chips.map((provider) => statusFor(provider, { kind: "failed" }));
}
