// 폴더(models)에 넣은 glTF 모델로 기본 시계를 바꾸는 규칙입니다.
// three.js 없이 순수 함수로만 둬서 단위 테스트가 쉽고, 모델이 없을 때는 아무것도 받지 않습니다.

/** 고른 모델 파일 한 개와 딸린 자료(.bin·텍스처) */
export interface CustomModelSource {
  /** 원래 파일 이름(예: watch.glb) */
  name: string
  /** 빌드·개발 서버가 내준 주소 */
  url: string
  /** 파일 이름 → 주소. .gltf가 상대 주소로 가리키는 자료를 찾을 때 씁니다. */
  resources: Map<string, string>
}

/** 맞춤 뒤 모델의 가로(x) 폭(mm). 기본 시계의 케이스(41mm)와 크라운까지 합친 폭과 비슷합니다. */
export const CUSTOM_MODEL_WIDTH_MM = 46

const MODEL_FILE = /\.(glb|gltf)$/i
// 같은 폴더에 여러 개가 있을 때 먼저 쓰는 이름(작은 숫자가 먼저)
const PREFERRED: Record<string, number> = { 'watch.glb': 0, 'watch.gltf': 1 }

// 경로 마지막 조각(파일 이름)만 꺼냅니다.
function baseName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1)
}

/**
 * import.meta.glob 결과(경로 → 주소)에서 바꿔 쓸 모델을 고릅니다.
 * 순서: watch.glb → watch.gltf → 나머지 .glb·.gltf 이름순. 모델이 없으면 null(기본 시계).
 */
export function pickCustomModel(
  files: Record<string, string>,
): CustomModelSource | null {
  const entries = Object.entries(files).map(
    ([path, url]) => [baseName(path), url] as const,
  )
  // 우선 이름이면 그 순위, 아니면 뒤로 보내고 이름순으로 정렬합니다(대소문자 무시).
  const rank = (name: string) => PREFERRED[name.toLowerCase()] ?? 2
  const models = entries
    .filter(([name]) => MODEL_FILE.test(name))
    .sort(
      ([a], [b]) =>
        rank(a) - rank(b) || a.localeCompare(b, 'en', { sensitivity: 'base' }),
    )
  const chosen = models[0]
  if (!chosen) return null
  const [name, url] = chosen
  return {
    name,
    url,
    resources: new Map(entries.filter(([other]) => other !== name)),
  }
}

/**
 * .gltf가 상대 주소로 부르는 자료(예: watch.bin)를 빌드된 주소로 바꿉니다.
 * Vite는 파일 이름에 해시를 붙이므로 이름만 보고 찾습니다. 모르는 주소는 그대로 둡니다.
 */
export function resolveCustomResource(
  url: string,
  resources: ReadonlyMap<string, string>,
): string {
  // 안에 담긴 자료(data:·blob:)는 바꿀 것이 없습니다.
  if (/^(data|blob):/.test(url)) return url
  const name = decodeURIComponent(baseName(url.split(/[?#]/)[0] ?? url))
  return resources.get(name) ?? url
}

interface Vec3 {
  x: number
  y: number
  z: number
}

/** 맞춤 결과: 모델에 곱할 배율과 옮길 거리(배율을 곱한 뒤 기준) */
export interface CustomModelFit {
  scale: number
  offset: Vec3
}

/**
 * 모델 경계 상자로 크기·위치를 맞춥니다. 단위(m·cm·mm)가 달라도 가로 폭을 46mm로 맞추고,
 * 상자 가운데를 원점(기본 시계 문자판 가운데)에 둡니다. 방향은 바꾸지 않습니다.
 */
export function customModelFit(box: { min: Vec3; max: Vec3 }): CustomModelFit {
  const width = box.max.x - box.min.x
  // 빈 상자(메시 없음)는 그대로 둡니다.
  if (!Number.isFinite(width)) return { scale: 1, offset: { x: 0, y: 0, z: 0 } }
  // 폭이 0이면(납작한 모델) 배율은 그대로 두고 가운데만 맞춥니다.
  const scale = width > 0 ? CUSTOM_MODEL_WIDTH_MM / width : 1
  const center = (axis: keyof Vec3) =>
    -((box.min[axis] + box.max[axis]) / 2) * scale
  return { scale, offset: { x: center('x'), y: center('y'), z: center('z') } }
}
