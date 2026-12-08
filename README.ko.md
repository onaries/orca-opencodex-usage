# Orca용 OpenCodex Usage

[English](README.md) · [GitHub 릴리스](https://github.com/onaries/orca-opencodex-usage/releases)

[Orca](https://orca.dev/) 데스크톱 하단 상태바에서 [OpenCodex](https://github.com/lidge-jun/opencodex) 계정의 잔여 한도를 확인합니다. 각 사용자가 자신의 OpenCodex 서버에 SSH로 연결하며, 5분마다 갱신합니다.

## 지원 환경

- **Orca 데스크톱 1.4.248 이상.** macOS에서 동작을 확인했습니다. Linux 데스크톱에서도 `/usr/bin/ssh`를 사용할 수 있지만 앱에서의 동작은 아직 검증하지 않았습니다. 이번 버전은 Windows 네이티브, 모바일, 웹, 서버 전용 Orca를 지원하지 않습니다.
- **OpenCodex가 실행 중인 Linux 서버.** SSH로 접속하는 사용자에게 조회하려는 계정을 관리하는 OpenCodex 인스턴스에 대한 접근 권한이 있어야 합니다. `~/.bun/bin/ocx`, `/bin/bash`, `/usr/bin/timeout`, `/usr/bin/jq`가 필요합니다. OpenCodex 2.100.15로 검증했습니다. 서버에 별도 플러그인을 설치하거나 포트를 열 필요는 없습니다.

## 설치

1. Orca 데스크톱이 실행되는 컴퓨터의 `~/.ssh/config`에 아래 별칭을 추가합니다. 호스트명과 사용자명은 자신의 서버에 맞춰 바꾸고, 기존 SSH 인증을 사용합니다.

   ```sshconfig
   Host opencodex-host
       HostName your-server.example.com
       User your-remote-user
   ```

   서버 호스트 키는 신뢰할 수 있는 경로로 확인한 뒤 `known_hosts`에 등록합니다. 다음 명령이 입력을 요구하지 않고 `ocx` 버전을 출력하는지 확인합니다.

   ```sh
   /usr/bin/ssh -T -o BatchMode=yes -o StrictHostKeyChecking=yes opencodex-host '"$HOME/.bun/bin/ocx" --version'
   ```

2. Orca 데스크톱을 실행하고 **Settings → Plugins**에서 플러그인 기능을 켭니다. OpenCodex 서버가 아니라 데스크톱 컴퓨터에서 다음 명령을 실행합니다.

   ```sh
   orca plugin install onaries/orca-opencodex-usage@v0.3.0 --environment local
   ```

   Linux에서는 CLI 이름이 `orca-ide`입니다. 첫 실행은 승인 내용을 보여 주고 설치하지 않습니다. `trusted-worker`는 데스크톱 사용자 권한으로 실행됩니다. 코드를 신뢰할 수 있는지 검토한 뒤 Orca가 출력한 `--approve` 명령을 실행합니다. 기존에 로컬 사본을 설치했다면 상태바 항목이 중복되지 않게 그 사본을 먼저 끕니다.

## 상태바 읽기

Codex와 Claude는 활성 계정의 보고된 잔여 한도를 표시합니다. Gemini A/B는 Antigravity 계정 최대 두 개의 Gemini 5시간·주간 한도를 표시합니다. A/B 순서는 서버의 계정 ID순이라 활성 계정이 바뀌어도 그대로입니다. 마우스를 올리면 보고된 리셋 시각을 한국 시간으로 볼 수 있습니다.

`한도 —`는 표시할 수 있는 한도가 없다는 뜻입니다. `조회 실패`가 나오면 위 SSH 확인 명령으로 연결을 점검하세요. 플러그인은 서버에서 `ocx account list <제공자> --quota --json`을 실행하며 `--refresh`는 사용하지 않습니다. 계정 이름, ID, 자격증명, 원본 응답은 보내지 않고 한도와 상태 필드만 가져옵니다. Orca 기본 Usage 표시나 OpenCodex 계정 설정은 바꾸지 않습니다.

Antigravity 계정은 없어도 됩니다. 플러그인은 기존 계정의 한도만 조회합니다. 계정을 추가하기 전 [서드파티 도구 사용에 대한 OpenCodex의 경고](https://github.com/lidge-jun/opencodex/blob/dev/docs-site/src/content/docs/reference/cli/providers-accounts.md#ocx-login-provider)를 확인하세요.

끄려면 **Settings → Plugins → OpenCodex Usage**에서 비활성화합니다. GitHub에서 설치한 플러그인 ID는 `onaries.opencodex-usage`입니다.

## 개발 검증

```sh
node --test usage.test.mjs
orca plugin validate . --json
```

[MIT 라이선스](LICENSE)를 따릅니다.
