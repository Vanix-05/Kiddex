import { useNavigate, useSearchParams } from 'react-router-dom'
import { HealthCenter } from './HealthCenter'

/**
 * Dev only (/dev/health-center): the Health Center with a sample Student, no login.
 * ?buddy=kitty tries another buddy; ?fail makes the badge save fail (to see Try again).
 * Back to island and Try it on go to the dev Lobby.
 */
export function DevHealthCenterScreen() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const buddy = params.get('buddy') === 'kitty' ? 'kitty' : 'fox'
  return (
    <HealthCenter
      student={{ name: 'Ana', avatar: 'girl', buddy, buddyName: buddy === 'fox' ? 'Fox' : 'Kitty', look: { hair: 'ginger', shirt: 'mint', youExtra: 'flower', buddyColor: 'purple', buddyExtra: 'scarf' } }}
      onFinish={() =>
        new Promise<void>((resolve, reject) => setTimeout(() => (params.has('fail') ? reject(new Error('dev')) : resolve()), 700))
      }
      onLeave={() => navigate('/dev/lobby?hc&open=island')}
      onTryOn={() => navigate('/dev/lobby?hc&open=dressUp')}
    />
  )
}
