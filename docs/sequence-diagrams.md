# 시퀀스 다이어그램

The Crimson Arc의 주요 흐름을 순서대로 그렸습니다. 서버가 없으므로 모든 참여자는 브라우저 안(화면 스레드, Web Worker, 서비스 워커, 브라우저 저장소)과 GitHub Pages의 정적 파일입니다. 구성은 [아키텍처](ARCHITECTURE.md), 캔버스 원칙은 [Canvas 렌더링 노트](canvas.md), 배포·오프라인은 [배포](DEPLOYMENT.md)에 있습니다. GitHub는 Mermaid 블록을 그림으로 보여 줍니다.

## 1. 첫 방문: 인트로와 첫 화면 로딩

인트로(조디악 다이얼)는 `shouldShowIntro`가 동작 줄이기·`?intro`·공유 주소·새로 고침·이번 탭에서 본 적 있는지로 정하고(`pages/home/lib/intro.ts`), 네이티브 `<dialog>`의 `showModal()`로 엽니다. 시계 시퀀스 192장은 핵심 프레임(8장마다 한 장)만 먼저 받고, 12초가 지나도 다 못 받으면 첫 화면을 그대로 엽니다(`sequence-frames.ts`). 히어로 캔버스는 되면 OffscreenCanvas + Worker로, 안 되면 메인 스레드로 그립니다(`hero-canvas.ts`).

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant H as HomePage
  participant I as Intro(<dialog>)
  participant SS as sessionStorage
  participant F as SequenceFrames
  participant GP as GitHub Pages(public/)
  participant W as hero.worker

  U->>H: / 열기
  H->>SS: crimson-arc:intro 읽기(readIntroEnv)
  alt 인트로를 보여 줌
    H->>I: showModal()(뒤 페이지 비활성, Esc로 건너뜀)
    U->>I: 입장하기·스크롤·누르기
    I->>SS: markIntroSeen
  end
  H->>F: 핵심 프레임 받기(0, 8, 16, … 와 마지막)
  F->>GP: 시퀀스 이미지 요청
  GP-->>F: 프레임(받을 때마다 loadStore 진행률)
  alt 12초 안에 다 못 받음
    F->>H: 첫 화면은 열고 나머지는 계속 받음
  end
  H->>W: transferControlToOffscreen + init(지원할 때)
  alt Worker를 못 띄우거나 오류
    H->>H: 같은 메시지로 메인 스레드 렌더러로 바꿈
  end
```

## 2. 스크롤 시퀀스(360도 회전·분해)

스크롤을 시작하면 나머지 프레임을 간격을 좁혀 가며 받고, 플레이어는 받아 둔 가장 가까운 두 장으로 그려 끊기지 않게 합니다(`sequence-player.ts`의 `bracketFrames`). 스크롤은 lenis가 부드럽게 만듭니다.

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant L as lenis(스크롤)
  participant P as SequencePlayer
  participant F as SequenceFrames
  participant C as 캔버스(DPR 맞춤)

  U->>L: 스크롤
  L->>F: 시퀀스 구간에 들어오면 나머지 프레임 받기 시작
  loop 매 프레임(requestAnimationFrame)
    L->>P: 진행도(0~1)
    P->>F: bracketFrames(진행도)
    F-->>P: 받아 둔 앞뒤 두 장과 비율
    P->>C: 두 장 사이를 그림
  end
  F--)P: 새 프레임 도착(subscribe) → 더 가까운 장으로 다시 그림
```

## 3. 구성기 조합과 공유 주소

구성기 상태는 Jotai이고, 조합(문자판·케이스·스트랩·조명)과 보는 방향은 따로 저장하지 않고 주소 검색어에서 읽는 파생 atom입니다(`pages/home/model/configurator.ts`, `config-url.ts`). 쓸 때는 `replaceState`로 지금 기록만 고치며, 모르는 값은 기본값으로 둡니다(외부 입력 검사).

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant O as 견본 라디오(OptionGroup)
  participant A as watchConfigAtom
  participant Loc as locationAtom(jotai-location)
  participant URL as 주소(?dial=…&case=…)
  participant S as 3D 무대(R3F, frameloop=demand)

  U->>O: 견본 고르기(네이티브 라디오, 키보드 가능)
  O->>A: set(바꾼 항목)
  A->>Loc: 바꾼 항목만 검색어에 씀(다른 매개변수·#구간 유지)
  Loc->>URL: history.replaceState
  URL-->>A: readConfig(허용 목록 밖은 기본값)
  A-->>S: 조합 → 재질·모델 갱신(멈춤이면 바뀔 때만 그림)
  U->>O: 조합 링크 복사(ShareLink)
  O->>O: shareUrl(조합) → 클립보드, role="status"로 알림
  Note over URL: 받은 사람이 주소를 열면 같은 조합으로 #colors가 열림(인트로 생략)
```

## 4. 편집기 소개에서 이미지 열기 → 스튜디오로 넘기기

편집기 소개(`/editor/`)에서 연 이미지는 픽셀 아트로 바꾼 뒤(움직이는 GIF면 Worker에서 GIF로 다시 인코딩), IndexedDB `crimson-arc`에 잠시 맡기고 스튜디오로 이동합니다. 스튜디오는 받아 가면서 보관소에서 지웁니다(`features/import-image/lib/handoff.ts`). IndexedDB에는 Blob 대신 ArrayBuffer를 넣습니다(Safari).

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant D as OpenDemo(/editor/)
  participant E as encode.worker(GIF)
  participant DB as IndexedDB(crimson-arc)
  participant S as StudioPage(/studio/)

  U->>D: 이미지 파일 열기(끌어다 놓기·고르기)
  D->>D: 형식·크기 검사(ImageDropzone), 잘못되면 원인과 방법 안내(role="alert")
  alt 움직이는 GIF
    D->>E: encodeGif(픽셀화한 프레임)
    E-->>D: GIF 바이트
  else 정지 이미지
    D->>D: PNG로 만듦
  end
  D->>DB: handOffImage(file)
  alt 맡기지 못함(브라우저 저장소를 쓸 수 없음)
    D-->>U: 스튜디오에서 직접 열라는 안내
  else 맡김
    D->>S: location.assign(/studio/?open=1)
    S->>DB: receiveHandedOffImage
    DB-->>S: 파일(받으면 지움)
    S-->>U: 레이어로 열어 편집
  end
```

## 5. 오프라인(서비스 워커)

프로덕션 빌드는 `src/app/lib/serviceWorker.ts`가 `sw.js`를 등록합니다. 빌드가 `scripts/service-worker.js`에 미리 받을 파일 목록과 버전을 넣어 `dist/sw.js`로 씁니다(`vite.config.ts`). 캐시 이름은 `crimson-arc:`로 시작하고 Storybook과 범위 밖은 건드리지 않습니다.

```mermaid
sequenceDiagram
  autonumber
  participant P as 페이지
  participant SW as 서비스 워커(sw.js)
  participant C as Cache Storage(crimson-arc:)
  participant GP as GitHub Pages

  P->>SW: register(sw.js, scope=BASE_URL)
  SW->>GP: install: 페이지·자산 미리 받기
  SW->>C: 담기, skipWaiting
  SW->>C: activate: 옛 버전 캐시 지우기, clients.claim
  P->>SW: postMessage(cache-loaded, 이미 받은 시퀀스 프레임 주소)
  SW->>C: 없는 것만 받아 담기
  P->>SW: 페이지 이동(navigate)
  SW->>GP: 네트워크 먼저
  alt 연결 끊김
    SW->>C: 미리 받은 페이지(끝 빗금 없는 주소·없는 페이지는 404.html)
  end
  P->>SW: 그 밖의 요청
  alt assets/ 아래(해시 붙은 빌드 자산)
    SW->>C: 캐시 먼저, 없으면 받아서 담기
  else 나머지(시퀀스 이미지 등)
    SW->>GP: 네트워크 먼저, 끊기면 캐시
  end
```
