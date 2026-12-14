import { QueryClientProvider } from '@tanstack/react-query'
import { Outlet } from 'react-router-dom'
import { AdminModeBar } from '../../admin/AdminModeBar'
import { teacherQueryClient } from '../api/queryClient'
import { PrintCardsProvider } from '../print/PrintCardsProvider'
import { TeacherDataProvider } from './TeacherDataProvider'

/**
 * Around every Teacher route: the server data cache and the in-memory Teacher
 * data. It sits above both the planner and the full-screen game preview, so
 * going to a preview and back keeps the open section tab, To dos and
 * review-pack switches (they live only in memory for now).
 */
export function TeacherShell() {
  return (
    <QueryClientProvider client={teacherQueryClient}>
      <TeacherDataProvider>
        {/* Login cards print from My Students and the New code popup. */}
        <PrintCardsProvider>
          <Outlet />
          {/* Admin mode only (the Admin inside these classes): the maroon ribbon in a game
              preview and the Lobby. The planner shows it in its own top row. */}
          <AdminModeBar />
        </PrintCardsProvider>
      </TeacherDataProvider>
    </QueryClientProvider>
  )
}
