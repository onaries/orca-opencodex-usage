import assert from "node:assert/strict";
import { test } from "node:test";
import { statusesFromReport, statusesForFailure } from "./usage.mjs";

const now = Date.parse("2030-01-10T04:00:00Z");
const resetAt = Date.parse("2030-01-10T06:00:00Z");
const row = (provider, quota, account = {}) => ({ provider, accounts: [{ quota, ...account }] });
const codex = row("openai", { weeklyPercent: 37, weeklyResetAt: resetAt / 1000 });
const claude = row("anthropic", { fiveHourPercent: 11, weeklyPercent: 34, fiveHourResetAt: resetAt });
const antigravity = { provider: "google-antigravity", accounts: [
  { quota: { customWindows: [{ label: "Gem", percent: 0 }, { label: "Gem (Weekly)", percent: 0 }] } },
  { active: true, quota: { customWindows: [
    { label: "Gem", percent: 12.56, resetAt },
    { label: "Gem (Weekly)", percent: 31.87, resetAt },
    { label: "Cla (Weekly)", percent: 0 },
  ] } },
] };
const render = (...rows) => statusesFromReport(rows.map((value) => JSON.stringify(value)).join("\n"), now);

test("shows active Codex and Claude plus Gemini 5h and weekly quota for both accounts", () => {
  const items = render(codex, claude, antigravity);
  assert.deepEqual(items.map(({ id, text }) => [id, text]), [
    ["codex", "Codex · 주간 63% 남음"],
    ["claude", "Claude · 5시간 89% · 주간 66% 남음"],
    ["antigravity-a", "Gemini A · 5시간 100% · 주간 100% 남음"],
    ["antigravity-b", "Gemini B · 5시간 87.4% · 주간 68.1% 남음"],
  ]);
  assert.match(items[0].tooltip, /주간 63% \(리셋.*15:00 KST\)/);
  assert.match(items[3].tooltip, /Gemini B \(활성\).*5시간 87\.4%.*주간 68\.1%/);
});

test("preserves real 0% but excludes Claude, Argon, and model-level Antigravity counters", () => {
  const items = render(codex, claude, row("google-antigravity", { customWindows: [
    { label: "gemini-one-model", percent: 100 },
    { label: "Gem (Weekly)", percent: 100 },
    { label: "Cla", percent: 10 },
    { label: "Argon (Weekly)", percent: 21 },
  ] }));
  assert.equal(items[2].text, "Gemini A · 주간 0% 남음");
  assert.equal(items[2].tone, "danger");
  assert.doesNotMatch(items[2].tooltip, /gemini-one-model|Claude|Argon/);
  assert.equal(items[3].text, "Gemini B · 한도 —");
});

test("retains account slots when the active account switches or one quota is unavailable", () => {
  const [first, second] = antigravity.accounts;
  const switched = render(codex, claude, { ...antigravity, accounts: [
    { ...first, active: true }, { ...second, active: false },
  ] });
  assert.match(switched[2].tooltip, /Gemini A \(활성\)/);
  assert.match(switched[3].text, /Gemini B · 5시간 87\.4%/);
  const unavailable = render(codex, claude, { ...antigravity, accounts: [
    { ...first, quotaUnavailable: true }, second,
  ] });
  assert.equal(unavailable[2].text, "Gemini A · 한도 —");
  assert.match(unavailable[3].text, /Gemini B · 5시간 87\.4%/);
});

test("labels floor-level remaining and a non-five-hour burst window accurately", () => {
  const [item] = render(row("openai", { shortPercent: 99.96, shortWindowSeconds: 3600 }));
  assert.equal(item.text, "Codex · 단기 <0.1% 남음");
  assert.equal(item.tone, "warning");
});

test("does not display expired or conflicting windows as current quota", () => {
  const [item] = render(row("openai", {
    shortPercent: 100, shortResetAt: now - 1000, weeklyPercent: 55, monthlyPercent: 56,
  }, { weeklyConflict: true }));
  assert.equal(item.text, "Codex · 월간 44% 남음");
});

test("treats an absent, ambiguous, unusable, or malformed quota as unknown, not 100%", () => {
  for (const value of [
    { provider: "openai", accounts: [] },
    { provider: "openai", accounts: [{ quota: {} }, { quota: {} }] },
    row("openai", { weeklyPercent: 0 }, { paused: true }),
    row("openai", { weeklyPercent: 0 }, { needsReauth: true }),
    row("openai", { weeklyPercent: 0 }, { quotaUnavailable: true }),
    row("openai", { weeklyPercent: 101, fiveHourPercent: -1, monthlyPercent: "0" }),
  ]) {
    assert.equal(render(value)[0].text, "Codex · 한도 —");
  }
});

test("isolates an invalid provider response without hiding the other balances", () => {
  const items = render(codex, { provider: "anthropic", failed: true }, antigravity);
  assert.equal(items[0].text, "Codex · 주간 63% 남음");
  assert.equal(items[1].text, "Claude · 조회 실패");
  assert.equal(items[3].text, "Gemini B · 5시간 87.4% · 주간 68.1% 남음");
  assert.equal(render(codex, codex, claude, antigravity)[0].text, "Codex · 조회 실패");
});

test("degrades cleanly when the SSH command returns no usable rows", () => {
  const failure = ["Codex · 조회 실패", "Claude · 조회 실패", "Gemini A · 조회 실패", "Gemini B · 조회 실패"];
  assert.deepEqual(statusesFromReport("broken JSON").map(({ text }) => text), failure);
  assert.deepEqual(statusesForFailure().map(({ text }) => text), failure);
});

test("keeps display text and tooltips within Orca's field limits", () => {
  const labels = ["Gem", "Gem (Weekly)", "Cla", "Cla (Weekly)", "Argon", "Argon (Weekly)"];
  const items = render(row("openai", { fiveHourPercent: 0, weeklyPercent: 0, monthlyPercent: 0 }), claude,
    row("google-antigravity", { customWindows: labels.map((label) => ({ label, percent: 0, resetAt })) }));
  assert.ok(items.every(({ text, tooltip }) => text.length <= 64 && tooltip.length <= 256));
});
