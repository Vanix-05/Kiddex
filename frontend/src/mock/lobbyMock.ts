// FAKE DATA: delete each part when it becomes real (later steps).
//
// The Student's progress and today's mission are REAL now (GET /api/student/games).
// Classmates are REAL too (the live Lobby, screens/Lobby/live/).
// Still fake: the Class Garden and Ollie's lines.
// Screens never import this file. The Lobby reads it through
// src/screens/Lobby/useLobbyData.ts, so the real API can replace it later
// without touching the screen.

import type { LobbyData } from '../screens/Lobby/lobbyData'

export const lobbyMock: Pick<LobbyData, 'garden'> = {
  // The whole section's sampaguita: 9 of 12 missions so far (it shows buds).
  garden: { done: 9, goal: 12 },

}

/** Short lines Ollie's speech bubble rotates through. `mission`: today's pack name, or null (no mission). */
export function ollieLines(mission: string | null): string[] {
  return [
    'Hoo! Tap me for today’s mission!',
    ...(mission ? [`Don’t forget: ${mission}!`] : []),
    'Play lessons to shine on the Star Students board!',
    'Be kind to your classmates!',
  ]
}
