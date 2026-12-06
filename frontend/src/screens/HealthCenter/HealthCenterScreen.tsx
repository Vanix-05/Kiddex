import { Navigate, useNavigate } from 'react-router-dom'
import { paths } from '../../routes/paths'
import { useSession } from '../../session/session'
import { isBuddyId } from '../../setup/quizData'
import { HEALTH_CENTER } from './healthCenterData'
import { HealthCenter } from './HealthCenter'

/** The Health Center for the logged-in Student (from the island map's "Go inside"). */
export function HealthCenterScreen() {
  const navigate = useNavigate()
  const { user, avatar, companionId, buddyName, name, look, badges, finishBuilding } = useSession()
  if (!isBuddyId(companionId) || !avatar) return <Navigate to={paths.lobby} replace />
  return (
    <HealthCenter
      student={{ name: name ?? '', avatar, buddy: companionId, buddyName: buddyName ?? companionId, look }}
      saveAs={user?.username}
      finished={badges.includes(HEALTH_CENTER)}
      onFinish={() => finishBuilding(HEALTH_CENTER)}
      onLeave={() => navigate(`${paths.lobby}?open=island`)}
      onTryOn={() => navigate(`${paths.lobby}?open=dressUp&back=healthCenter`)}
    />
  )
}
