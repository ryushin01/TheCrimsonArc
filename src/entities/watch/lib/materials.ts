// 3D 시계의 재질(색·광택·질감)을 만드는 파일입니다. 지오메트리가 '모양'이라면 재질은 '겉모습'입니다.
// three.js 재질 종류: MeshPhysicalMaterial(금속 광택·코팅까지 흉내 내는 가장 사실적인 재질), MeshStandardMaterial(보통 재질), MeshBasicMaterial(조명을 받지 않고 색 그대로 그리는 재질).
// 구성기에서 색을 바꾸면 재질을 새로 만들지 않고 stepMaterials가 목표색으로 조금씩 다가가게 해 부드럽게 바뀝니다.

import {
  Color,
  type Material,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Texture,
} from 'three'
import {
  ARC_COLOR,
  CASES,
  DIALS,
  STRAPS,
  type WatchConfig,
} from '../model/config'
import { lerp } from '@/shared/lib/math'
import type { WatchTextures } from './textures'

// 야광 도료의 낮 색(크림)과 밤에 빛나는 색(초록)
const LUME_DAY = new Color('#e8e2c6')
const LUME_GLOW = new Color('#9dffbf')

// 금속 재질 도우미: metalness 1은 완전한 금속, roughness는 거칠기(0이면 거울, 1이면 무광)입니다.
function metal(
  color: string,
  roughness: number,
  extra: Partial<MeshPhysicalMaterial> = {},
) {
  return new MeshPhysicalMaterial({ color, metalness: 1, roughness, ...extra })
}

// 흰색 인쇄 텍스처에 재질 색을 곱해 물들이는 겹입니다. 다이얼 위에 살짝 떠 있도록 polygonOffset으로 깊이 겹침(z-fighting) 깜빡임을 막습니다.
/** 흰색 인쇄 텍스처를 재질 색으로 물들이는 겹 */
function overlay(map: Texture | null, color: string) {
  return new MeshStandardMaterial({
    map,
    color,
    transparent: true,
    roughness: 0.55,
    metalness: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
}

/**
 * 조명에 밝아지거나 톤 매핑으로 색이 바래지 않는 인쇄. 크림슨 호·문구·초침·날짜가 화면에서도 ARC_COLOR 그대로 보이게 합니다.
 * 대신 조명마다 밝기를 targetsFor의 arc·paper 값으로 직접 맞춥니다.
 */
function ink(map: Texture | null, color: string) {
  return new MeshBasicMaterial({
    map,
    color,
    transparent: true,
    toneMapped: false,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
}

// 조명별 인쇄 밝기: 스튜디오는 100%, 노을은 90%, 밤은 10%
/** 조명별 인쇄 밝기 (스튜디오에서 지정한 색 그대로) */
const INK_BRIGHTNESS: Record<WatchConfig['light'], number> = {
  studio: 1,
  sunset: 0.9,
  night: 0.1,
}

// 야광 재질: emissive(스스로 내는 빛)의 세기를 0에서 올리면 어두운 곳에서 빛납니다.
/** 낮에는 크림색, 밤에는 초록빛으로 빛나는 야광 */
function lume(map: Texture | null) {
  return new MeshStandardMaterial({
    map,
    color: LUME_DAY,
    emissive: LUME_GLOW,
    emissiveMap: map,
    emissiveIntensity: 0,
    transparent: Boolean(map),
    roughness: 0.5,
    depthWrite: !map,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  })
}

// 시계 한 개의 재질 모음. 부품 이름별로 재질 하나씩입니다.
export interface WatchMaterials {
  case: MeshPhysicalMaterial
  polished: MeshPhysicalMaterial
  bezelInsert: MeshPhysicalMaterial
  bezelPrint: MeshStandardMaterial
  bezelArc: MeshBasicMaterial
  bezelLume: MeshStandardMaterial
  dialBase: MeshStandardMaterial
  dialPrint: MeshStandardMaterial
  dialAccent: MeshBasicMaterial
  dialArc: MeshBasicMaterial
  dialLume: MeshStandardMaterial
  date: MeshBasicMaterial
  handFrame: MeshPhysicalMaterial
  handLume: MeshStandardMaterial
  seconds: MeshBasicMaterial
  crystal: MeshPhysicalMaterial
  caseback: MeshPhysicalMaterial
  plate: MeshPhysicalMaterial
  bridge: MeshPhysicalMaterial
  arcBridge: MeshPhysicalMaterial
  gold: MeshPhysicalMaterial
  jewel: MeshPhysicalMaterial
  screw: MeshPhysicalMaterial
  rotor: MeshPhysicalMaterial
  strap: MeshPhysicalMaterial
}

// 설정(문자판·케이스·스트랩)에 맞춰 재질을 처음 만듭니다. 텍스처는 textures.ts가 그려 둔 것을 받습니다.
export function createWatchMaterials(
  textures: WatchTextures,
  config: WatchConfig,
): WatchMaterials {
  const dial = DIALS[config.dial]
  const caseOption = CASES[config.case]
  const strap = STRAPS[config.strap]
  return {
    case: metal(caseOption.color, caseOption.roughness),
    polished: metal('#e7e9ec', 0.12, { clearcoat: 0.5 }),
    bezelInsert: new MeshPhysicalMaterial({
      color: '#0d0d0f',
      roughness: 0.3,
      metalness: 0.1,
      clearcoat: 0.8,
      clearcoatRoughness: 0.18,
    }),
    bezelPrint: overlay(textures.bezelPrint, '#f2f0e9'),
    bezelArc: ink(textures.bezelArc, ARC_COLOR),
    bezelLume: lume(textures.bezelLume),
    dialBase: new MeshStandardMaterial({
      color: dial.base,
      roughness: 0.82,
      metalness: 0.05,
      roughnessMap: textures.matte,
    }),
    dialPrint: overlay(textures.dialPrint, dial.print),
    dialAccent: ink(textures.dialAccent, dial.ink ?? ARC_COLOR),
    dialArc: ink(textures.dialArc, dial.ink ?? ARC_COLOR),
    dialLume: lume(textures.dialLume),
    // `??`: dial.ink가 없으면(undefined) 오른쪽 ARC_COLOR를 씁니다.
    // 날짜 원판은 흰 바탕과 ARC_COLOR 숫자를 질감에 그대로 담아 조명 없이 그립니다.
    date: new MeshBasicMaterial({ map: textures.date, toneMapped: false }),
    handFrame: metal('#eceef1', 0.16),
    handLume: lume(null),
    seconds: new MeshBasicMaterial({
      color: dial.ink ?? ARC_COLOR,
      toneMapped: false,
    }),
    // 크리스털(유리): 거의 투명(opacity 0.14)에 clearcoat와 환경 반사만 더해 유리 느낌을 냅니다. depthWrite를 꺼 뒤의 다이얼이 가려지지 않게 합니다.
    crystal: new MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.02,
      metalness: 0,
      transparent: true,
      opacity: 0.14,
      clearcoat: 1,
      envMapIntensity: 2.4,
      depthWrite: false,
    }),
    // 케이스백은 텍스처를 bumpMap(높낮이 지도)으로도 써서 새긴 글자가 입체로 보입니다.
    caseback: new MeshPhysicalMaterial({
      map: textures.caseback,
      bumpMap: textures.caseback,
      bumpScale: 0.6,
      metalness: 1,
      roughness: 0.45,
    }),
    plate: metal('#ffffff', 0.3, {
      map: textures.perlage,
      bumpMap: textures.perlage,
      bumpScale: 0.3,
    }),
    bridge: metal('#d9dce0', 0.22),
    arcBridge: new MeshPhysicalMaterial({
      color: ARC_COLOR,
      metalness: 0.75,
      roughness: 0.3,
      clearcoat: 0.6,
    }),
    gold: metal('#cfa760', 0.25),
    jewel: new MeshPhysicalMaterial({
      color: '#cf1340',
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
      emissive: '#5b0012',
      emissiveIntensity: 0.6,
    }),
    screw: metal('#2b4192', 0.2),
    rotor: metal('#ffffff', 0.26, { map: textures.rotor }),
    strap: new MeshPhysicalMaterial({
      color: strap.color,
      roughness: strap.roughness,
      metalness: 0,
      sheen: 0.4,
    }),
  }
}

// 재질이 향할 목표값. 설정이 바뀔 때마다 새로 계산합니다.
export interface MaterialTargets {
  caseColor: Color
  caseRoughness: number
  dialBase: Color
  dialPrint: Color
  /** 베젤의 크림슨 호 색 */
  arc: Color
  /** 문자판 인쇄(문구·6시 상징)와 초침 색. 보통 크림슨, 빨간 문자판에서는 밝은 인쇄색 */
  dialInk: Color
  /** 날짜 원판 밝기 (흰색 × 조명 밝기) */
  paper: Color
  strapColor: Color
  strapRoughness: number
  lume: number
}

// 설정과 조명으로 목표 색·거칠기·야광 세기를 계산합니다. 밤에만 야광을 켭니다(2.6).
export function targetsFor(config: WatchConfig): MaterialTargets {
  const dial = DIALS[config.dial]
  const caseOption = CASES[config.case]
  const strap = STRAPS[config.strap]
  return {
    caseColor: new Color(caseOption.color),
    caseRoughness: caseOption.roughness,
    dialBase: new Color(dial.base),
    dialPrint: new Color(dial.print),
    arc: new Color(ARC_COLOR).multiplyScalar(INK_BRIGHTNESS[config.light]),
    dialInk: new Color(dial.ink ?? ARC_COLOR).multiplyScalar(
      INK_BRIGHTNESS[config.light],
    ),
    paper: new Color('#ffffff').multiplyScalar(INK_BRIGHTNESS[config.light]),
    strapColor: new Color(strap.color),
    strapRoughness: strap.roughness,
    lume: config.light === 'night' ? 2.6 : 0,
  }
}

// 매 프레임 현재 값을 목표로 비율 t만큼 옮깁니다. lerp는 두 값 사이를 t 비율로 섞는 선형 보간입니다.
/** 목표 색·거칠기·야광으로 t만큼 다가갑니다. (t=1이면 바로 바뀜) */
export function stepMaterials(
  materials: WatchMaterials,
  targets: MaterialTargets,
  t: number,
): void {
  materials.case.color.lerp(targets.caseColor, t)
  materials.case.roughness = lerp(
    materials.case.roughness,
    targets.caseRoughness,
    t,
  )
  materials.dialBase.color.lerp(targets.dialBase, t)
  materials.dialPrint.color.lerp(targets.dialPrint, t)
  materials.bezelArc.color.lerp(targets.arc, t)
  for (const material of [
    materials.dialAccent,
    materials.dialArc,
    materials.seconds,
  ]) {
    material.color.lerp(targets.dialInk, t)
  }
  materials.date.color.lerp(targets.paper, t)
  materials.strap.color.lerp(targets.strapColor, t)
  materials.strap.roughness = lerp(
    materials.strap.roughness,
    targets.strapRoughness,
    t,
  )
  for (const material of [
    materials.dialLume,
    materials.bezelLume,
    materials.handLume,
  ]) {
    material.emissiveIntensity = lerp(
      material.emissiveIntensity,
      targets.lume,
      t,
    )
  }
}

// 두 값이 epsilon 안에서 같은지 보는 도우미
const near = (a: number, b: number, epsilon: number) =>
  Math.abs(a - b) < epsilon
const nearColor = (a: Color, b: Color, epsilon: number) =>
  near(a.r, b.r, epsilon) && near(a.g, b.g, epsilon) && near(a.b, b.b, epsilon)

// 모두 목표에 닿았는지 확인합니다. 닿았으면 더 그리지 않아도 되므로 멈춘 구성기가 CPU를 쓰지 않습니다.
/** 색·거칠기·야광이 목표에 다 닿았는지. 다 닿았으면 더 그리지 않아도 됩니다. (필요할 때만 그리기) */
export function materialsSettled(
  materials: WatchMaterials,
  targets: MaterialTargets,
  epsilon = 0.002,
): boolean {
  return (
    nearColor(materials.case.color, targets.caseColor, epsilon) &&
    near(materials.case.roughness, targets.caseRoughness, epsilon) &&
    nearColor(materials.dialBase.color, targets.dialBase, epsilon) &&
    nearColor(materials.dialPrint.color, targets.dialPrint, epsilon) &&
    nearColor(materials.bezelArc.color, targets.arc, epsilon) &&
    [materials.dialAccent, materials.dialArc, materials.seconds].every(
      (material) => nearColor(material.color, targets.dialInk, epsilon),
    ) &&
    nearColor(materials.date.color, targets.paper, epsilon) &&
    nearColor(materials.strap.color, targets.strapColor, epsilon) &&
    near(materials.strap.roughness, targets.strapRoughness, epsilon) &&
    [materials.dialLume, materials.bezelLume, materials.handLume].every(
      (material) => near(material.emissiveIntensity, targets.lume, epsilon),
    )
  )
}

// 재질이 쥐고 있는 GPU 자원을 반환합니다(컴포넌트가 사라질 때 호출).
export function disposeWatchMaterials(materials: WatchMaterials): void {
  for (const material of Object.values(materials) as Material[])
    material.dispose()
}
