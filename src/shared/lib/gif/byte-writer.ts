// 파일을 한 바이트씩 써 나가는 작은 도구입니다. GIF 인코더와 LZW 압축이 결과를 여기에 씁니다.

/** 필요할 때마다 두 배로 늘어나는 바이트 버퍼. 일반 배열에 push하는 것보다 메모리를 덜 쓰고 빠릅니다. */
export class ByteWriter {
  // Uint8Array: 0~255 정수만 담는 고정 길이 배열(바이트 배열). 길이를 바꿀 수 없어 커지면 새로 만들어 옮깁니다.
  private buffer: Uint8Array
  // 지금까지 쓴 바이트 수(buffer 전체 길이와 다름)
  private length = 0

  constructor(initialSize = 4096) {
    this.buffer = new Uint8Array(initialSize)
  }

  // getter: writer.size처럼 속성으로 읽습니다.
  get size(): number {
    return this.length
  }

  // extra바이트를 더 쓸 자리가 있는지 보고, 모자라면 두 배씩 키웁니다.
  // 두 배씩 키우면 n바이트를 쓰는 동안 옮기는 횟수가 log n번이라 전체가 빠릅니다.
  private ensure(extra: number): void {
    const needed = this.length + extra
    if (needed <= this.buffer.length) return
    let next = this.buffer.length * 2
    while (next < needed) next *= 2
    const grown = new Uint8Array(next)
    // subarray는 복사하지 않고 같은 메모리를 가리키는 '창'을 만듭니다. set이 그 내용을 새 버퍼 앞에 복사합니다.
    grown.set(this.buffer.subarray(0, this.length))
    this.buffer = grown
  }

  // 한 바이트를 씁니다.
  byte(value: number): void {
    this.ensure(1)
    // `& 0xff`(비트 AND)는 아래 8비트만 남겨 0~255 범위로 자릅니다.
    this.buffer[this.length] = value & 0xff
    this.length += 1
  }

  /** 16비트 정수를 리틀 엔디언(작은 자리 바이트 먼저)으로 씁니다. GIF의 너비·높이·지연 시간이 이 형식입니다. */
  u16(value: number): void {
    this.byte(value & 0xff)
    // `>> 8`(오른쪽 시프트)로 위 8비트를 아래로 내려 두 번째 바이트로 씁니다.
    this.byte((value >> 8) & 0xff)
  }

  // 여러 바이트를 한 번에 씁니다. ArrayLike는 배열·Uint8Array처럼 length와 번호로 읽을 수 있는 것을 모두 받습니다.
  bytes(values: ArrayLike<number>): void {
    this.ensure(values.length)
    this.buffer.set(values, this.length)
    this.length += values.length
  }

  // 영문 글자(ASCII)를 한 글자에 한 바이트로 씁니다. 'GIF89a' 같은 파일 머리말에 씁니다.
  ascii(text: string): void {
    for (let i = 0; i < text.length; i += 1) this.byte(text.charCodeAt(i))
  }

  // 쓴 만큼만 잘라 새 배열로 돌려줍니다. slice는 복사본이라 뒤에 더 써도 돌려준 값은 바뀌지 않습니다.
  toBytes(): Uint8Array {
    return this.buffer.slice(0, this.length)
  }
}
