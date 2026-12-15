# fsat decision language model

Astro·React·TypeScript 기반 연구 랜딩페이지입니다. 초록·인트로덕션은 MDX, 연구 탐색기는 Motion·Recharts·Radix Tabs를 사용합니다.

공개 주소: https://jjhang42.github.io/decision-language-model/

현재 화면은 제목 중심의 위계와 넓은 여백, 분할 컨트롤, 시스템 라이트·다크 테마를 적용합니다. 디자인과 최종 검증 결과는 [DESIGN_REFACTOR.md](DESIGN_REFACTOR.md)에 기록했습니다. 색상·표면·글꼴은 `src/styles/tokens.css`에서 조정합니다.

## 개발

Node 24와 호환 npm을 사용합니다. 잠금 파일을 포함하며, 빌드에는 GPU나 원래 연구 폴더가 필요하지 않습니다.

```sh
npm ci
npm run verify:data
npm run check
npm test
npm run build
npm run preview
```

미리보기 경로는 `http://127.0.0.1:4321/decision-language-model/`입니다. 개발 서버는 `npm run dev`로 시작합니다. 테스트는 설치된 Chrome의 격리된 프로필을 사용하며 `npm run test:e2e`로 실행합니다.

이미 실행 중인 미리보기나 배포 URL을 검사할 때는 `TEST_BASE_URL` 환경 변수로 주소를 지정합니다. 이때 테스트가 별도 서버를 시작하지 않습니다. 예: `TEST_BASE_URL=https://jjhang42.github.io/decision-language-model/ npm run test:e2e` (PowerShell에서는 `$env:TEST_BASE_URL`로 지정).

## 수정 위치

- `src/content/`: 초록·서론 전문과 웹용 요약.
- `src/components/ResearchExplorer.tsx`: 탭·모델·공유 상태.
- `src/components/explorer/`: 경로 재생, 지연·품질, 문턱, 사례 화면.
- `src/data/`와 `public/data/`: 공개용 집계·곡선·선별 사례.
- `src/styles/`: 공통 타이포그래피·색·반응형 스타일.

원래 연구 자료를 보유한 관리자는 `RESEARCH_PROJECT_ROOT`로 원본 위치를 지정하고 `npm run content:sync`로 콘텐츠와 공개 데이터를 갱신할 수 있습니다. 원고는 변경하지 않습니다. 이 명령은 연구 기록을 공개 필드로 변환하며 원시 생성 로그·모델 사고 과정·가중치·개인 경로는 복사하지 않습니다. 갱신 후 데이터·상태·브라우저 검사를 다시 수행합니다.

## 해석

문턱 탐색과 사례 선택은 저장된 관측값을 읽습니다. 실시간 모델 추론이 아닙니다. 고정 정책 D 외 문턱에는 측정하지 않은 전체 요청 지연을 표시하지 않습니다. 판단 일치율·규칙 정답률·JSON 반환율을 구분하고, Qwen의 미완료 1건을 전체 분모에 보존합니다.

## 배포

저장소 루트의 `.github/workflows/deploy.yml`이 `web/`의 검사·빌드 결과를 Pages로 게시합니다. 저장소 이름과 `astro.config.mjs`의 `base`를 유지하면 기존 제출 URL이 유지됩니다. 워크플로의 `check`, 데이터 계약, 빌드 자산·용량 검사가 실패하면 배포하지 않습니다.

Astro의 SVG 빌드 도구에 포함된 `css-what`의 알려진 문제를 피하기 위해 `8.1.0`을 override했고 빌드로 호환성을 확인합니다. Astro 명령은 프로젝트 래퍼에서 telemetry를 비활성화하며 사용자 전역 설정을 변경하지 않습니다.

## AI 사용

콘텐츠 구성·프런트엔드 구현·저장 데이터 변환·검사에 Codex를 사용했습니다. 사이트 제작 중 새 모델 학습이나 GPU 추론을 수행하지 않았습니다. 연구 결과는 출처 버전이 기록된 기존 실험 자료에 근거합니다.
