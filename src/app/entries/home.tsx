// 첫 화면(/) 진입점: 홍보 페이지를 그립니다. 다른 진입점(editor·studio·bench·not-found·render)도 같은 모양입니다.

import { HomePage, introFonts } from '@/pages/home'
import { mount } from './mount'

// 인트로가 뜰 때만 그 글꼴(Zen Dots)도 로딩 화면 동안 함께 받습니다.
mount(<HomePage />, introFonts())
