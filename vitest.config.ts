import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/** 로직 계층의 커버리지 기준 */
const LOGIC_THRESHOLD = {
  statements: 80,
  branches: 80,
  functions: 80,
  lines: 80,
}

// node_modules 안의 ESM 파일 경로
const esm = (path: string) =>
  fileURLToPath(new URL(`./node_modules/${path}`, import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
    // React Three Fiber 묶음은 Node에서 CJS 판으로 풀려 three를 require()로 부르고, 그때마다
    // [THREE_CJS_DEPRECATED] 경고가 납니다. ESM 판을 가리키게 해 브라우저와 같은 파일로 검사합니다.
    alias: {
      '@react-three/fiber': esm(
        '@react-three/fiber/dist/react-three-fiber.esm.js',
      ),
      '@react-three/drei': esm('@react-three/drei/index.js'),
      '@react-three/test-renderer': esm(
        '@react-three/test-renderer/dist/react-three-test-renderer.esm.js',
      ),
    },
    // drei가 부르는 maath·troika처럼 exports 없이 main(CJS·UMD)과 module(ESM)만 적은 패키지도 ESM 판을 고릅니다.
    mainFields: ['module', 'main'],
  },
  test: {
    environment: 'jsdom',
    // 파일마다 jsdom을 새로 만들던 시간(전체의 절반)을 줄이려고 워커마다 한 번만 만듭니다(파일 사이 격리는 그대로).
    pool: 'vmThreads',
    // 별칭으로 바꾼 ESM 파일을 Vite가 직접 변환하게 합니다(Node가 따로 불러오면 CJS 판이 다시 섞임).
    // maath·troika도 함께 넣어야 위 mainFields가 적용됩니다(넣지 않으면 Node가 main을 고름).
    server: { deps: { inline: [/@react-three\//, /maath/, /troika-/] } },
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/*.stories.{ts,tsx}',
        'src/**/index.ts',
        'src/**/*.d.ts',
      ],
      reporter: ['text-summary', 'json-summary', 'html'],
      // 전체는 지금 값(1.1.7) 아래로 내려가지 않게, 로직 계층(shared/lib·model·api)은 80%를 지킵니다.
      // 값을 올릴 때는 늘어난 만큼 함께 올립니다(pnpm test:coverage 결과 기준).
      thresholds: {
        statements: 66,
        branches: 61,
        functions: 69,
        lines: 67,
        'src/shared/lib/**': LOGIC_THRESHOLD,
        'src/*/*/model/**': LOGIC_THRESHOLD,
        'src/*/*/api/**': LOGIC_THRESHOLD,
      },
    },
  },
})
