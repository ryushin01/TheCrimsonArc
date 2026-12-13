// 모델 폴더(저장소 맨 위 models/)의 파일 목록을 빌드·개발 서버가 읽어 바꿔 쓸 모델을 고릅니다.
// import.meta.glob이라 목록을 손으로 적지 않아도 되고, 폴더에 파일을 넣으면 개발 서버는 바로, 빌드는 다음 빌드부터 반영합니다.

import { pickCustomModel } from './custom-model'

/** 바꿔 쓸 모델(없으면 null → 코드로 만든 기본 시계) */
export const CUSTOM_MODEL = pickCustomModel(
  // ?url: 파일 내용 대신 주소만 받습니다(eager라도 모델 데이터는 번들에 들어가지 않음). 설명 문서는 뺍니다.
  import.meta.glob<string>(['/models/*', '!/models/*.{md,txt}'], {
    query: '?url',
    import: 'default',
    eager: true,
  }),
)
