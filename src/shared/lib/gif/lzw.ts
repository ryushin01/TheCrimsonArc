// GIF가 그림 데이터를 줄이는 LZW(Lempel-Ziv-Welch) 압축과 해제입니다.
// 생각은 간단합니다. 색 번호가 '3,3,3,5'처럼 되풀이되면, 처음 본 묶음마다 새 번호(코드)를 붙여 사전에 적고,
// 다음에 같은 묶음이 나오면 묶음 전체를 코드 하나로 씁니다. 사전은 해독하는 쪽도 같은 규칙으로 똑같이 만들어 내므로 파일에 넣지 않습니다.
// 코드는 처음엔 (minCodeSize + 1)비트로 쓰다가 사전이 커질수록 한 비트씩 늘어나며(가변 길이), 최대 12비트(4096개)입니다.

import { ByteWriter } from './byte-writer'

// GIF 사전의 최대 크기(12비트 = 4096개 코드)
const MAX_CODE = 4096

/**
 * GIF용 가변 길이 LZW 압축. 색 번호 배열을 코드 스트림(255바이트 하위 블록으로 나누기 전)으로 바꿉니다.
 * 사전이 4096개로 차면 지우기(clear) 코드를 내보내고 처음부터 다시 쌓습니다.
 */
export function lzwEncode(
  indices: Uint8Array,
  minCodeSize: number,
): Uint8Array {
  // `1 << n`은 2의 n제곱입니다. 색이 256개면(minCodeSize 8) 0~255는 색 자체, 256은 '사전 지우기', 257은 '끝' 코드입니다.
  const clearCode = 1 << minCodeSize
  const endCode = clearCode + 1
  // 결과는 보통 원본보다 작으므로 절반 크기로 시작합니다(`>> 1`은 2로 나눈 몫).
  const out = new ByteWriter(Math.max(64, indices.length >> 1))

  // 지금 코드 하나에 쓰는 비트 수
  let codeSize = minCodeSize + 1
  // 다음에 사전에 붙일 새 코드 번호
  let nextCode = endCode + 1
  // 사전: (앞 코드 << 8 | 다음 색) → 코드. 앞 코드는 12비트 이하라 20비트 숫자 하나에 들어가 문자열 키보다 빠릅니다.
  let dictionary = new Map<number, number>()
  // 아직 바이트로 내보내지 못한 비트를 모아 두는 곳과 그 비트 수
  let bitBuffer = 0
  let bitCount = 0

  // 코드 하나를 codeSize비트로 이어 붙이고, 8비트가 모일 때마다 한 바이트씩 내보냅니다. GIF는 낮은 비트부터 채웁니다.
  const emit = (code: number) => {
    bitBuffer |= code << bitCount
    bitCount += codeSize
    while (bitCount >= 8) {
      out.byte(bitBuffer & 0xff)
      // `>>>=`는 부호 없이 오른쪽으로 미는 시프트(앞에 0을 채움)입니다. 내보낸 8비트를 버립니다.
      bitBuffer >>>= 8
      bitCount -= 8
    }
  }

  // GIF 규칙상 스트림은 지우기 코드로 시작합니다.
  emit(clearCode)
  if (indices.length > 0) {
    // prefix: 지금까지 이어 온 묶음을 나타내는 코드(처음에는 첫 색 하나)
    let prefix = indices[0]
    for (let i = 1; i < indices.length; i += 1) {
      const k = indices[i]
      const key = (prefix << 8) | k
      // '지금 묶음 + 다음 색'이 사전에 있으면 묶음을 늘려 계속 갑니다.
      const known = dictionary.get(key)
      if (known !== undefined) {
        prefix = known
        continue
      }
      // 사전에 없으면 지금 묶음의 코드를 내보내고, '묶음 + 다음 색'을 새 코드로 사전에 적습니다.
      emit(prefix)
      // 사전이 꽉 찼으면 지우기 코드를 보내고 처음부터 다시 시작합니다(해독기도 같은 때 사전을 비움).
      if (nextCode === MAX_CODE) {
        emit(clearCode)
        dictionary = new Map()
        nextCode = endCode + 1
        codeSize = minCodeSize + 1
      } else {
        // 해독기는 한 단계 늦게 사전을 채우므로, 새 코드가 지금 비트 수로 표현할 수 있는 범위를 넘을 때 비트 수를 늘립니다.
        if (nextCode >= 1 << codeSize) codeSize += 1
        dictionary.set(key, nextCode)
        nextCode += 1
      }
      // 다음 묶음은 방금 사전에 없던 그 색부터 시작합니다.
      prefix = k
    }
    // 마지막 묶음을 내보냅니다.
    emit(prefix)
  }
  // 끝 코드를 보내고, 남은 비트(8개 미만)도 한 바이트로 채워 내보냅니다.
  emit(endCode)
  if (bitCount > 0) out.byte(bitBuffer & 0xff)
  return out.toBytes()
}

/**
 * GIF LZW 코드 스트림을 색 번호 배열로 풉니다(lzwEncode의 반대).
 * 데이터가 모자라거나 잘못된 코드가 나오면 그때까지 푼 값만 남깁니다(깨진 GIF도 열 수 있는 데까지 보여 줌).
 */
export function lzwDecode(
  data: Uint8Array,
  minCodeSize: number,
  pixelCount: number,
): Uint8Array {
  const output = new Uint8Array(pixelCount)
  const clearCode = 1 << minCodeSize
  const endCode = clearCode + 1

  // 사전을 '앞 코드 + 마지막 색' 연결 목록으로 둡니다. 코드 하나를 풀려면 prefix를 따라 거꾸로 올라가며 색을 모읍니다.
  // Int16Array는 -1(앞이 없음)을 담기 위해 부호 있는 배열을 씁니다.
  const prefix = new Int16Array(MAX_CODE)
  const suffix = new Uint8Array(MAX_CODE)
  // first: 그 코드가 나타내는 묶음의 첫 색, length: 묶음 길이
  const first = new Uint8Array(MAX_CODE)
  const length = new Uint16Array(MAX_CODE)
  // 0~(clearCode-1)은 색 하나짜리 기본 항목입니다.
  for (let i = 0; i < clearCode; i += 1) {
    prefix[i] = -1
    suffix[i] = i
    first[i] = i
    length[i] = 1
  }

  let codeSize = minCodeSize + 1
  let nextCode = endCode + 1
  // 지난번에 읽은 코드(-1이면 지우기 직후)
  let previous = -1
  let bitBuffer = 0
  let bitCount = 0
  // data에서 다음에 읽을 바이트 위치와 output에 지금까지 쓴 픽셀 수
  let position = 0
  let written = 0

  // 코드 하나가 나타내는 묶음을 output에 씁니다. prefix를 따라 끝에서부터 거꾸로 채웁니다.
  const writeCode = (code: number) => {
    const size = length[code]
    let at = written + size - 1
    let current = code
    while (current >= 0) {
      // 그림보다 많은 데이터가 와도 범위 밖에는 쓰지 않습니다.
      if (at < pixelCount) output[at] = suffix[current]
      at -= 1
      current = prefix[current]
    }
    written += size
  }

  while (written < pixelCount) {
    // codeSize비트가 모일 때까지 바이트를 읽어 비트 버퍼 위쪽에 붙입니다.
    while (bitCount < codeSize && position < data.length) {
      bitBuffer |= data[position] << bitCount
      position += 1
      bitCount += 8
    }
    // 데이터가 끝나 코드 하나를 다 읽지 못했으면 멈춥니다.
    if (bitCount < codeSize) break
    // 아래 codeSize비트만 꺼냅니다. `(1 << n) - 1`은 아래 n비트가 모두 1인 마스크입니다.
    const code = bitBuffer & ((1 << codeSize) - 1)
    bitBuffer >>>= codeSize
    bitCount -= codeSize

    // 지우기 코드: 사전과 비트 수를 처음으로 돌립니다.
    if (code === clearCode) {
      codeSize = minCodeSize + 1
      nextCode = endCode + 1
      previous = -1
      continue
    }
    if (code === endCode) break

    // 지우기 직후의 첫 코드는 반드시 색 하나여야 합니다.
    if (previous === -1) {
      if (code >= clearCode) break
      writeCode(code)
      previous = code
      continue
    }

    // 아직 만들지 않은 코드가 오면 깨진 데이터이므로 멈춥니다.
    if (code > nextCode || (code === nextCode && nextCode >= MAX_CODE)) break

    // 새 사전 항목: '지난 묶음 + 한 색'
    const addEntry = (lastChar: number) => {
      if (nextCode >= MAX_CODE) return
      prefix[nextCode] = previous
      suffix[nextCode] = lastChar
      first[nextCode] = first[previous]
      length[nextCode] = length[previous] + 1
      nextCode += 1
      // 새 코드가 지금 비트 수로 셀 수 있는 끝에 닿으면 다음 코드부터 한 비트 늘립니다(최대 12비트).
      if (nextCode === 1 << codeSize && codeSize < 12) codeSize += 1
    }

    if (code === nextCode) {
      // KwKwK 경우: 압축기가 방금 만든 항목을 바로 쓴 것입니다. 그 묶음은 '지난 묶음 + 지난 묶음의 첫 색'으로 정해집니다.
      addEntry(first[previous])
      writeCode(code)
    } else {
      // 보통 경우: 먼저 풀고, '지난 묶음 + 이번 묶음의 첫 색'을 사전에 더합니다.
      writeCode(code)
      addEntry(first[code])
    }
    previous = code
  }
  return output
}
