# OpenCodex Usage for Orca

[한국어](README.ko.md) · [GitHub releases](https://github.com/onaries/orca-opencodex-usage/releases)

See your remaining [OpenCodex](https://github.com/lidge-jun/opencodex) account quotas in the [Orca](https://orca.dev/) desktop status bar. The plugin polls your own OpenCodex host over SSH every five minutes. Status labels are in Korean, and reset times are shown in KST.

## Requirements

- **Orca Desktop 1.4.248 or later.** The worker has been run end to end on macOS. Linux desktop can use the same `/usr/bin/ssh` client, but that setup has not been tested. Native Windows, mobile, web, and server-only Orca are not supported by this release.
- **A Linux host running OpenCodex.** The SSH user needs access to the OpenCodex instance that owns the accounts you want to monitor. The host needs `~/.bun/bin/ocx`, `/bin/bash`, `/usr/bin/timeout`, and `/usr/bin/jq`. Tested with OpenCodex 2.100.15. No additional server-side plugin or listener is needed.

## Install

1. On the computer running Orca Desktop, add an alias in `~/.ssh/config`. Replace the example hostname and user with your own, and use your existing SSH authentication:

   ```sshconfig
   Host opencodex-host
       HostName your-server.example.com
       User your-remote-user
   ```

   Verify the server's host key through a trusted channel before adding it to `known_hosts`. Confirm that SSH can connect without a prompt and find `ocx`:

   ```sh
   /usr/bin/ssh -T -o BatchMode=yes -o StrictHostKeyChecking=yes opencodex-host '"$HOME/.bun/bin/ocx" --version'
   ```

2. With Orca Desktop running and plugins enabled, run this on the desktop computer, not on the OpenCodex host:

   ```sh
   orca plugin install onaries/orca-opencodex-usage@v0.3.0 --environment local
   ```

   On Linux, the CLI is `orca-ide`. The first command displays an approval preview and does not install anything. Review it and run Orca's printed `--approve` command only if you trust the source. A `trusted-worker` runs with your desktop user permissions. If you already have a locally installed copy, disable it before enabling the GitHub copy to avoid duplicate status items.

## Read the status bar

| Item | What it shows |
| --- | --- |
| Codex / Claude | Remaining quota for the active OpenCodex account, for each window the provider reports. |
| Gemini A / Gemini B | Gemini 5-hour and weekly windows for up to two Antigravity accounts. Slots follow server-side account ID order, so switching the active account does not reorder them. |
| `한도 —` | No usable quota for this account or window. |
| `조회 실패` | The quota command or SSH lookup failed. The worker retries on the next refresh. |

Hover over an item for reported reset times. The plugin displays `100 − used percent`; it does not estimate missing quotas. The worker runs `ocx account list <provider> --quota --json` without `--refresh` and filters the response on the host. The desktop receives quota and status fields, not account names, IDs, credentials, or the raw account report. The plugin does not modify provider settings or replace Orca's built-in Usage display.

Antigravity is optional. This plugin only displays quotas from existing accounts. See [OpenCodex's warning about using Antigravity with third-party tools](https://github.com/lidge-jun/opencodex/blob/dev/docs-site/src/content/docs/reference/cli/providers-accounts.md#ocx-login-provider) before adding an account.

To turn it off, open **Settings → Plugins → OpenCodex Usage** in Orca Desktop. If you installed from GitHub, the plugin ID is `onaries.opencodex-usage`.

## Development

```sh
node --test usage.test.mjs
orca plugin validate . --json
```

Licensed under the [MIT License](LICENSE).
