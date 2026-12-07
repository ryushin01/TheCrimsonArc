// 만든 파일(Blob)을 사용자 컴퓨터로 내려받게 하는 도구입니다. 서버 없이 브라우저 안에서만 처리합니다.

/** 파일을 내려받게 합니다. 브라우저가 팝업·자동 다운로드를 막지 않도록 사용자가 누른 버튼의 처리 안에서만 부르세요. */
export function downloadBlob(blob: Blob, fileName: string): void {
  // Blob(메모리 속 파일)을 가리키는 임시 주소(blob:...)를 만듭니다.
  const url = URL.createObjectURL(blob)
  // download 속성을 가진 링크를 만들어 눌러 주면 브라우저가 그 주소를 열지 않고 파일로 저장합니다.
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.rel = 'noopener'
  // Firefox는 문서에 붙어 있는 링크만 눌러 주므로 잠깐 붙였다가 바로 뗍니다.
  document.body.append(link)
  link.click()
  link.remove()
  // 임시 주소는 직접 풀어 주지 않으면 페이지를 닫을 때까지 메모리에 남습니다. 저장이 시작될 시간을 넉넉히 두고(10초) 풉니다.
  // `10_000`의 밑줄은 읽기 쉽게 자릿수를 나눈 것으로 값은 10000입니다.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** 바이트 수를 읽기 쉬운 단위로 바꿉니다. 예: 1234 → '1.2 KB' */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  // toFixed(1): 소수점 한 자리까지 반올림한 문자열
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

/** 파일 이름으로 쓸 수 없는 글자를 '-'로 바꾸고 확장자를 붙입니다. 이름이 비면 'crimson-arc'를 씁니다. */
export function toFileName(name: string, extension: string): string {
  const base =
    // 아래 줄들은 차례로 이어 부르는 메서드 체이닝입니다.
    name
      .trim()
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[\\/:*?"<>|\s]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'crimson-arc'
  return `${base}.${extension}`
}
