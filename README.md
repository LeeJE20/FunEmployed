# Fun Employed
👉 **[🎮 Play](https://leeje20.github.io/FunEmployed/)** 
<br/><br/>
직업 카드와 지원자 특성 카드를 무작위로 뽑아 즉흥 면접을 진행하는 정적 웹 게임입니다.

## 실행 방법

별도 설치 없이 [index.html](index.html)을 최신 웹 브라우저에서 열면 실행됩니다.

> Google Fonts와 Pretendard 폰트를 불러오므로, 처음 열 때는 인터넷 연결이 필요합니다.

## 플레이 방법

1. 시작 화면에서 Job 카드와 Trait 카드 수를 설정합니다.
2. **Start Interviews**를 눌러 첫 라운드를 시작합니다.
3. 나온 직업과 특성을 조합해 지원자를 만들고 면접을 진행합니다.
4. 필요하면 Job 또는 Traits 카드만 다시 뽑을 수 있습니다.
5. **Next Round**로 다음 지원자를 만들고, **End Game**으로 전체 이력을 확인합니다.

## 카드 데이터 수정

카드는 다음 CSV 파일에서 관리합니다.

- `data/main.csv`: 직업 카드
- `data/sub.csv`: 지원자 특성 카드

CSV를 수정한 뒤에는 아래 명령으로 브라우저용 데이터를 갱신합니다.

```bash
node scripts/convert.js
```

Node.js 18 이상을 권장하며, 외부 패키지는 필요하지 않습니다.

`config/env.yml`에서 게임 제목과 사용할 CSV 파일을 설정할 수 있습니다.

## 폴더 구조

```text
.
├─ index.html                 # 실행 진입점
├─ assets/
│  ├─ css/style.css           # 화면 스타일
│  └─ js/script.js            # 게임 로직
├─ config/env.yml             # 데이터 변환 설정
├─ data/
│  ├─ main.csv                # 직업 카드 원본
│  ├─ sub.csv                 # 특성 카드 원본
│  └─ data.js                 # 브라우저용 자동 생성 데이터
├─ docs/PROJECT_ANALYSIS.md   # 프로젝트 분석 문서
└─ scripts/convert.js         # CSV → data.js 변환기
```

## 주요 기능

- 라운드별 직업·특성 카드 무작위 추첨
- 카드 중복 허용 여부 설정
- 직업/특성별 재추첨과 카운터 표시
- 라운드 타이머 시작·중지 및 라운드 전환 시 초기화
- 카드가 길어질 때 카드별 내부 스크롤 지원
- 게임 종료 후 라운드 이력 확인
