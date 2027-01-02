import { useQuery } from '@tanstack/react-query'
import { Navigate, Outlet, useNavigate, useParams } from 'react-router'
import { roomQuery, type Session } from '../game/room'
import { ApiError } from '../shared/api/request'
import { Header, StatusBar } from '../shared/ui/Header'

export function RoomLayout({ session }: { session?: Session }) {
  const { code } = useParams()
  if (!session || session.code !== code)
    return <Navigate to="/" replace state={{ expired: true }} />
  return <ConnectedRoom session={session} />
}

function ConnectedRoom({ session }: { session: Session }) {
  const { data, error } = useQuery(roomQuery(session))
  const navigate = useNavigate()
  if (error instanceof ApiError && [401, 403, 404].includes(error.status))
    return <Navigate to="/" replace state={{ expired: true }} />
  return (
    <>
      <Header
        finished={data?.status === 'FINISHED'}
        onExit={() => navigate('/', { replace: true })}
      />
      {error && <p role="alert">연결을 확인하고 있어요. 잠시만 기다려 주세요.</p>}
      {!data && !error && <p role="status">방에 연결하고 있어요.</p>}
      {data?.status === 'PLAYING' && (
        <StatusBar
          round={data.round}
          seconds={data.remainingSeconds}
          asset={data.me?.totalAsset}
          trading={data.phase === 'TRADE'}
        />
      )}
      {data && <Outlet context={data} />}
    </>
  )
}
