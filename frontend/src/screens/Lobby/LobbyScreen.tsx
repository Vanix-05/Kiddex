import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { NameTicket } from '../../components/NameTicket/NameTicket'
import { Companion } from '../../companions/Companion'
import { KidRig } from '../../companions/wardrobe/KidRig'
import { rememberLobbySpot } from '../../games/allGames/pageMemory'
import { LoadProblem } from '../../games/LoadProblem'
import { paths } from '../../routes/paths'
import { useSession } from '../../session/session'
import { kidLook, lookBuddyColor, lookBuddyExtras, lookYouExtras, ISLAND } from '../../setup/customizeData'
import { isBuddyId } from '../../setup/quizData'
import { MainLobby } from './MainLobby'
import { OpeningClassroom } from './OpeningClassroom'
import { useLobbyData } from './useLobbyData'

/**
 * Rene Island, the class Lobby (/lobby): the logged-in Student walks around
 * their section's classroom with their buddy, in their Customize look.
 * Their progress and mission are real (useLobbyData), and so are their classmates
 * (the section's Students who have the Lobby open now: the live Lobby).
 * onReady: the classroom is on screen (or couldn't open), so a loading screen over it can go.
 */
/** The Student joins their own section's live Lobby (the server knows which from the login). */
const STUDENT_LIVE = { role: 'student' } as const

export function LobbyScreen({ onReady }: { onReady?: () => void }) {
  const navigate = useNavigate()
  const { user, avatar, companionId, buddyName, name, nameShown, island, look, badges, owned, room, saveLook, saveName, setNameShown, buyItem, saveRoom, logOut, privacyNoteSeen } =
    useSession()
  // No name yet (an account from before names, or the Teacher's Reset name): the boat ticket first.
  // It stays until saved; once closed, it doesn't come back in this visit.
  // It waits for the privacy note (step 1b): "Who sees your info?" comes first.
  const [ticketDone, setTicketDone] = useState(false)
  const { data, error, retry } = useLobbyData()
  const [params] = useSearchParams()
  const at = params.get('at')
  // Back from the Health Center: ?open=island or ?open=dressUp (&back=healthCenter: Dress Up's back button returns there).
  // From the Space Center's "Meet Sparky": ?open=sparky (My Room on Sparky).
  const open = params.get('open')
  const fromHealthCenter = params.get('back') === 'healthCenter'

  // The data couldn't load: let the loading video go, so the Try again card shows.
  const failed = !data && !!error
  useEffect(() => {
    if (failed) onReady?.()
  }, [failed, onReady])

  // No character or buddy yet: the first-time setup comes first.
  if (!avatar || !isBuddyId(companionId)) return <Navigate to={paths.setup.quiz} replace />
  if (!data) return failed ? <LoadProblem title="We couldn’t open your classroom" error={error} onRetry={retry} /> : <OpeningClassroom />

  const buddy = buddyName ?? companionId
  const { mission } = data

  return (
    <>
    {privacyNoteSeen && !name && !ticketDone && (
      <NameTicket
        mode="again"
        island={island ?? ISLAND}
        buddyKind={buddy}
        kidHead={<KidRig kid={avatar} look={kidLook(look, avatar)} extras={lookYouExtras(look)} still />}
        buddyHead={<Companion id={companionId} still buddyColor={lookBuddyColor(look)} extras={lookBuddyExtras(look)} />}
        onSave={saveName}
        onDone={() => setTicketDone(true)}
      />
    )}
    <MainLobby
      student={{
        id: user?.username,
        name: name ?? '',
        nameShown,
        avatar,
        buddy: companionId,
        buddyName: buddy,
        look,
        badges,
        owned,
        room,
      }}
      onBuy={buyItem}
      onSaveRoom={saveRoom}
      onShowName={setNameShown}
      data={data}
      startAt={at === 'stage' || at === 'match' ? at : undefined}
      startIn={open === 'island' || open === 'dressUp' || open === 'sparky' ? open : undefined}
      dressUpBack={fromHealthCenter ? { label: 'Health Center', go: () => navigate(paths.healthCenter) } : undefined}
      onBuilding={(id) => {
        if (id === 'healthCenter') navigate(paths.healthCenter)
        if (id === 'spaceCenter') navigate(paths.spaceCenter)
      }}
      onReady={onReady}
      onSaveLook={saveLook}
      live={STUDENT_LIVE}
      onPlay={(game, from) =>
        mission.lessonId ? navigate(`${paths.play}/${game}?from=${from}&lesson=${mission.lessonId}`) : navigate(paths.games)
      }
      onAllGames={(spot) => {
        rememberLobbySpot(spot)
        navigate(paths.games)
      }}
      onLogOut={() => {
        logOut()
        navigate(paths.welcome)
      }}
    />
    </>
  )
}
