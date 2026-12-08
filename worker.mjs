import { readLocalStatuses, readSshStatuses, statusesForFailure } from "./usage.mjs";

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

  async function readConfiguredStatuses() {
    const { settings } = await orca.host.call("settings.get", {}, { signal });
    signal.throwIfAborted();
    const path = settings["localOcxPath"];
    return settings["source"] === "local"
      ? readLocalStatuses(typeof path === "string" ? path : "", signal)
      : readSshStatuses(signal);
  }

  async function refresh() {
    try {
      const items = await readConfiguredStatuses().catch(statusesForFailure);
      if (signal.aborted) return;
      const updates = await Promise.allSettled(items.map((item) => orca.host.call("statusBar.update", item, { signal })));
      if (signal.aborted) return;
      if (updates.some(({ status }) => status === "rejected")) {
        orca.log("OpenCodex Usage: 일부 상태바 항목을 갱신하지 못했습니다.");
      } else if (!reportedFirstRefresh && items.some(({ text }) => text.endsWith(" 남음"))) {
        reportedFirstRefresh = true;
        orca.log("OpenCodex Usage: 잔여 한도 갱신 완료.");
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
