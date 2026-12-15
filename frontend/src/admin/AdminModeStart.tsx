import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { paths } from '../routes/paths'
import { useSession } from '../session/session'
import { setAdminMode, takeHandOff } from './adminMode'
import styles from './admin.module.css'

/**
 * /teacher/admin-mode: the new tab that "Open as Teacher" opens. It takes the
 * Admin's 30-minute token from the Admin page (once), logs this tab in as that
 * Teacher in Admin mode and opens the planner. Opened any other way (a reload,
 * a copied link), there is nothing to take: it says to open it from the Admin page.
 */
export function AdminModeStart() {
  const navigate = useNavigate()
  const { startAdminMode } = useSession()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const data = takeHandOff()
    if (!data) {
      // Set once after the first render: the hand-off can only be read in the browser.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFailed(true)
      return
    }
    setAdminMode({ teacher: data.teacher, endsAt: data.endsAt, ...(data.sectionId ? { sectionId: data.sectionId } : {}) })
    startAdminMode(data.token, data.teacher)
    navigate(paths.teacher.home, { replace: true })
  }, [navigate, startAdminMode])

  return (
    <div className={styles.page}>
      <main className={`${styles.column} ${styles.modeStart}`}>
        {failed ? (
          <div className={styles.listMessage} role="alert">
            <p>Admin mode opens only from the Admin page. Tap Open as Teacher there again.</p>
            <Link className={styles.secondaryButton} to={paths.admin.home}>
              Go to the Admin page
            </Link>
          </div>
        ) : (
          <p className={styles.listMessage} role="status">
            Opening the classes…
          </p>
        )}
      </main>
    </div>
  )
}
