// Kept tiny (no imports) so the Lobby and All games can count stars without loading the games.

/**
 * Stars on the DepEd descriptor cut-offs (DO 15, s. 2026): 1 at 75% (Connecting, the
 * minimum standard), 2 at 80% (Benchmarking), 3 at 90% (Advancing); under 75% none.
 * Same as backend starsFor.
 */
export function starsFor(right: number, total: number): 0 | 1 | 2 | 3 {
  const share = total > 0 ? right / total : 0
  return share >= 0.9 ? 3 : share >= 0.8 ? 2 : share >= 0.75 ? 1 : 0
}

/** The share each next star needs: 1★ at 75%, 2★ at 80%, 3★ at 90%. */
export const STAR_AT = [0.75, 0.8, 0.9] as const
