import { Navigate, Outlet } from 'react-router-dom'
import { paths } from '../../routes/paths'
import { useSession } from '../../session/session'
import { pullInGate } from './pullIn/pullInGate'

/**
 * Wraps every /setup page (the storybook draws its own desk and book). Only
 * first-time students (no buddy yet) get in; anyone with a buddy goes on to
 * the Customize Bridge (this also catches the moment "Choose" saves the
 * buddy, before its own navigation lands). The one
 * exception: while "the buddy pulls you in" and the magic fall play (right
 * after Choose), the storybook stays (see pullInGate.ts).
 */
export function SetupFrame() {
  const { companionId, privacyNoteSeen } = useSession()
  if (companionId && !pullInGate.isPlaying()) return <Navigate to={paths.customize} replace />
  // Step 1b: the storybook (and its bedroom clip) waits until the Student has read the
  // privacy note (RequireRole shows it on top of this plain sky).
  if (!privacyNoteSeen) return <div style={{ position: 'fixed', inset: 0, background: 'var(--color-sky)' }} />
  return <Outlet />
}
