// 오류 경계(Error Boundary): 자식 컴포넌트가 그리다 오류를 내면, 페이지 전체가 하얗게 죽지 않고 이 부분만 대신 보여 줍니다.
// React는 아직 함수 컴포넌트로 오류 경계를 만들 수 없어 클래스 컴포넌트로 씁니다.

import { Component, type ErrorInfo, type ReactNode } from 'react'

export interface ErrorBoundaryProps {
  /** 오류가 나면 대신 보여 줄 것(기본: 아무것도 안 보임) */
  fallback?: ReactNode
  // 오류가 났을 때 부를 함수(예: '3D를 그리지 못했습니다' 안내로 바꾸기)
  onError?: (error: Error) => void
  children: ReactNode
}

// 이 컴포넌트의 상태: 오류가 났는지
interface State {
  failed: boolean
}

/** 꾸밈 요소(3D 무대 등)가 실패해도 페이지 나머지는 그대로 쓰게 합니다. */
// `Component<Props, State>`: 제네릭으로 props와 state 타입을 알려 줍니다.
export class ErrorBoundary extends Component<ErrorBoundaryProps, State> {
  state: State = { failed: false }

  // 자식이 오류를 내면 React가 부르는 정적 메서드. 돌려준 값으로 state를 바꿔 다음 렌더에서 대체 화면을 그립니다.
  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  // 오류를 기록·보고하는 곳(렌더가 끝난 뒤 불림). `_info`의 밑줄은 쓰지 않는 인자라는 표시입니다.
  componentDidCatch(error: Error, _info: ErrorInfo): void {
    this.props.onError?.(error)
  }

  render(): ReactNode {
    // 실패했으면 대체 화면(없으면 null), 아니면 자식을 그대로 그립니다.
    return this.state.failed
      ? (this.props.fallback ?? null)
      : this.props.children
  }
}
