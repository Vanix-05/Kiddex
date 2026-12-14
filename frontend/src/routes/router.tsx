import { createBrowserRouter, Navigate } from 'react-router-dom'
import { paths } from './paths'
import { syncPageArea } from './pageArea'
import { RequireRole } from './RequireRole'
import { LoadErrorScreen } from '../components/LoadError/LoadErrorScreen'
import { LoginScreen } from '../screens/LoginScreen/LoginScreen'
import { WelcomeStep } from '../screens/LoginScreen/steps/WelcomeStep'
import { TeacherLoginStep } from '../screens/LoginScreen/steps/TeacherLoginStep'
import { SetupFrame } from '../screens/Setup/SetupFrame'
import { SetupBook } from '../screens/Setup/SetupBook'
import { CustomizeScreen } from '../screens/Customize/CustomizeScreen'
import { LazyDevLobbyScreen, LazyLobbyScreen } from '../screens/Lobby/LazyLobby'
import { TeacherPlanner } from '../teacher/planner/TeacherPlanner'
import { TeacherShell } from '../teacher/data/TeacherShell'
import { LazyTeacherPreviewScreen } from '../teacher/preview/LazyPreview'
import { LazyPlayScreen } from '../games/LazyPlay'
import { LazyAllGamesScreen } from '../games/allGames/LazyAllGames'

export const router = createBrowserRouter([
  {
    // Every page: if something fails (most often a piece of the app that didn't
    // download on slow internet), show the friendly "We got dizzy" screen
    // instead of React Router's developer error. See components/LoadError.
    errorElement: <LoadErrorScreen />,
    children: [
      // Login: one beach scene, the card on the right changes per step. The
      // Student popup and notebook pages open over the Welcome card (same URL).
      // Open to everyone (no login needed).
      {
        element: <LoginScreen />,
        children: [
          { path: paths.welcome, element: <WelcomeStep /> },
          { path: paths.teacher.login, element: <TeacherLoginStep /> },
        ],
      },

      // Old links: keep them working.
      { path: '/login', element: <Navigate to={paths.welcome} replace /> },
      { path: '/learner/*', element: <Navigate to={paths.welcome} replace /> },
      { path: '/educator/login', element: <Navigate to={paths.teacher.login} replace /> },
      { path: '/educator', element: <Navigate to={paths.teacher.home} replace /> },

      // Student screens
      {
        element: <RequireRole role="student" />,
        children: [
          // First-time setup (no buddy yet): one storybook, Boy or Girl -> quiz ->
          // "your perfect buddy is..." -> Pick your buddy, all at /setup.
          {
            element: <SetupFrame />,
            children: [
              { path: paths.setup.quiz, element: <SetupBook /> },
              // The old separate pages: the storybook starts at /setup.
              { path: paths.setup.gender, element: <Navigate to={paths.setup.quiz} replace /> },
              { path: paths.setup.reveal, element: <Navigate to={paths.setup.quiz} replace /> },
              { path: paths.setup.pet, element: <Navigate to={paths.setup.quiz} replace /> },
            ],
          },
        ],
      },
      // After setup (outside SetupFrame, which sends anyone with a buddy away). A
      // Student with no buddy yet is sent to the setup storybook first.
      {
        element: <RequireRole role="student" afterSetup />,
        children: [
          { path: paths.customize, element: <CustomizeScreen /> },
          // Its own download, with Pixi (screens/Lobby/preloadLobby.ts).
          { path: paths.lobby, element: <LazyLobbyScreen /> },
          // All games, and the mini games (Quiz Show, Match Up): their own downloads too.
          { path: paths.games, element: <LazyAllGamesScreen /> },
          { path: `${paths.play}/:gameId`, element: <LazyPlayScreen /> },
          // The Health Center (island building): its own download.
          {
            path: paths.healthCenter,
            lazy: () => import('../screens/HealthCenter/HealthCenterScreen').then((m) => ({ Component: m.HealthCenterScreen })),
          },
          // The Space Center (interactive paper-cut cutscene): its own download.
          {
            path: paths.spaceCenter,
            lazy: () => import('../screens/SpaceCenter/SpaceCenterScreen').then((m) => ({ Component: m.SpaceCenterScreen })),
          },
        ],
      },

      // Teacher Dashboard: one planner. It draws the pages itself (so it can flip
      // between them); these child routes only list the URLs it knows.
      // TeacherShell holds the Teacher data for the planner AND the game preview,
      // so a preview and back keeps what the Teacher has in memory.
      {
        element: <RequireRole role="teacher" />,
        children: [
          {
            element: <TeacherShell />,
            children: [
              {
                path: paths.teacher.home,
                element: <TeacherPlanner />,
                children: [
                  { index: true, element: null },
                  { path: 'lessons', element: null },
                  { path: 'lessons/:id/making', element: null },
                  { path: 'lessons/:id/check', element: null },
                  { path: 'lessons/:id/games', element: null },
                  { path: 'students', element: null },
                  { path: 'progress', element: null },
                  { path: 'lobby', element: null },
                ],
              },
              // Preview as a student: a game with the lesson's approved questions, full
              // screen like /play (outside the planner book). Its own download. Nothing is saved.
              { path: `${paths.teacher.lessons}/:id/preview/:gameId`, element: <LazyTeacherPreviewScreen /> },
            ],
          },
        ],
      },

      // Admin mode (revision step 7): the tab "Open as Teacher" opens. Not behind
      // RequireRole: it is the one that logs this tab in (admin/AdminModeStart.tsx).
      {
        path: paths.teacher.adminMode,
        lazy: () => import('../admin/AdminModeStart').then((m) => ({ Component: m.AdminModeStart })),
      },

      // The Admin page (Teacher accounts only). Its own download, so Students and
      // Teachers never load it; nothing in the app links to it.
      {
        path: paths.admin.login,
        lazy: () => import('../admin/AdminLoginPage').then((m) => ({ Component: m.AdminLoginPage })),
      },
      {
        path: paths.admin.home,
        lazy: () => import('../admin/AdminTeachersPage').then((m) => ({ Component: m.AdminTeachersPage })),
      },

      // Dev only: every traced companion, to check the rig (not in production builds).
      ...(import.meta.env.DEV
        ? [
            {
              path: '/dev/companions',
              lazy: () =>
                import('../screens/DevCompanions/DevCompanionsScreen').then((m) => ({ Component: m.DevCompanionsScreen })),
            },
            // Every buddy color and kid skin at once, to check they all look cute.
            {
              path: '/dev/looks',
              lazy: () => import('../screens/DevLooks/DevLooksScreen').then((m) => ({ Component: m.DevLooksScreen })),
            },
            // The Customize Bridge with no login: ?kid=girl|boy.
            {
              path: '/dev/bridge',
              lazy: () => import('../screens/DevBridge/DevBridgeScreen').then((m) => ({ Component: m.DevBridgeScreen })),
            },
            // The kids drawn from wardrobe pieces: moves, every piece and color.
            {
              path: '/dev/wardrobe',
              lazy: () => import('../screens/DevWardrobe/DevWardrobeScreen').then((m) => ({ Component: m.DevWardrobeScreen })),
            },
            // The Go to Lobby cutscene with a sample Student: ?p=a|b, ?t=7.5 holds one moment.
            {
              path: '/dev/cutscene',
              lazy: () => import('../screens/DevCutscene/DevCutsceneScreen').then((m) => ({ Component: m.DevCutsceneScreen })),
            },
            // The bedroom intro clip into the setup storybook, on a loop: ?t=8 holds one moment.
            {
              path: '/dev/intro',
              lazy: () => import('../screens/DevIntro/DevIntroScreen').then((m) => ({ Component: m.DevIntroScreen })),
            },
            // "The buddy pulls you in" and the magic fall, on a loop: ?buddy=fox, ?t=4, ?video=0, ?part=fall,
            // ?gender=girl (the wide shot), ?wide=0 (the old rush instead), ?zoom=1.335 (the end fade).
            {
              path: '/dev/pullin',
              lazy: () => import('../screens/DevPullIn/DevPullInScreen').then((m) => ({ Component: m.DevPullInScreen })),
            },
            // The Main Lobby with a sample Student, no login needed: ?p=a|b, &fps shows the frame rate.
            { path: '/dev/lobby', element: <LazyDevLobbyScreen /> },
            // Every mini game and state with a sample Student: links at /dev/games.
            {
              path: '/dev/games',
              lazy: () => import('../games/dev/DevGamesScreen').then((m) => ({ Component: m.DevGamesScreen })),
            },
            // All games with a sample moment: ?sample=today|none|done|nomatch (links at /dev/games).
            {
              path: '/dev/all-games',
              lazy: () => import('../games/dev/DevAllGamesScreen').then((m) => ({ Component: m.DevAllGamesScreen })),
            },
            // The Health Center with a sample Student: ?buddy=kitty, ?fail (the badge save fails).
            {
              path: '/dev/health-center',
              lazy: () => import('../screens/HealthCenter/DevHealthCenterScreen').then((m) => ({ Component: m.DevHealthCenterScreen })),
            },
            // The Space Center interactive paper-cut cutscene without login (?start=1 begins right away).
            {
              path: '/dev/space-center',
              lazy: () => import('../screens/SpaceCenter/DevSpaceCenterScreen').then((m) => ({ Component: m.DevSpaceCenterScreen })),
            },
            {
              path: '/dev/play/:gameId',
              lazy: () => import('../games/dev/DevGamesScreen').then((m) => ({ Component: m.DevPlayScreen })),
            },
          ]
        : []),

      { path: '*', element: <Navigate to={paths.welcome} replace /> },
    ],
  },
])

// data-area="admin" on <html> while an /admin page is open (see pageArea.ts):
// set from the address right away, and again on every page change.
syncPageArea(router.state.location.pathname)
router.subscribe((state) => syncPageArea(state.location.pathname))
