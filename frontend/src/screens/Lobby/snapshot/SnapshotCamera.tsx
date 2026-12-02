import { useEffect, useRef, useState, type RefObject } from 'react'
import { Icon } from '../../../components/Icon/Icon'
import { RoomIcon } from '../ui/roomIcons'
import { openRoomCamera, photoFileName, savePhoto, type RoomCamera, type RoomPhoto, type SaveResult } from './photo'
import styles from './SnapshotCamera.module.css'

type State =
  | { step: 'aim' }
  | { step: 'taking'; developing: boolean }
  | { step: 'photo'; photo: RoomPhoto; fileName: string; saved: SaveResult | null; saving: boolean; failed: boolean }
  | { step: 'failed' }

/** Wait for "Say cheese!" to pop up before the photo is taken. */
const CHEESE_MS = 400

/**
 * My Room's Snapshot: a camera frame over the room with a big shutter button.
 * The photo (the room, framed, with `caption` and the date) shows on a card with
 * Save photo (phone: share sheet → Photos / Gallery; laptop: Downloads) and Back
 * (to My Room). Made on the device; nothing is uploaded.
 */
export function SnapshotCamera({
  stageRef,
  caption,
  onCheese,
  onClose,
}: {
  /** The room to photograph. */
  stageRef: RefObject<HTMLElement | null>
  /** Under the photo, e.g. "Mochi's room". */
  caption: string
  /** Just before the photo: the character says "Say cheese!". */
  onCheese: () => void
  onClose: () => void
}) {
  const [state, setState] = useState<State>({ step: 'aim' })
  // The photo is drawn straight onto the card (no waiting for the file to be made).
  const preview = useRef<HTMLCanvasElement>(null)
  const shown = state.step === 'photo' ? state.photo.canvas : null
  useEffect(() => {
    const target = preview.current
    if (!target || !shown) return
    target.width = shown.width
    target.height = shown.height
    target.getContext('2d')?.drawImage(shown, 0, 0)
  }, [shown])
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => void (alive.current = false)
  }, [])

  // Get the camera ready as soon as Snapshot opens, while the kid aims.
  const camera = useRef<Promise<RoomCamera> | null>(null)
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const opening = openRoomCamera(stage)
    camera.current = opening
    return () => {
      camera.current = null
      void opening.then((c) => c.close()).catch(() => undefined)
    }
  }, [stageRef])

  const shoot = async () => {
    const opening = camera.current
    if (!opening) return
    setState({ step: 'taking', developing: false })
    onCheese()
    await new Promise((r) => setTimeout(r, CHEESE_MS))
    if (alive.current) setState({ step: 'taking', developing: true })
    try {
      const now = new Date()
      const photo = await (await opening).take(caption, now)
      if (!alive.current) return
      setState({ step: 'photo', photo, fileName: photoFileName(now), saved: null, saving: false, failed: false })
    } catch {
      if (alive.current) setState({ step: 'failed' })
    }
  }

  const save = async () => {
    if (state.step !== 'photo' || state.saving) return
    setState({ ...state, saving: true, failed: false })
    try {
      const saved = await savePhoto(await state.photo.file, state.fileName)
      if (alive.current) setState((now) => (now.step === 'photo' ? { ...now, saved, saving: false } : now))
    } catch {
      if (alive.current) setState((now) => (now.step === 'photo' ? { ...now, saving: false, failed: true } : now))
    }
  }

  const taking = state.step === 'taking'

  return (
    <div className={styles.camera} data-no-photo>
      {taking && <div className={styles.flash} aria-hidden="true" />}

      <div className={styles.frame} data-taking={taking || undefined}>
        <span className={`${styles.corner} ${styles.tl}`} />
        <span className={`${styles.corner} ${styles.tr}`} />
        <span className={`${styles.corner} ${styles.bl}`} />
        <span className={`${styles.corner} ${styles.br}`} />
      </div>

      <div className={styles.top}>
        <span className={styles.pill}>
          <RoomIcon name="camera" size={20} />
          Snapshot
        </span>
        <button type="button" className={styles.pill} onClick={onClose}>
          <Icon name="arrowLeft" size={18} />
          Back
        </button>
      </div>

      {(state.step === 'aim' || taking) && (
        <div className={styles.bottom}>
          <button type="button" className={styles.shutter} onClick={() => void shoot()} disabled={taking} aria-label="Take a photo">
            <span className={styles.shutterInner}>
              <RoomIcon name="camera" size={34} />
            </span>
          </button>
          <span className={styles.hint} role="status">
            {state.step === 'taking' ? (
              state.developing ? 'Making your photo…' : 'Say cheese!'
            ) : (
              <>
                <span className={styles.hintArrow} aria-hidden="true">
                  ▲
                </span>
                Tap to take a photo!
              </>
            )}
          </span>
        </div>
      )}

      {state.step === 'failed' && (
        <div className={styles.backdrop}>
          <div className={styles.card} role="alertdialog" aria-label="The photo didn't work">
            <p className={styles.note}>Oops! The photo didn't work.</p>
            <div className={styles.actions}>
              <button type="button" className={styles.main} onClick={() => void shoot()}>
                Try again
              </button>
              <button type="button" className={styles.other} onClick={onClose}>
                Back to my room
              </button>
            </div>
          </div>
        </div>
      )}

      {state.step === 'photo' && (
        <div className={styles.backdrop}>
          <div className={styles.card} role="dialog" aria-label="Your photo">
            <canvas ref={preview} className={styles.photo} role="img" aria-label={`Photo of ${caption}`} />
            <div className={styles.side}>
              <h2 className={styles.title}>Nice photo!</h2>
              <div className={styles.actions}>
                <button type="button" className={styles.main} onClick={() => void save()} disabled={state.saving}>
                  <SaveIcon />
                  Save photo
                </button>
                <button type="button" className={styles.other} onClick={onClose}>
                  <Icon name="arrowLeft" size={20} />
                  Back
                </button>
              </div>
              <p className={styles.note} role="status">
                {state.saved === 'downloaded' && 'Saved! Look in your Downloads folder.'}
                {state.saved === 'shared' && 'Done!'}
                {state.failed && "Oops! It didn't save. Try again."}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SaveIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
      <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
