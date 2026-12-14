import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { paths } from '../../routes/paths'
import { useSession } from '../../session/session'
import { followerOf } from '../../setup/customizeData'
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
        // The one who follows the kid (Sparky, once picked in My Room) is named on the cards and certificate.
        buddyName: followerOf(companionId, buddyName ?? companionId, look, badges).name,
        look,
        badges,
      }}
      saveAs={user?.username}
      initialMode={initialMode}
      onCompleteStation={(stationId) => completeSpaceStation(stationId)}
      onLeave={() => navigate(`${paths.lobby}?open=island`)}
      onMeetSparky={() => navigate(`${paths.lobby}?open=sparky`)}
    />
  )
}
