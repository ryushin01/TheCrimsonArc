// 구성기 조합 주소의 동작을 사용자가 보는 결과(역할·이름으로 찾은 요소) 기준으로 검사합니다.

import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from '@/entities/watch'
import {
  hasSharedConfig,
  readConfig,
  shareUrl,
  writeConfig,
} from './config-url'

describe('구성기 조합 주소', () => {
  it('주소에서 조합과 방향을 읽고, 없거나 모르는 값은 기본값으로 둔다', () => {
    expect(readConfig('')).toEqual({ config: DEFAULT_CONFIG, view: 'front' })
    expect(
      readConfig('?dial=crimson&case=dlc&strap=bracelet&light=night&view=back'),
    ).toEqual({
      config: {
        dial: 'crimson',
        case: 'dlc',
        strap: 'bracelet',
        light: 'night',
      },
      view: 'back',
    })
    expect(readConfig('?dial=gold&view=top')).toEqual({
      config: DEFAULT_CONFIG,
      view: 'front',
    })
  })

  it('기본값은 빼고 쓰며, 다른 매개변수는 남긴다', () => {
    expect(writeConfig('', DEFAULT_CONFIG, 'front')).toBe('')
    expect(
      writeConfig('?debug=', { ...DEFAULT_CONFIG, dial: 'navy' }, 'side'),
    ).toBe('?debug=&dial=navy&view=side')
    expect(writeConfig('?dial=navy', DEFAULT_CONFIG, 'front')).toBe('')
  })

  it('공유 주소는 디버그 같은 다른 매개변수 없이 구성기로 바로 연다', () => {
    expect(
      shareUrl(
        { origin: 'https://ryushin01.github.io', pathname: '/TheCrimsonArc/' },
        { ...DEFAULT_CONFIG, case: 'titanium' },
        'front',
      ),
    ).toBe('https://ryushin01.github.io/TheCrimsonArc/?case=titanium#colors')
  })

  it('쓴 주소를 다시 읽으면 같은 조합이다', () => {
    const config = {
      dial: 'snow',
      case: 'dlc',
      strap: 'crimson',
      light: 'sunset',
    } as const
    expect(readConfig(writeConfig('', config, 'back'))).toEqual({
      config,
      view: 'back',
    })
  })

  it('주소에 조합이나 방향이 담겼는지 알려 준다', () => {
    expect(hasSharedConfig('')).toBe(false)
    expect(hasSharedConfig('?debug&intro=1')).toBe(false)
    expect(hasSharedConfig('?dial=crimson')).toBe(true)
    expect(hasSharedConfig('?view=back')).toBe(true)
  })

  it('모르는 값이나 기본값만 담긴 주소는 공유된 조합으로 보지 않는다', () => {
    expect(hasSharedConfig('?dial=bogus')).toBe(false)
    expect(hasSharedConfig('?dial=')).toBe(false)
    expect(hasSharedConfig('?view=front')).toBe(false)
    expect(hasSharedConfig('?dial=black&case=steel&strap=leather')).toBe(false)
  })
})
