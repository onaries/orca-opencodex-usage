# OpenCodex Usage for Orca

[한국어](README.ko.md) · [GitHub releases](https://github.com/onaries/orca-opencodex-usage/releases)

See your remaining [OpenCodex](https://github.com/lidge-jun/opencodex) account quotas in the [Orca](https://orca.dev/) desktop status bar. The plugin polls OpenCodex every five minutes, either on the same computer or over SSH. Status labels are in Korean, and reset times are shown in KST.

## Requirements

- **Orca Desktop 1.4.248 or later**, on macOS or Linux. The SSH workflow was verified on macOS. The new local worker passed tests on macOS and Linux; the desktop UI for local mode has not been verified. Server-only Orca, mobile, web, and native Windows are not supported.
- **A running OpenCodex instance** with the accounts you want to monitor (tested with OpenCodex 2.100.15). For local mode, the operating-system user running Orca must be able to query that instance.

## Install

To test this source checkout, start Orca Desktop, enable plugins, and run this from the checkout's root on the desktop computer:

```sh
orca plugin install "$PWD" --environment local
```

On Linux, the CLI is `orca-ide`. The first command displays an approval preview and does not install anything. Review it and run Orca's printed `--approve` command only if you trust the source. A `trusted-worker` runs with your desktop user permissions. The plugin asks for `settings:own` to read its own settings; upgrades from v0.3.0 may ask for approval again. If you also installed the GitHub copy, disable it to avoid duplicate status items.

### Same computer

In **Settings → Plugins → OpenCodex Usage**, set **OpenCodex location** to **This computer**. The plugin runs `~/.bun/bin/ocx` directly. If you installed it elsewhere, set **Local ocx executable** to the absolute path reported by `command -v ocx`. The CLI's runtime (for example, Node.js if its launcher uses it) must be available in the environment Orca Desktop inherits. This mode does not use SSH or require `jq` or `timeout` to be installed.

### Remote host

Keep **OpenCodex location** set to **Remote (SSH)**, the default. An existing `opencodex-host` alias still works. For a new setup, add this alias to `~/.ssh/config` on the computer running Orca Desktop and replace the example hostname and user:

```sshconfig
Host opencodex-host
    HostName your-server.example.com
    User your-remote-user
```

The Linux host needs `~/.bun/bin/ocx`, `/bin/bash`, `/usr/bin/timeout`, and `/usr/bin/jq`. No additional server-side plugin or listener is needed. Verify the host key through a trusted channel before adding it to `known_hosts`. Check that this command prints the CLI version without a prompt:

```sh
/usr/bin/ssh -T -o BatchMode=yes -o StrictHostKeyChecking=yes opencodex-host '"$HOME/.bun/bin/ocx" --version'
```

The plugin uses the new setting on the next refresh. To apply it immediately, use **Restart** on the plugin's Settings entry.

## Read the status bar

| Item | What it shows |
| --- | --- |
| Codex / Claude | Remaining quota for the active OpenCodex account, for each window the provider reports. |
| Gemini A / Gemini B | Gemini 5-hour and weekly windows for up to two Antigravity accounts. Slots follow server-side account ID order, so switching the active account does not reorder them. |
| `한도 —` | No usable quota for this account or window. |
| `조회 실패` | The quota command or SSH lookup failed. The worker retries on the next refresh. |

Hover over an item for reported reset times. The plugin displays `100 − used percent`; it does not estimate missing quotas. The worker runs `ocx account list <provider> --quota --json` without `--refresh`. In SSH mode, filtering happens on the server: account names, IDs, credentials, and the raw account report do not cross SSH. In local mode, the raw report stays in the local worker. Neither mode writes raw reports to logs or modifies provider settings or Orca's built-in Usage display.

Antigravity is optional. This plugin only displays quotas from existing accounts. See [OpenCodex's warning about using Antigravity with third-party tools](https://github.com/lidge-jun/opencodex/blob/dev/docs-site/src/content/docs/reference/cli/providers-accounts.md#ocx-login-provider) before adding an account.

To turn it off, open **Settings → Plugins → OpenCodex Usage** in Orca Desktop. The plugin ID is `local.opencodex-usage` for folder installs and `onaries.opencodex-usage` for GitHub installs.

## Development

```sh
node --test *.test.mjs
orca plugin validate . --json
```

Licensed under the [MIT License](LICENSE).
