import { Link, useLocation } from 'react-router'
import type { Session } from '../game/room'
import { Header } from '../shared/ui/Header'
import styles from './Home.module.css'

export function Home({ demo }: { demo?: Session }) {
  const { state } = useLocation()
  return (
    <>
      <Header />
      <main className={styles.home}>
        <h1>속이고, 읽고, 투자하세요</h1>
        {state?.expired && <p role="alert">참가 정보가 없어요. 방에 다시 입장해 주세요.</p>}
        {demo && <Link to={'/rooms/' + demo.code}>대기실 미리보기</Link>}
      </main>
    </>
  )
}
