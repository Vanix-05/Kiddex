import { useQuery, useQueryClient } from '@tanstack/react-query'
import { authApi, type AdminVisit, type Me, type PasswordFlags, type TermsState } from '../api/authApi'

/** GET /api/auth/me in the Teacher cache: loaded once per page load. */
export const meKey = ['me'] as const

/**
 * The Teacher's password flags (key button dot, sticky note). null while
 * loading or if the call failed: then nothing shows (it never blocks the page).
 */
export function usePasswordFlags(): PasswordFlags | null {
  return useMe()?.password ?? null
}

function useMe(): Me | undefined {
  const { data } = useQuery({
    queryKey: meKey,
    queryFn: authApi.me,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })
  return data
}

/** Revision step 7: true in Admin mode (the Admin inside these classes), from the server. */
export function useAdminModeFlag(): boolean {
  return useMe()?.adminMode === true
}

/** Revision step 7: the Admin's newest visit to show the Teacher (null = none, or not loaded). */
export function useAdminVisit(): AdminVisit | null {
  return useMe()?.adminVisit ?? null
}

/** The visit note's X: gone at once on this tab. */
export function useHideAdminVisit() {
  const queryClient = useQueryClient()
  return () => queryClient.setQueryData<Me>(meKey, (old) => (old ? { ...old, adminVisit: null } : old))
}

/** Changes the cached flags at once (after Change password, or the note's X). */
export function useSetPasswordFlags() {
  const queryClient = useQueryClient()
  return (flags: Partial<PasswordFlags>) =>
    queryClient.setQueryData<Me>(meKey, (old) => (old ? { ...old, password: { ...old.password, ...flags } } : old))
}

/**
 * Step 1b: the terms to agree to, or null (loading, failed, already agreed, an older
 * server, or Admin mode). Never shown before /api/auth/me answers.
 */
export function useTermsToAgree(): TermsState | null {
  const terms = useMe()?.terms
  return terms && !terms.accepted ? terms : null
}

/** After "I agree" worked: the card goes away on this tab. */
export function useTermsAgreed() {
  const queryClient = useQueryClient()
  return () =>
    queryClient.setQueryData<Me>(meKey, (old) => (old?.terms ? { ...old, terms: { ...old.terms, accepted: true } } : old))
}
