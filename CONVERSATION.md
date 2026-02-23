# 대화 내역 (Conversation Log)

cleanup-node-modules 프로젝트 개발 과정에서의 주요 대화와 결정 사항입니다.

---

## 1. 초기 요청

**요구사항:**
- 특정 경로 안의 `node_modules`를 찾아 삭제하는 Node.js CLI 유틸리티
- 오픈소스 공개 → README 필수
- 끝나면 몇 개 파일 지워졌는지, 얼마나 용량이 돌아왔는지 계산 (임팩트 있게)
- 테스트 코드 포함
- MIT 라이센스
- 최대한 많은 이모지

**결과:** 기본 구조 생성 (index.js, lib/cleanup.js, test, README, LICENSE)

---

## 2. README Features 수정

**요청:** "trivial한 게 많다. 덜 AI가 쓴 것처럼. 과도한 이모지는 유지"

**변경:**
- "Zero dependencies", "Fully tested", "CLI & Programmatic" 등 당연한 항목 제거
- 구어체로 자연스럽게: "끝나면 얼마나 지웠는지 쏙", "하위 폴더까지 다 뒤져서"

---

## 3. 성능 개선 – 병렬화

**요청:** "너무 느리다. 병렬화 할 수 있나요?"

**변경:**
- `fs.promises` (async/await) 사용
- `findNodeModules`: 하위 디렉터리 탐색을 `Promise.all`로 병렬
- `getDirectoryStats`: 같은 디렉터리 내 항목들을 `Promise.all`로 병렬
- `cleanupNodeModules`: 여러 node_modules의 stats 수집·삭제를 `Promise.all`로 병렬

---

## 4. cli-progress 추가

**요청:** "그래도 느립니다. cli-progress 추가"

**변경:**
- Scanning / Deleting 2단계 진행 바
- `--verbose` 사용 시에는 진행 바 대신 상세 로그

---

## 5. 디렉터리 나열 & -y 옵션

**요청:** "어떤 디렉터리를 지우는지 나열하고, -y 옵션 추가 (y 없으면 confirmation, 있으면 바로 진행)"

**변경:**
- 삭제 대상 디렉터리 목록 출력 (경로, 파일 수, 용량)
- `-y` / `--yes`: 확인 없이 바로 삭제
- `-y` 없음: `Delete these directories? (y/N)` 확인 후 진행
- `confirmBeforeDelete` 콜백으로 스캔 1회만 수행

---

## 6. README 업데이트

**요청:** "이에 맞게 리드미 업데이트"

**변경:**
- Features에 디렉터리 나열, -y 확인 플로우 반영
- Sample Output에 확인 프롬프트 예시 추가
- Important Notes에 CI/스크립트용 -y 사용 안내

---

## 7. 테스트 코드 업데이트

**요청:** "테스트 코드도 필요시 업데이트"

**추가 테스트:**
- `confirmBeforeDelete`가 false 반환 시 삭제 안 함
- `confirmBeforeDelete`가 true 반환 시 삭제 수행
- `summary.paths`에 path, size, fileCount 포함 여부

---

## 8. 심볼릭 링크 용량 이슈

**요청:** "심볼릭링크로 연결된 파일 용량을 실제 파일로 잘못 읽는 이슈 수정"

**원인:** `stat()`이 심볼릭 링크를 따라가서 대상 파일 크기를 반환

**변경:**
- `getDirectoryStats`에서 `stat` → `lstat` 사용
- 심볼릭 링크: 경로 문자열 길이만 사용 (실제 디스크 사용량에 가깝게)
- 디렉터리 심볼릭 링크: 따라 들어가지 않아 중복 계산 방지

---

## 9. ENOTEMPTY 에러

**에러:** `ENOTEMPTY: directory not empty, rmdir '.../node_modules/.pnpm/date-fns@4.1.0/'`

**원인:** pnpm의 심볼릭 링크 구조에서 `fs.rm` recursive 삭제 시 발생

**1차 시도:** rimraf 패키지 사용 (Node 20+ 필요)

**2차 요청:** "rimraf를 안 쓰고 구현하는 건 힘든가요?"

**직접 구현:**
```
1. lstat으로 타입 확인 (심볼릭 링크 따라가지 않음)
2. 파일/심볼릭 링크 → unlink
3. 디렉터리 → 자식들 먼저 삭제 후 rmdir
```
- 항상 빈 디렉터리만 `rmdir` → ENOTEMPTY 방지
- rimraf 제거, Node 14+ 지원 유지

---

## 최종 기술 스택

| 항목 | 선택 |
|------|------|
| 의존성 | cli-progress (진행 바만) |
| Node | >=14.0.0 |
| 삭제 방식 | 수동 재귀 (unlink → rmdir) |
| 병렬화 | Promise.all |
| 심볼릭 링크 | lstat 기반 처리 |

---

## 구현에 걸린 시간

트랜스크립트 파일의 생성/수정 시간 기준:

| 구분 | 시각 |
|------|------|
| 시작 (파일 생성) | 2026-02-23 17:54:29 |
| 마지막 수정 | 2026-02-23 18:12:22 |
| **경과** | **약 17분 53초** |

> 메시지별 타임스탬프는 없어 파일 시스템의 생성/수정 시간으로 추정한 값입니다.
