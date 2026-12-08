# Orca용 OpenCodex Usage

[English](README.md) · [GitHub 릴리스](https://github.com/onaries/orca-opencodex-usage/releases)

[Orca](https://orca.dev/) 데스크톱 하단 상태바에서 [OpenCodex](https://github.com/lidge-jun/opencodex) 계정의 잔여 한도를 확인합니다. 같은 컴퓨터의 OpenCodex를 직접 조회하거나 원격 서버에 SSH로 접속해 5분마다 갱신합니다.

## 지원 환경

- **macOS 또는 Linux용 Orca 데스크톱 1.4.248 이상.** macOS에서 원격 SSH 방식의 동작을 확인했습니다. 로컬 모드 워커는 macOS와 Linux에서 테스트했으며, 로컬 모드의 데스크톱 화면은 아직 확인하지 않았습니다. 서버 전용 Orca, 모바일, 웹, Windows 네이티브는 지원하지 않습니다.
- **조회할 계정이 있는 OpenCodex 인스턴스.** OpenCodex 2.100.15로 검증했습니다. 로컬 모드에서는 Orca를 실행하는 시스템 사용자가 그 인스턴스를 조회할 수 있어야 합니다.

## 설치

소스 사본을 테스트하려면 Orca 데스크톱을 실행하고 **Settings → Plugins**에서 플러그인 기능을 켭니다. 데스크톱 컴퓨터의 소스 사본 루트에서 실행합니다.

```sh
orca plugin install "$PWD" --environment local
```

Linux에서는 CLI 이름이 `orca-ide`입니다. 첫 실행은 승인 내용을 보여 주고 설치하지 않습니다. `trusted-worker`는 데스크톱 사용자 권한으로 실행됩니다. 신뢰할 수 있는 소스인지 확인한 뒤 Orca가 출력한 `--approve` 명령을 실행합니다. 플러그인 자체 설정을 읽는 `settings:own` 권한이 추가되어 v0.3.0에서 업데이트할 때도 승인이 필요할 수 있습니다. GitHub에서 설치한 사본도 있다면 상태바 항목이 중복되지 않게 끕니다.

### 같은 컴퓨터에서 실행

**Settings → Plugins → OpenCodex Usage → OpenCodex location**에서 **This computer**를 선택합니다. 기본값인 `~/.bun/bin/ocx`에 CLI가 없으면 `command -v ocx`로 찾은 절대 경로를 **Local ocx executable**에 입력합니다. CLI가 Node.js 같은 런타임을 사용한다면 Orca 데스크톱의 실행 환경에서도 그 런타임에 접근할 수 있어야 합니다. 이 모드는 SSH, `jq`, `timeout`을 사용하지 않습니다.

### 원격 서버에 접속

**OpenCodex location**을 기본값인 **Remote (SSH)**로 둡니다. 기존 `opencodex-host` 별칭은 그대로 동작합니다. 신규 설정이라면 Orca 데스크톱 컴퓨터의 `~/.ssh/config`에 아래 별칭을 추가하고 호스트명과 사용자명을 바꿉니다.

```sshconfig
Host opencodex-host
    HostName your-server.example.com
    User your-remote-user
```

원격 Linux 서버에는 `~/.bun/bin/ocx`, `/bin/bash`, `/usr/bin/timeout`, `/usr/bin/jq`가 필요합니다. 별도 플러그인을 설치하거나 포트를 추가로 열 필요는 없습니다. 호스트 키는 신뢰할 수 있는 경로로 확인한 뒤 `known_hosts`에 등록하고, 다음 명령이 입력을 요구하지 않고 CLI 버전을 출력하는지 확인합니다.

```sh
/usr/bin/ssh -T -o BatchMode=yes -o StrictHostKeyChecking=yes opencodex-host '"$HOME/.bun/bin/ocx" --version'
```

설정은 다음 갱신부터 적용됩니다. 바로 적용하려면 플러그인 설정의 **Restart**를 사용합니다.

## 상태바 읽기

Codex와 Claude는 활성 계정의 보고된 잔여 한도를 표시합니다. Gemini A/B는 Antigravity 계정 최대 두 개의 Gemini 5시간·주간 한도를 표시합니다. A/B 순서는 서버의 계정 ID순이라 활성 계정이 바뀌어도 그대로입니다. 마우스를 올리면 보고된 리셋 시각을 한국 시간으로 볼 수 있습니다.

`한도 —`는 표시할 수 있는 한도가 없다는 뜻입니다. `조회 실패`가 나오면 선택한 모드에 따라 로컬 실행 파일 경로나 SSH 연결을 확인합니다. 플러그인은 `ocx account list <제공자> --quota --json`을 실행하며 `--refresh`는 사용하지 않습니다. SSH 모드에선 원격에서 한도·상태 필드만 걸러 보내므로 계정 이름, ID, 자격증명, 원본 응답은 전송되지 않습니다. 로컬 모드에서는 원본 응답이 데스크톱 워커 밖으로 나가지 않습니다. 어느 모드에서도 원본을 로그에 기록하거나 Orca 기본 Usage 표시와 OpenCodex 계정 설정을 변경하지 않습니다.

Antigravity 계정은 없어도 됩니다. 플러그인은 기존 계정의 한도만 조회합니다. 계정을 추가하기 전 [서드파티 도구 사용에 대한 OpenCodex의 경고](https://github.com/lidge-jun/opencodex/blob/dev/docs-site/src/content/docs/reference/cli/providers-accounts.md#ocx-login-provider)를 확인하세요.

끄려면 **Settings → Plugins → OpenCodex Usage**에서 비활성화합니다. 플러그인 ID는 폴더에서 설치하면 `local.opencodex-usage`, GitHub에서 설치하면 `onaries.opencodex-usage`입니다.

## 개발 검증

```sh
node --test *.test.mjs
orca plugin validate . --json
```

[MIT 라이선스](LICENSE)를 따릅니다.
