/**
 * 여러 클래스 이름 가운데 참(truthy)인 것만 공백으로 이어 한 문자열로 만듭니다.
 * 예: cx('a', open && 'b', null) → open이 true면 'a b', 아니면 'a'.
 * `...names`는 나머지 매개변수로, 몇 개를 넘기든 배열 하나로 받습니다.
 */
export function cx(...names: Array<string | false | null | undefined>): string {
  // filter(Boolean)은 false·null·undefined·빈 문자열처럼 거짓인 값을 걸러 냅니다.
  return names.filter(Boolean).join(' ')
}
