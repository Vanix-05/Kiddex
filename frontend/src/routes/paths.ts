/** All route paths in one place, so links never drift out of sync. */
export const paths = {
  /** Welcome card: "Let's play!" (popup + notebook pages) or the "Teacher? Log in here" link. */
  welcome: '/',
  /**
   * First-time setup, for students with no buddy yet: one storybook at /setup
   * (Boy or Girl -> quiz -> "your perfect buddy is..." -> Pick your buddy).
   * gender, reveal and pet are old links that now redirect to /setup.
   */
  setup: {
    quiz: '/setup',
    gender: '/setup/gender',
    reveal: '/setup/reveal',
    pet: '/setup/pet',
  },
  /** After the first-time setup: dress up you and your buddy, then sail to the Lobby. */
  customize: '/customize',
  /** Rene Island, the Main Lobby: the Student's section classroom. ?at=stage|match: start at that corner.
      ?open=island|dressUp: open the island map, or My Room's Dress Up (back from the Health Center). */
  lobby: '/lobby',
  /** All games: every mini game as a card, the mission at the top. The only way into the games. */
  games: '/games',
  /** The Health Center (island building, free practice), from the island map's Go inside. */
  healthCenter: '/island/health-center',
  /** The Space Center (island building, interactive paper-cut cutscene), from the island map's Go inside. */
  spaceCenter: '/island/space-center',
  /** A mini game: /play/quiz-show or /play/match-up, with ?lesson=<id>&from=games|mission. */
  play: '/play',
  /** Teacher Login, and the Teacher Dashboard (the planner). Lessons steps: /teacher/lessons/:id/making|check|games */
  teacher: {
    login: '/teacher/login',
    home: '/teacher',
    lessons: '/teacher/lessons',
    students: '/teacher/students',
    progress: '/teacher/progress',
    lobby: '/teacher/lobby',
    /** Admin mode's new tab: takes the Admin's token from the Admin page, then opens the planner. */
    adminMode: '/teacher/admin-mode',
  },
  /** The Admin page (Teacher accounts). No link to it anywhere in the app: the admin types the address. */
  admin: {
    login: '/admin/login',
    home: '/admin',
  },
} as const
