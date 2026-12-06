import { HomePage, introFonts } from '@/pages/home'
import { mount } from './mount'

// 인트로가 뜰 때만 그 글꼴(Zen Dots, 투혼경남체)도 로딩 화면 동안 함께 받습니다.
mount(<HomePage />, introFonts())
