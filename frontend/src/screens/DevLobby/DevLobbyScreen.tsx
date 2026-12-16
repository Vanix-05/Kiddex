import { useEffect, useState } from 'react'
import { followerPicture, kidPicture } from '../Lobby/useLobbyCast'
import type { LiveClassmate } from '../Lobby/live/useLiveClassmates'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { MainLobby } from '../Lobby/MainLobby'
import { SAMPLE_PROGRESS, sampleMission } from '../../games/dev/sampleCards'
import { lobbyDataFrom, lobbyProgress } from '../Lobby/useLobbyData'
import type { LobbyStudent } from '../Lobby/useLobbyCast'
import type { Look } from '../../setup/customizeData'
import { companionRegistry } from '../../companions/registry'
import { isBuddyId } from '../../setup/quizData'
import { sampleBoard, type SampleBoardMode } from './sampleBoard'
import { sampleStats } from './sampleStats'

/** Sample Students for the Lobby (the same two as /dev/cutscene). */
const PRESETS: Record<string, LobbyStudent> = {
  // Girl + purple fox with a scarf
  a: {
    name: 'Ana',
    avatar: 'girl',
    buddy: 'fox',
    buddyName: 'Fox',
    look: { hair: 'ginger', shirt: 'mint', youExtra: 'flower', buddyColor: 'purple', buddyExtra: 'scarf' },
  },
  // Boy (dark skin) + mint axolotl with a bow
  b: {
    name: 'Juan Dela Cruz',
    avatar: 'boy',
    buddy: 'axolotl',
    buddyName: 'Axolotl',
    look: { skin: 'skin6', hair: 'black', shirt: 'blue', youExtra: 'glasses', buddyColor: 'mint', buddyExtra: 'bow' },
  },
}

/**
 * Dev only (/dev/lobby): the Main Lobby with a sample Student and the sample
 * lessons (games/dev/sampleCards.ts), no login needed. ?p=a (girl + fox) or ?p=b
 * (boy + axolotl); ?mission=open (1 of 2 done, the default), queue (open + 2 more
 * missions waiting), done (complete, a spin
 * is ready), none (no mission), ideas (the chalkboard's key ideas); add &fps to see
 * the frame rate. &buddy=kitty tries another buddy (My Room's Dress Up); &allStickers earns every
 * sticker in My Room's Stats. &hc: the Health Center is finished (its Dress Up items unlock). &shown: the Student shows their name in the Lobby (My Room's
 * switch changes it on this page only). ?teacher shows the Teacher's view-only visit.
 */
/** &mate=full|few|none: a sample classmate's Buddy card opens by itself (what they earned). */
const MATE_EARNED: Record<string, { badges: string[]; stickers: string[] }> = {
  full: {
    badges: ['health', 'space'],
    stickers: ['first-game', 'tried-them-all', 'games-25', 'streak-3', 'streak-7', 'right-50', 'right-250', 'first-3-stars', 'on-my-own', 'perfect-round', 'topic-master'],
  },
  few: { badges: [], stickers: ['first-game', 'streak-3'] },
  badge: { badges: ['health'], stickers: ['first-game', 'tried-them-all', 'streak-3', 'right-50', 'on-my-own'] },
  none: { badges: [], stickers: [] },
}

function useSampleMate(kind: string | null): LiveClassmate | 'loading' | undefined {
  const [mate, setMate] = useState<LiveClassmate | undefined>()
  useEffect(() => {
    if (!kind || !MATE_EARNED[kind]) return
    const look: Look = { skin: 'skin3', hair: 'brown', shirt: 'red', hairStyle: 'spiky', buddyColor: 'original' }
    Promise.all([kidPicture('boy', look), followerPicture('otter', look)]).then(([kid, buddy]) =>
      setMate({
        id: 'sample-mate',
        name: 'Miguel',
        avatar: 'boy',
        look,
        buddy: 'otter',
        buddyName: 'Otter',
        level: 4,
        ...MATE_EARNED[kind],
        kidUrl: kid.url,
        buddyUrl: buddy.url,
      }),
    )
  }, [kind])
  if (!kind || !MATE_EARNED[kind]) return undefined
  return mate ?? 'loading'
}

export function DevLobbyScreen() {
  const [params] = useSearchParams()
  const sampleMate = useSampleMate(params.get('mate'))
  // &done (old link): the same as ?mission=done. &ballOff: the Teacher put the sipa ball away.
  const sample = lobbyDataFrom(
    lobbyProgress(SAMPLE_PROGRESS),
    sampleMission(params.has('done') ? 'done' : params.get('mission')),
  )
  // &lv=N: the Student's level (My Room's Dress Up locks items by level).
  const lv = Number(params.get('lv'))
  const withLevel = lv > 0 ? { ...sample.student, level: lv } : sample.student
  // &stars=N: the Student's stars (the Star Shop's balance).
  const starsParam = params.get('stars')
  const withStars = starsParam === null ? withLevel : { ...withLevel, stars: Number(starsParam) }
  const data = { ...sample, student: withStars }
  const navigate = useNavigate()
  const presetKey = params.get('p') ?? 'a'
  const base = PRESETS[presetKey] ?? PRESETS.a
  const buddyParam = params.get('buddy')
  const preset = isBuddyId(buddyParam) ? { ...base, buddy: buddyParam, buddyName: companionRegistry[buddyParam].name } : base
  // Dress Up's saves stay on this page (no backend here).
  const [savedLook, setSavedLook] = useState<Look | null>(null)
  const [nameShown, setNameShown] = useState(params.has('shown'))
  // &hc: the Health Center is finished (Dress Up unlocks the doctor coat and the stethoscope).
  // &space: the Space Center is finished (Sparky in My Room); &follow=sparky: Sparky follows the kid.
  const badges = params.has('allBadges') ? ['health','wildlife','track','construction','barangay','library','activity','palengke','heritage','science','weather','space','farm','marine'] : [...(params.has('hc') ? ['health'] : []), ...(params.has('space') ? ['space'] : [])]
  // &owned=bigbow,banig: Star Shop items already bought (the shop's Buy keeps more on this page).
  const owned = (params.get('owned') ?? '').split(',').filter(Boolean)
  const startLook: Look = params.get('follow') === 'sparky' ? { ...preset.look, follower: 'sparky' } : preset.look
  const student = { id: `dev-${presetKey}`, ...preset, nameShown, look: savedLook ?? startLook, badges, owned }
  const at = params.get('at')
  // &open=island|dressUp: open the island map or My Room's Dress Up (back from /dev/health-center).
  const open = params.get('open')
  // &board=week|new|first|hidden: open the Star Students board with sample ranks.
  const boardParam = params.get('board')
  const board: SampleBoardMode | null = boardParam === 'week' || boardParam === 'new' || boardParam === 'first' || boardParam === 'hidden' ? boardParam : null
  // ?teacher: the Teacher's view-only visit (Ollie, no Student).
  if (params.has('teacher')) {
    return <MainLobby viewer={{ name: 'Ms. Cruz', section: 'Grade 4 – Sampaguita', island: 'Sampaguita Island', onBack: () => navigate('/dev/lobby') }} data={data} sampleBallOn={!params.has('ballOff')} />
  }
  return (
    <MainLobby
      student={student}
      data={data}
      onLogOut={() => window.location.assign('/')}
      startAt={at === 'stage' || at === 'match' || at === 'shop' ? at : undefined}
      startIn={board ? 'stars' : open === 'island' || open === 'dressUp' || open === 'sparky' ? open : undefined}
      dressUpBack={params.get('back') === 'healthCenter' ? { label: 'Health Center', go: () => navigate('/dev/health-center?done') } : undefined}
      onBuilding={(id) => {
        if (id === 'healthCenter') navigate(params.has('hc') ? '/dev/health-center?done' : '/dev/health-center')
        if (id === 'spaceCenter') navigate('/dev/space-center')
      }}
      onPlay={(game, from) => navigate(`/dev/play/${game}?from=${from}&lesson=${data.mission.lessonId ?? ''}`)}
      onAllGames={() => navigate('/dev/all-games')}
      onSaveLook={setSavedLook}
      onShowName={setNameShown}
      sampleStats={sampleStats(params.has('allStickers'))}
      sampleBoard={sampleBoard(board ?? 'week')}
      sampleBallOn={!params.has('ballOff')}
      sampleMate={sampleMate}
    />
  )
}
