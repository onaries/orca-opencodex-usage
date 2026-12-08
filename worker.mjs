import { readStatuses, statusesForFailure } from "./usage.mjs";

const intervalMs = 300_000;
/** @type {(() => void) | undefined} */
let stop;

/** @param {import('orca/worker').OrcaWorkerApi} orca */
export default function activate(orca) {
  stop?.();
  const controller = new AbortController();
  const { signal } = controller;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  let reportedFirstRefresh = false;

  async function refresh() {
    try {
      const items = await readStatuses(signal).catch(statusesForFailure);
      if (signal.aborted) return;
      const updates = await Promise.allSettled(items.map((item) => orca.host.call("statusBar.update", item, { signal })));
      if (signal.aborted) return;
      if (updates.some(({ status }) => status === "rejected")) {
        orca.log("OpenCodex Usage: 일부 상태바 항목을 갱신하지 못했습니다.");
      } else if (!reportedFirstRefresh && items.every(({ text }) => text.endsWith(" 남음"))) {
        reportedFirstRefresh = true;
        orca.log("OpenCodex Usage: Codex, Claude, Gemini A/B 잔여 한도 갱신 완료.");
      }
    } catch {
      if (!signal.aborted) orca.log("OpenCodex Usage: 상태바를 갱신하지 못했습니다.");
    } finally {
      if (!signal.aborted) timer = setTimeout(() => void refresh(), intervalMs);
    }
  }

  stop = () => {
    controller.abort();
    clearTimeout(timer);
  };
  void refresh();
}

export function deactivate() {
  stop?.();
  stop = undefined;
}
