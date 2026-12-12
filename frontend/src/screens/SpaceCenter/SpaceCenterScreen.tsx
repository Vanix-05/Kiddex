import { Navigate, useNavigate } from 'react-router-dom'
import { paths } from '../../routes/paths'
import { useSession } from '../../session/session'
import { isBuddyId } from '../../setup/quizData'
import { SpaceCutscene } from './SpaceCutscene'

/**
 * KIDDEX Space Center (/island/space-center): interactive paper-cut astronomy cutscene
 * launched from Rene Island's Space Center "Go inside" action.
 */
export function SpaceCenterScreen() {
  const navigate = useNavigate()
  const { avatar, companionId } = useSession()
  if (!isBuddyId(companionId) || !avatar) return <Navigate to={paths.lobby} replace />
  return (
    <SpaceCutscene
      onLeave={() => navigate(`${paths.lobby}?open=island`)}
      onNextActivity={() => navigate(paths.games)}
    />
  )
}
