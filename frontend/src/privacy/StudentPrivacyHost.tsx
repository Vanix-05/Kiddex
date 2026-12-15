import { useSession } from '../session/session'
import { PrivacyNote } from './PrivacyNote'

/**
 * Revision step 1b: shows the Student's privacy note once (per version) over the first
 * Student screen after the login: the setup storybook for a new Student (it waits for
 * the note, see SetupFrame), or the Lobby for a Student who set up before this.
 * Rendered by RequireRole on Student pages, except the Lobby: there LazyLobby shows it
 * once the classroom is on screen and the loading video has gone.
 */
export function StudentPrivacyHost() {
  const { user, privacyNoteSeen, markPrivacyNoteSeen } = useSession()
  if (user?.role !== 'student' || privacyNoteSeen) return null
  return <PrivacyNote onDone={markPrivacyNoteSeen} />
}
