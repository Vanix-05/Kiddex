import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { TextInput } from '../../../components/TextInput/TextInput'
import { Button } from '../../../components/Button/Button'
import { paths } from '../../../routes/paths'
import { useSession, type TeacherLoginState } from '../../../session/session'
import { LoginCard } from '../LoginCard'
import { BackLink, FormError } from './shared'
import styles from './steps.module.css'

/** Show "Waking up KIDDEX…" when logging in takes longer than this. */
const WAKING_AFTER_MS = 5000

/**
 * Teacher Login (/teacher/login): email + password, checked by the backend.
 * Teacher accounts are made by an admin (no Register page); an admin also resets
 * forgotten passwords. When the backend ended a login, a notice shows above the form.
 */
export function TeacherLoginStep() {
  const navigate = useNavigate()
  const notice = (useLocation().state as TeacherLoginState | null)?.notice
  const { logInTeacher } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // The free backend sleeps when not used: if logging in takes a while, say why.
  const [waking, setWaking] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    const wakingTimer = window.setTimeout(() => setWaking(true), WAKING_AFTER_MS)
    try {
      await logInTeacher(email, password)
      navigate(paths.teacher.home)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    } finally {
      window.clearTimeout(wakingTimer)
      setWaking(false)
    }
  }

  const errorProps = {
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? 'teacher-login-error' : undefined,
  }

  return (
    <LoginCard title="Teacher Login" subtitle="For teachers">
      {notice && !error && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <TextInput
          label="Email"
          icon="user"
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          {...errorProps}
        />
        <TextInput
          label="Password"
          icon="lock"
          type="password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          {...errorProps}
        />
        <FormError id="teacher-login-error" message={error} />
        <Button type="submit" withArrow fullWidth disabled={submitting}>
          {submitting ? 'Logging in…' : 'Log In'}
        </Button>
        {waking && (
          <p className={styles.waking} role="status">
            Waking up KIDDEX… this can take up to a minute.
          </p>
        )}
      </form>
      <p className={styles.hint}>New here or forgot your password? Ask your school’s KIDDEX admin.</p>

      <BackLink to={paths.welcome}>I’m a Student</BackLink>
    </LoginCard>
  )
}
