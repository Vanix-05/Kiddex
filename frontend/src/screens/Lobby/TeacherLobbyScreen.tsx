import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { CARD_TYPE_FOR_GAME } from '../../content/questionCard'
import { GAMES, xpFor } from '../../games/session'
import { assignmentOrder, makeBoard, noMission } from '../../games/studentData'
import { sectionKeys, sectionsApi } from '../../teacher/api/sectionsApi'
import { useLessonLoad, useSection } from '../../teacher/data/useTeacherData'
import type { Mission, StudentProgress } from './lobbyData'
import { MainLobby } from './MainLobby'
import { OpeningClassroom } from './OpeningClassroom'
import { lobbyDataFrom } from './useLobbyData'
import { isAdminMode } from '../../admin/adminMode'

/** The Teacher's view shows no Student numbers (its top bar has none anyway). */
const NO_PROGRESS: StudentProgress = { level: 1, xp: 0, xpGoal: 300, stars: 0, streakDays: 0 }

/**
 * The Teacher's view-only visit to a section's classroom (/teacher/lobby,
 * full screen over the planner). The same Lobby as the Students', with the
 * Teacher as Ollie (MainLobby's `viewer`). It never calls the Student address:
 * the mission is the section's assignment with the soonest due date (nothing
 * done), and the chalkboard comes from that lesson's approved questions.
 */
export function TeacherLobbyScreen({
  teacherName,
  section,
  onBack,
  onBoard,
}: {
  teacherName: string
  section: string
  onBack: () => void
  /** The Star Students cork board: Progress → Star Students. */
  onBoard?: () => void
}) {
  const { active } = useSection()
  const sectionId = active?.id ?? ''
  const assignments = useQuery({
    queryKey: sectionKeys.assignments(sectionId),
    queryFn: () => sectionsApi.assignments(sectionId),
    enabled: !!sectionId,
  })
  const order = useMemo(() => assignmentOrder(assignments.data ?? []), [assignments.data])
  const pick = order[0]
  const { lesson, loading } = useLessonLoad(pick?.lessonId)

  const mission = useMemo((): Mission => {
    if (!pick || !lesson) return noMission(teacherName, (assignments.data?.length ?? 0) > 0)
    const approved = lesson.questions.filter((q) => q.status === 'approved')
    const count = (game: (typeof pick.games)[number]) => approved.filter((q) => q.type === CARD_TYPE_FOR_GAME[game]).length
    return {
      state: 'open',
      assignmentId: pick.id,
      lessonId: pick.lessonId,
      name: pick.name,
      lessonTitle: lesson.title,
      subject: lesson.subject,
      teacher: teacherName,
      dueDate: pick.dueDate,
      games: pick.games,
      done: [],
      bestStars: {},
      maxXp: pick.games.reduce((sum, g) => sum + xpFor(Math.min(GAMES[g].roundSize, count(g))), 0),
      board: makeBoard(lesson.questions),
      hasLessons: true,
      // The section's other packs, in the order the Lobby gives them to Students.
      waiting: order.slice(1).map((a) => ({ name: a.name, dueDate: a.dueDate })),
    }
  }, [pick, order, lesson, teacherName, assignments.data])

  const data = useMemo(() => lobbyDataFrom(NO_PROGRESS, mission), [mission])
  // The section's Students who have the Lobby open right now (the live Lobby, view only).
  const live = useMemo(() => (sectionId ? { role: 'teacher' as const, sectionId } : undefined), [sectionId])
  const island = active?.islandName ?? 'Rene Island'
  // Admin mode (revision step 7): the Admin only watches; Ollie stays with the real Teacher.
  const watchOnly = isAdminMode()
  const viewer = useMemo(
    () => ({ name: teacherName, section, island, onBack, onBoard, watchOnly }),
    [teacherName, section, island, onBack, onBoard, watchOnly],
  )

  // Wait for the mission, so the room's chalkboard is written once.
  if ((sectionId && assignments.isPending) || (pick && loading)) return <OpeningClassroom />
  return <MainLobby viewer={viewer} data={data} live={live} />
}
