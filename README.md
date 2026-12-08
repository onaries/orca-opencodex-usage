# OpenCodex Usage for Orca

Mac용 Orca 상태바에서 원격 OpenCodex의 Codex(`openai`), Claude(`anthropic`), Antigravity(`google-antigravity`) 계정에 남은 한도(%)를 확인할 수 있다. Mac의 Orca 1.4.248 이상, SSH로 접근할 수 있는 OpenCodex 호스트가 필요하다. 원격 호스트에는 Orca 플러그인이나 추가 서비스가 필요하지 않다.

## 표시 항목

| 상태 | 하단 상태바 및 툴팁 |
| --- | --- |
| 시작 | 제공자 이름과 `…` 표시 |
| 정상 | 예시: `Claude · 5시간 89% · 주간 66% 남음`. 보고된 창만 표시한다. |
| Antigravity | `Gemini A`, `Gemini B` 각각 5시간·주간 한도만 표시한다. |
| 툴팁 | 보고된 창별 잔여율과 리셋 시각(KST). 활성 Gemini 계정을 표시한다. |
| 확인 가능한 한도 없음 | `한도 —`. 계정이 없거나 한도 창을 확인할 수 없을 때 표시한다. |
| SSH 오류, 시간 초과, 잘못된 응답 | `조회 실패`. 다음 주기에 재시도한다. |

기존 SSH 연결로 `ocx account list <제공자> --quota --json`을 호출한다. Codex·Claude는 활성 계정, Antigravity는 원격 호스트에서 계정 ID순으로 정렬한 두 계정을 표시한다. 활성 계정이 바뀌어도 Gemini A/B 순서는 유지된다. 보고된 사용률을 `100 − 사용률`로 바꿔 표시한다. 5분마다 갱신하며, 서버의 한도 캐시를 강제로 갱신하지 않는다. 계정 이름, ID, 토큰 또는 원본 응답은 Mac으로 보내지 않는다.

## Mac에 적용

1. Mac의 SSH 설정에서 `opencodex-host` 별칭을 이미 신뢰하는 원격 OpenCodex 호스트에 연결한다. 해당 호스트에는 `~/.bun/bin/ocx`, `/bin/bash`, `/usr/bin/timeout`, `/usr/bin/jq`가 필요하다. 아래 명령으로 비대화형 연결과 OpenCodex CLI를 확인한다. 호스트 키 검사와 비대화형 인증은 기존 SSH 설정을 사용한다.

   ```sh
   /usr/bin/ssh -T -o BatchMode=yes -o StrictHostKeyChecking=yes opencodex-host '"$HOME/.bun/bin/ocx" --version'
   ```

2. 저장소를 Mac에 복제하고 저장소 루트에서 `orca plugin install "$PWD" --environment local`을 실행한다. Orca가 표시하는 `trusted-worker` 권한을 검토하고 승인한다. Orca는 설치한 사본을 관리한다. Worker는 기존 SSH 연결을 통해 고정된 조회 명령을 실행하고 잔여 한도 표시용 필드만 가져온다.
3. Orca 하단에 Codex, Claude, Gemini A/B 숫자가 들어오는지 확인한다. 기존 **Claude Usage** 표시가 켜져 있으면 하단 상태바 우클릭 메뉴에서 끌 수 있다. 이 플러그인은 기본 Usage 팝오버, Claude 계정, Anthropic 사용량 조회 설정을 변경하지 않는다.

되돌리려면 `orca plugin disable local.opencodex-usage --environment local`로 플러그인을 끄고 상태바 메뉴에서 **Claude Usage**를 다시 켠다.

## 검증

```sh
node --test usage.test.mjs
orca plugin validate . --json
orca plugin test . --json  # Run with the Mac desktop bundle; the server-only bundle lacks its test loader.
```
