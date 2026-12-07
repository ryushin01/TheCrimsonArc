// 홍보 페이지에서 연 파일을 스튜디오 페이지로 넘기는 '인계'입니다. 두 페이지는 서로 다른 문서라 IndexedDB에 잠깐 맡기고 받아 갑니다.

import { stashBlob, takeStashedBlob } from '@/shared/lib/storage'

// 맡길 때 쓰는 보관 키
const KEY = 'open-in-studio'

/** 스튜디오 주소에 붙여 '넘겨받을 이미지가 있다'고 알리는 검색어 */
export const HANDOFF_PARAM = 'open'

// 홍보 페이지에서 연 파일을 스튜디오로 넘기려고 잠시 맡깁니다. 저장에 실패하면 false.
/** 홍보 페이지에서 연 파일을 스튜디오로 넘기려고 잠시 맡깁니다. */
export function handOffImage(file: File): Promise<boolean> {
  return stashBlob(KEY, file)
}

// 맡겨 둔 파일을 받습니다. 없으면 null (받으면 보관소에서 지웁니다)
/** 맡겨 둔 파일을 받습니다. 없으면 null */
export async function receiveHandedOffImage(): Promise<File | null> {
  const blob = await takeStashedBlob(KEY)
  if (!blob) return null
  // File이 아니라 Blob으로 돌아오는 브라우저도 있어 File로 감쌉니다.
  return blob instanceof File
    ? blob
    : new File([blob], 'image', { type: blob.type })
}
