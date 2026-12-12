import { useNavigate, useSearchParams } from 'react-router-dom'
import { SpaceCutscene } from './SpaceCutscene'

/**
 * Dev only (/dev/space-center): previews the complete Space Center interactive
 * paper-cut cutscene without login. `?start=1` begins immediately.
 */
export function DevSpaceCenterScreen() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  return (
    <SpaceCutscene
      autoStart={params.has('start')}
      onLeave={() => navigate('/dev/lobby?open=island')}
      onNextActivity={() => navigate('/dev/all-games')}
    />
  )
}
