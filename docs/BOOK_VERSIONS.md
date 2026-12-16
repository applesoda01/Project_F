# 기획 안내서 버전과 배포

> **2026-12-16 「앞으로 고치는 곳」을 V7로 (사용자 12-16 「1. 예」 · 설계 1호 · 결정 42-375):** V6 책에서만 고쳐 오던 부록 H(직접 해 본 판의 버그 목록 · P-43까지)를 V7 책(`docs/book-v7/src/appendix/playbugs_2026-12-07.md`)으로 한 번 옮겼다. **앞으로 부록 H는 V7 책에서만 고친다.** V6 책은 닫힌 모습 그대로 두고, V6 진행판은 옮기지 않는다(V7에는 V7 진행판이 따로 있음). V7의 판에서 찾은 것은 새 쪽 「V7 버그 리포트」(`docs/book-v7/src/bugs-v7.md` · 12-16)에 적는다. 만든 책(`docs/book/v7/`)은 개발 2호가 「한 일」을 올릴 때마다 다시 짓는다(결정 42-373).

> **2026-12-10 10:35 V7에 「개선 기획서」를 넣음 (사용자 요청 · 설계 1호):** 사용자가 12-09 18:52에 건네신 「개선 기획서 초안 3 — 길드의 환경이 모험가를 키운다」 8쪽을 V7의 새 장(`docs/book-v7/src/improve/` — 첫 쪽 + 01 ~ 07)으로 옮기고, 12-10에 정한 것(결정 42-215 ~ 42-219)을 반영했다. **이 기획서가 V7의 최신 방향이고, 「석 달마다 침공」(`src/raid/`)은 그 앞 버전**이다(차례에 「앞 버전」으로 표시). 글의 원본은 책이고, 화면 시안의 그림은 `docs/design/improve_draft3_1209/`(초안 3 그대로)에서 본다. V7 진행판(`docs/progress/v7.json`)도 12-09 19:00에 이 기획서로 다시 짰다. **책(`docs/book/v7/`)은 아직 다시 짓지 않았다** — 설계 1호의 작업 공간에는 책을 짓는 도구가 없어, 다음에 책을 짓는 세션이 지어야 새 장이 보인다.

> **2026-12-09 V7 추가 (사용자 요청 · 17:39 「우선 책 v7로 올리고 준비하자」 · 17:41 「나로 진행하자」):** V6을 그대로 복사해 **V7**(`docs/book-v7/` → `docs/book/v7/`)을 만들고, 12-09의 새 방향(석 달마다 침공 · 척후 · 약점 1.5배 · 육성 > 경영)과 유키에게 줄 지시문을 새 장(`src/raid/README.md` — 원본 `docs/design/석달마다_침공_2026-12-09.md`를 옮긴 것)으로 넣었다. V7은 V6 대비 변경을 **청록색**으로 표시한다(`data-book-version=v7`). **다만 진행판(`progress.md` — `progress-gen.mjs`가 씀)과 부록 H(직접 해 본 판의 버그 목록)는 당분간 V6에서 고친다** — 설계 1호 쪽의 일이 V6에 남아 있고, 새 방향을 설계 1호께 알리는 때는 사용자가 정한다(12-09 16:27). 그때 V6의 바뀐 것을 V7로 한 번 옮기고 「앞으로 고치는 곳」을 V7로 바꾼다. **V7에는 따로 「V7 진행판」이 있다**(2026-12-09 사용자 17:48 · 석 달마다 침공만 셈 — 원본 `docs/progress/v7.json` · `node docs/tools/progress-gen.mjs v7`). V6 진행판은 지금까지처럼 `node docs/tools/progress-gen.mjs`.

> **2026-11-26 V6 추가 (사용자 요청):** V5를 그대로 복사해 **V6**(`docs/book-v6/` → `docs/book/v6/`)를 만들었다. V5의 12장(경영 · 육성 개편안 19쪽)을 각 장의 「새 설계」 쪽으로 옮겨 합치고, 맨 앞에 「새 설계 한눈에」, 개발 장에 「V6 개편 개발 관리」를 넣었다. V5는 2026-11-26 회의 때의 모습으로 보존한다. V6는 V5 대비 변경을 주황색으로 표시한다. 새 규칙은 게임 미반영이고 값은 모두 [임시]다.

> **2026-11-18 V3 추가 (사용자 요청):** V2는 처음 공유된 상태(`1755881`, 11-17 14:03)로 되돌려 보존하고, 그 뒤 Claude가 수정 · 기록 · 반영한 내용은 **V3**(`docs/book-v3/` → `docs/book/v3/`)로 옮겼다. V3는 V2 대비 변경을 **파란색**으로 표시한다. **앞으로 책 수정은 V3에만** 한다. 문서 검사는 V1 → V2(`book-preservation-exceptions.json`)와 V1 → V3(`book-preservation-exceptions-v3.json`)를 각각 확인한다.

> **2026-11-24 V5 추가 (사용자 요청):** V4를 그대로 복사해 **V5**(`docs/book-v5/` → `docs/book/v5/`)를 만들고, 2026-11-24 설계 대화의 경영 · 육성 개편 15항목 목록을 새 장(`src/plan/README.md`)으로 넣었다. V5는 V4 대비 변경을 **보라색**으로 표시한다(`data-book-version=v5`). **앞으로 책 수정은 V5에만** 한다. 항목별 세부 기획은 `src/plan/` 아래에 한 쪽씩 추가한다. 바로 처리할 개선 · 버그는 책이 아니라 `docs/todo1124.md`에 둔다.

> **2026-11-19 V4 추가 (사용자 요청):** V3를 그대로 복사해 **V4**(`docs/book-v4/` → `docs/book/v4/`)를 만들고, 결정 36(시세 경제 도입)과 소재 시장 · 식당 순환 제안(`docs/design/proposal_market_v1.md`)을 넣었다. V4는 V3 대비 변경을 **초록색**으로 표시한다(`data-book-version=v4`). **앞으로 책 수정은 V4에만** 한다. 문서 검사는 V1 → V4도 V3 예외 목록(`book-preservation-exceptions-v3.json`)으로 확인한다.

## 저장소에 보관하는 HTML

- 최신 열람 파일: `docs/book/v7/index.html` (V7 석 달마다 침공). V6 개편 반영판: `docs/book/v6/index.html`(진행판 · 부록 H는 당분간 여기). V5 경영 · 육성 개편안: `docs/book/v5/index.html`. V4 시장 제안판: `docs/book/v4/index.html`. V3 반영판: `docs/book/v3/index.html`. V2 개선안 원본 열람: `docs/book/v2/index.html`.
- 버전 선택용 원본 HTML: `docs/book/v1/index.html`.
- 공통 파일: `docs/book/_book-ui.css`, `docs/book/_book-ui.js`.
- 기존 `docs/book/src`, `book.toml`, `theme` 원고·설정은 유지한다.

최신 생성 폴더를 위 위치로 이동했고 `dist`의 이전 책 미리보기·ZIP은 제거했다. 다운로드할 때는 두 버전과 공통 파일을 포함한 `docs/book` 폴더를 함께 받는다. HTML만 옮기면 스타일·이미지·검색·버전 선택 링크가 끊긴다. Mermaid 그림은 기존 CDN을 사용하므로 인터넷 연결이 필요하다.

이 파일은 GitHub 저장소 보관용이다. Pages 등 배포 기능은 사용하지 않는다. 원고 수정 뒤에는 별도의 임시 폴더로 빌드·검증한 다음 이 열람 파일을 갱신하고 임시 산출물을 정리한다. V1 원고와 V2 원고는 재생성에 필요한 소스이므로 HTML과 구분해 유지한다.

## 원고

- `docs/book-kairo/`: **카이로소프트 게임 조사 책**(2026-12-02 · 기획 안내서의 판이 아님 · `build-books.mjs`와 따로 `mdbook build docs/book-kairo` → `docs/book/kairo/`).

- `docs/book/`: 원본 v1. `6df6325` 기준 파일 보존.
- `docs/book-v2/`: 안내서 v2 (처음 공유된 개선안, 보존). 기존 `docs/design/v2/` 재분류 기획서와 다른 버전 체계.
- `docs/book-v3/`: 안내서 v3 (V2 이후 Claude 반영판 · 보존).
- `docs/book-v4/`: 안내서 v4 (소재 시장 · 식당 순환 제안판 · 보존).
- `docs/book-v5/`: 안내서 v5 (경영 · 육성 개편안 · 2026-11-26 회의 때의 모습으로 보존).
- `docs/book-v6/`: 안내서 v6 (개편 반영판 · **진행판 · 부록 H는 당분간 여기서 수정**).
- `docs/book-v7/`: 안내서 v7 (석 달마다 침공 · 2026-12-09 · 새 방향의 장은 여기서 수정).
- `docs/book-v2/src/changes.md`: 기능 ID별 변경 비교.
- `docs/book-v2/src/features.md`: 버전별 기능·기획 상태·게임 구현 상태.
- `docs/references/guild-economy-contracts-2026-11-16/original.html`: 첨부 원문 보관. 책에 별도 장으로 게시하지 않는다.
- `docs/book-v2/src/assets/ui/`: 기존 리소스 JPG 예시와 사용자 화면 기반 PNG 시안. 관련 본문에 삽입한다.
- `docs/tools/render-book-mockups.ps1`: `book-mockups.json`으로 초기 JPG 예시만 재생성한다. 새 PNG 시안은 이 스크립트 대상이 아니다.

새 제안을 수록했다고 게임 구현 상태를 완료로 바꾸지 않는다. 확정 시 결정 근거, 구현 시 코드 커밋과 검증 결과를 별도 기록한다.

## 로컬 미리보기

Node 20.12 이상과 mdBook 0.4.40을 사용한다. `MDBOOK` 환경 변수로 실행 파일 경로를 지정할 수 있다.

```powershell
$env:MDBOOK = 'C:\path\to\mdbook.exe'
node --test docs/tools/*.test.mjs
node docs/tools/build-books.mjs --out dist/book-preview
```

출력 폴더는 새 폴더 또는 빈 폴더여야 한다. 재생성할 때는 다른 출력 경로를 주거나 기존 결과를 따로 옮긴다. 빌드 도구는 기존 출력물을 삭제하거나 덮어쓰지 않는다.

`dist/book-preview/index.html`을 열면 v1, `v2/index.html`은 개정판이다. HTML·CSS·검색 파일 전체가 한 묶음이다. 폴더를 통째로 배포하며 HTML 파일만 따로 옮기지 않는다. Mermaid는 기존처럼 외부 CDN을 사용하므로 인터넷 연결이 필요하다.

## 기존 URL 유지

main 배포에 이 변경을 반영하면 다음 구조가 생성된다. **현재 배포 완료를 뜻하지 않는다.**

| 경로 | 내용 |
| --- | --- |
| `/Project_F/book/` 및 기존 장 주소 | v1 내용 유지 + 버전 링크 |
| `/Project_F/book/v1/` | v1 명시적 주소 |
| `/Project_F/book/v2/` | 개선안 v2 |
| `/Project_F/book/v2/changes.html` | 변경 비교표 |

기존 v1 원고에 메뉴를 삽입하지 않고 생성 HTML에만 메뉴를 넣는다. 같은 장을 선택하며 v2에만 있는 장은 v1 첫 페이지로 이동한다. 검색 색인은 판별로 따로 생성한다.

## 읽기 화면

우측 상단 V1/V2 드롭다운으로 버전을 선택하고, 옆의 버전 이력 메뉴에서 발행 기록을 확인한다. 기능 관리 문서는 유지하지만 도구 모음과 목차의 기능 관리 버튼은 표시하지 않는다. 버전 이력도 목차 대신 우측 메뉴로 이동했다.

v2의 변경된 목차와 본문은 붉은색 및 ‘변경’ 표식으로 구분한다. 붉은 목차를 누르면 요약 창이 열리고 ‘문서 열기’로 이동한다. Ctrl/Command 클릭은 원래 링크를 새 탭으로 여는 동작을 유지한다. 본문 변경 영역은 클릭하거나 ‘변경 요약’ 버튼으로 열 수 있다. 기존 본문의 일반 링크는 그대로 이동한다.

요약 창은 V1/V2 차이, 이유, 기획·게임 구현 상태를 짧게 보여 준다. 닫기 버튼, Escape, 바깥 클릭으로 닫는다. 드롭다운과 요약 버튼은 키보드로 조작할 수 있다. 원본에서 그대로 이어받은 문단과 공통 출처 안내는 변경 표시에서 제외한다.

비교는 생성 HTML의 문단·표·목록·이미지 단위다. 표는 변경된 행만, 목록은 변경된 항목만 붉게 표시한다. 문단은 문단 단위이며 문자·단어 단위 diff는 아니다. 요약은 `changes.md`의 기능별 기록과 해당 문서의 기능 ID를 사용한다. 게임 규칙이 아닌 새 참고 문서는 문서 추가로 설명한다. 관련 파일은 `docs/tools/book-changes.mjs`, `book-ui.css`, `book-ui.js`다.

## 다른 브랜치의 미리보기

`fix_proto_design` push 또는 관련 PR에서 `기획 안내서 미리보기` workflow가 HTML 산출물 ZIP을 만든다. Actions 실행 화면에서 `book-preview-<커밋>`을 받는다. 브랜치 push 전에는 원격 실행이 발생하지 않는다. 이 workflow는 Pages를 배포하지 않으며 기존 공개 사이트에 영향을 주지 않는다.

GitHub Pages는 저장소당 프로젝트 사이트 하나다. 브랜치 이름만 바꿔서 배포하면 별도 사이트가 생기는 것이 아니라 기존 사이트의 배포물이 교체된다.

별도 주소가 필요하면 다음 중 선택한다.

1. **같은 Pages의 하위 경로**: main의 전체 사이트와 특정 브랜치의 문서 결과를 하나의 산출물로 묶어 `/Project_F/previews/fix_proto_design/book/`에 게시한다. main 업데이트 때도 이 경로를 재생성해야 하며, 기존 main 배포와 같은 동시 실행 제어 아래 하나의 배포 파이프라인에서 관리해야 한다. 현재 workflow에는 이 자동 공개 기능을 추가하지 않았다.
2. **독립 호스팅 또는 별도 저장소 Pages**: 이 브랜치의 문서 산출물만 다른 사이트로 게시한다. 기존 Pages 배포와 충돌하지 않는다. 별도 사이트/호스팅 설정이 필요하다.

이 책의 버전 링크는 상대 경로라 두 방식 모두 같은 산출물을 사용할 수 있다. 실제 공개 URL·호스팅 설정·배포 권한 변경은 별도 작업이다. 이번 변경의 `최신 빌드` workflow에는 main에서만 실행하는 조건을 추가했다. 기능 브랜치에서는 전용 문서 미리보기 workflow를 사용한다. 변경 전 workflow에는 이 보호 조건이 없으므로 오래된 브랜치에서 수동 실행하지 않는다.

근거: [Pages 사이트 종류와 저장소당 제한](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), [Actions를 이용한 Pages 배포](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## V1 전체 보존 검사

`docs/tools/audit-book-preservation.mjs`가 V1의 61개 원문 페이지와 기존 목차 경로를 검사한다. 개선안과 직접 관련된 25개 원문 교체만 `book-preservation-exceptions.json`에 사유와 함께 기록한다. 추가 누락이나 낡은 예외가 생기면 테스트가 실패한다. 페이지별 대조 결과는 `docs/book-v2-preservation-audit.md`에서 확인한다.

## 문서 병합 시 공개 배포 제외

`main.yml`의 main push는 `docs/**`, `.gitattributes`, `.github/workflows/**`만 변경한 경우 실행하지 않는다. 따라서 이 기획서·HTML 병합은 저장소에 반영되며 Pages를 배포하지 않는다. 게임 파일 변경이나 명시적 수동 실행에 대한 기존 배포 기능은 유지한다.
