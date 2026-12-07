// 3D 시계를 비추는 조명 세 가지(스튜디오·노을·밤)를 그립니다. 금속은 '주변을 비춰야' 광택이 나므로, 직접 빛(directionalLight)과 환경 반사(Environment)를 함께 둡니다.

import { Environment, Lightformer } from '@react-three/drei'
import type { LightId } from '../model/config'

export interface WatchLightingProps {
  // 어떤 조명인지: 'studio' | 'sunset' | 'night'
  light: LightId
}

// 금속이 비칠 환경을 라이트포머(빛을 내는 평면·고리)로 직접 만듭니다. (외부 HDR 파일을 받지 않음)
/** 금속이 비칠 환경을 라이트포머로 직접 만듭니다. (외부 HDR 파일을 받지 않음) */
export function WatchLighting({ light }: WatchLightingProps) {
  // 밤: 거의 어두운 주변광과 푸른 달빛, 은은한 푸른 반사만 둡니다. 야광이 돋보이게 합니다.
  if (light === 'night') {
    return (
      <>
        <ambientLight intensity={0.04} />
        <directionalLight
          position={[2, 4, 3]}
          intensity={0.12}
          color="#7d8fd6"
        />
        {/* key가 조명마다 달라, 조명이 바뀌면 환경 반사 이미지를 새로 구워 냅니다. frames={1}은 한 번만 굽고 멈추라는 뜻(매 프레임 다시 굽지 않음)입니다. */}
        <Environment
          key="night"
          resolution={128}
          frames={1}
          environmentIntensity={0.18}
        >
          <Lightformer
            form="rect"
            intensity={1}
            color="#5b6db3"
            position={[0, 3, 3]}
            scale={[6, 1.5, 1]}
          />
          <Lightformer
            form="ring"
            intensity={0.6}
            color="#d23350"
            position={[-3, -1, -2]}
            scale={2}
          />
        </Environment>
      </>
    )
  }
  // 노을: 따뜻한 주황 빛과 반대편의 붉은 보조광으로 석양 느낌을 냅니다.
  if (light === 'sunset') {
    return (
      <>
        <ambientLight intensity={0.18} color="#ffd2b8" />
        <directionalLight
          position={[-3, 2, 3]}
          intensity={2.1}
          color="#ffb27a"
        />
        <directionalLight
          position={[4, -1, -2]}
          intensity={1.4}
          color="#ff4d6a"
        />
        <Environment key="sunset" resolution={256} frames={1}>
          <color attach="background" args={['#4a3433']} />
          <Lightformer
            form="rect"
            intensity={2.6}
            color="#ffb98a"
            position={[-3, 1.5, 3]}
            scale={[6, 2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.6}
            color="#ff5a74"
            position={[3.5, 0, 1]}
            rotation-y={-Math.PI / 2}
            scale={[4, 3, 1]}
          />
          <Lightformer
            form="ring"
            intensity={1.4}
            color="#ffd9b8"
            position={[0, 3, -3]}
            scale={2.5}
          />
        </Environment>
      </>
    )
  }
  // 스튜디오(기본): 흰 주광 하나와 사방에 놓은 흰 라이트포머로 금속 모서리가 또렷하게 빛나게 합니다. 그림자는 이 조명에서만 켭니다.
  return (
    <>
      <ambientLight intensity={0.25} />
      <directionalLight
        position={[2.5, 3.5, 4]}
        intensity={2.3}
        color="#ffffff"
        castShadow
      />
      <Environment key="studio" resolution={256} frames={1}>
        {/* 금속이 빈 곳을 검게 비추지 않도록 환경 바탕을 회색으로 둡니다. */}
        <color attach="background" args={['#55565c']} />
        <Lightformer
          form="rect"
          intensity={3.2}
          position={[0, 2.6, 3]}
          scale={[7, 1.4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2}
          position={[-3.2, 0, 2]}
          rotation-y={Math.PI / 2}
          scale={[4, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.4}
          position={[3.2, -0.6, 2]}
          rotation-y={-Math.PI / 2}
          scale={[4, 2, 1]}
        />
        <Lightformer
          form="ring"
          intensity={1.6}
          color="#ffd9cf"
          position={[0, -2, -3]}
          scale={2}
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          position={[0, -3, 2]}
          rotation-x={-Math.PI / 2}
          scale={[8, 4, 1]}
        />
      </Environment>
    </>
  )
}
