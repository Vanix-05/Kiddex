import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { paths } from '../../routes/paths'
import { useSession } from '../../session/session'
import { isBuddyId } from '../../setup/quizData'
import { SpaceCenter } from './SpaceCenter'

/**
 * KIDDEX Space Center (/island/space-center):
 * Part A (History Cutscene) -> Part B (Walkable Interactive Space Museum & 6 Stations).
 */
export function SpaceCenterScreen() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { user, avatar, companionId, buddyName, name, look, badges, completeSpaceStation } = useSession()
  if (!isBuddyId(companionId) || !avatar) return <Navigate to={paths.lobby} replace />

  const view = params.get('view')
  const initialMode = view === 'museum' ? 'museum' : view === 'cutscene' ? 'cutscene' : undefined

  return (
    <SpaceCenter
      student={{
        id: user?.username,
        name: name ?? '',
        avatar,
        buddy: companionId,
        buddyName: buddyName ?? companionId,
        look,
        badges,
      }}
      saveAs={user?.username}
      initialMode={initialMode}
      onCompleteStation={(stationId) => completeSpaceStation(stationId)}
      onLeave={() => navigate(`${paths.lobby}?open=island`)}
    />
  )
}
