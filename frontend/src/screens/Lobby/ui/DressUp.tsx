import { useState, type CSSProperties, type ReactNode } from 'react'
import { Companion } from '../../../companions/Companion'
import { KidRig } from '../../../companions/wardrobe/KidRig'
import { ClothThumb, EyeThumb, ExtraThumb, HairThumb } from '../../../companions/wardrobe/thumbs'
import { findExtra, type EyeStyle } from '../../../companions/wardrobe/items'
import { Icon } from '../../../components/Icon/Icon'
import { lookColors, lookYouExtras, sparkyFollows, type Look } from '../../../setup/customizeData'
import type { LobbyStudent } from '../useLobbyCast'
import { RoomIcon, type RoomIconName } from './roomIcons'
import { SAVED_LOOK_PRESETS, readSavedLooks, writeSavedLooks, writeSelectedLookSlot } from './savedLooks'
import { clothSlot, useDressUp, type DressUpItem, type DressUpTab } from './useDressUp'
import styles from './DressUp.module.css'

/**
 * My Room's Dress Up (see the approved mockups, mockups/my-room-dress-up/): the
 * kid big in front of a standing mirror with the buddy beside, and an open
 * locker on the right with tabs on its edge, the style tiles, the colors, and
 * Undo all + Save my look. The switch under the mirror (You / the buddy's
 * name) dresses the buddy instead: it moves to the front, with its Color and
 * Extras tabs. What it does lives in useDressUp.ts; this file and
 * DressUp.module.css are only how it looks.
 */

const TAB_LOOK: Record<DressUpTab, { label: string; icon: RoomIconName }> = {
  hair: { label: 'Hair', icon: 'hair' },
  top: { label: 'Top', icon: 'shirt' },
  bottom: { label: 'Bottom', icon: 'pants' },
  shoes: { label: 'Shoes', icon: 'sneaker' },
  eyes: { label: 'Eyes', icon: 'goggles' },
  extras: { label: 'Extras', icon: 'sparkle' },
  buddyColor: { label: 'Color', icon: 'palette' },
  buddyExtras: { label: 'Extras', icon: 'sparkle' },
  sparkyExtras: { label: 'Extras', icon: 'sparkle' },
}

/** The Extras tiles' pictures (None has a dashed circle). */
const EXTRA_ICONS: Record<string, RoomIconName> = {
  glasses: 'goggles',
  starClip: 'sparkle',
  flower: 'flower',
  cap: 'cap',
  sunglasses: 'shades',
  headphones: 'headphones',
  crown: 'crown',
  scarf: 'scarf',
  bow: 'bow',
  stethoscope: 'stethoscope',
}

export function DressUp({
  student,
  level,
  onSave,
  onBack,
  backLabel = 'Locker',
}: {
  student: LobbyStudent
  /** The Student's level (from their XP): what's unlocked. */
  level: number
  onSave: (look: Look) => void
  onBack: () => void
  /** The back button's label: where it goes ("Locker", or "Health Center" when opened from there). */
  backLabel?: string
}) {
  const avatar = student.avatar
  const d = useDressUp({ avatar, saved: student.look, level, badges: student.badges, owned: student.owned, onSave })
  const slot = clothSlot(d.tab)
  // Sparky (earned at the Space Center) gets his own side: Extras only (no tuned colors for him).
  const sparkyEarned = (student.badges ?? []).includes('space')
  // Beside the kid stands the one who follows them; dressing a buddy puts that buddy in front.
  const showSparky = d.side === 'sparky' || (d.side === 'you' && sparkyFollows(d.draft, student.badges))
  const [initialSavedLooks] = useState(() => readSavedLooks(student.look))
  const [savedLooks, setSavedLooks] = useState<(Look | null)[]>(initialSavedLooks.slots)
  const [selectedLookSlot, setSelectedLookSlot] = useState(initialSavedLooks.selected)
  const [showSavedLooks, setShowSavedLooks] = useState(false)
  const [savedLooksMessage, setSavedLooksMessage] = useState('')

  const saveToSlot = (index: number) => {
    const preset = SAVED_LOOK_PRESETS[index]
    const next = [...savedLooks]
    next[index] = d.draft
    if (writeSavedLooks(next, index)) {
      setSavedLooks(next)
      setSelectedLookSlot(index)
      setSavedLooksMessage(`Saved to ${preset.id} · ${preset.label}.`)
    } else {
      setSavedLooksMessage('This look could not be saved on this device.')
    }
  }

  const loadFromSlot = (index: number) => {
    const look = savedLooks[index]
    if (!look) return
    const preset = SAVED_LOOK_PRESETS[index]
    d.load(look)
    setSelectedLookSlot(index)
    writeSelectedLookSlot(index)
    setSavedLooksMessage(`${preset.id} · ${preset.label} loaded. Save my look to wear it.`)
  }

  const picture = (entry: DressUpItem): ReactNode => {
    const { item } = entry
    if (d.tab === 'hair') return <HairThumb className={styles.thumbHead} kid={avatar} id={item.id} hairColor={d.kid.hairColor} skin={d.kid.skin} />
    if (d.tab === 'eyes') return <EyeThumb className={styles.thumbEye} kid={avatar} style={item.id as EyeStyle} color={d.kid.eyeColor ?? ''} />
    if (d.tab === 'buddyColor')
      return (
        <span className={`${styles.thumbHead} ${styles.thumbBuddy}`}>
          <Companion id={student.buddy} still buddyColor={item.id} className={styles.thumbBuddyFigure} />
        </span>
      )
    if (slot) {
      const color = slot === 'top' ? d.kid.topColor : slot === 'bottom' ? d.kid.bottomColor : d.kid.shoesColor
      return <ClothThumb className={styles.thumb} slot={slot} id={item.id} color={color} />
    }
    // The kid's art extras (cap, sunglasses, Star Shop hats ...): a picture of the piece.
    if (d.side === 'you' && findExtra(item.id)) return <ExtraThumb className={styles.thumb} id={item.id} />
    const icon = EXTRA_ICONS[item.id]
    return icon ? <RoomIcon name={icon} size={44} /> : <span className={styles.noneDot} />
  }

  const cols = d.colors.length > 7 ? Math.ceil(d.colors.length / 2) : d.colors.length

  return (
    <div className={styles.dressUp} role="region" aria-label="Dress Up">
      <div className={styles.veil} aria-hidden="true" />

      <button type="button" className={styles.back} onClick={onBack}>
        <Icon name="arrowLeft" size={18} />
        <span>{backLabel}</span>
      </button>

      <div className={styles.stageSide}>
        <div className={styles.mirror} aria-hidden="true" />
        {/* The one being dressed stands in front and hops on each pick. Dressing the buddy hides the kid. */}
        {d.side === 'you' && (
          <div key={`kid-${d.picks}`} className={styles.kidWrap} data-hop={d.picks > 0 || undefined}>
            <KidRig
              kid={avatar}
              look={d.kid}
              className={styles.kid}
              extras={lookYouExtras(d.draft)}
              // Always calm: the happy face shuts the eyes, which hides the eye style and color being picked.
              emotion="calm"
              fallback={<Companion id={avatar} className={styles.kid} colors={lookColors(d.draft)} extras={lookYouExtras(d.draft)} />}
            />
          </div>
        )}
        <div
          key={`buddy-${d.side}-${d.side !== 'you' ? d.picks : 0}`}
          className={d.side !== 'you' ? styles.buddyFront : styles.buddyWrap}
          data-hop={(d.side !== 'you' && d.picks > 0) || undefined}
        >
          {showSparky ? (
            <Companion id="sparky" className={styles.buddy} extras={d.sparkyExtras} emotion="happy" />
          ) : (
            <Companion id={student.buddy} className={styles.buddy} buddyColor={d.buddyColor} extras={d.buddyExtras} emotion="happy" />
          )}
        </div>
        <div className={styles.rug} aria-hidden="true" />
        <div className={styles.sideSwitch} role="group" aria-label="Who to dress up">
          <button
            type="button"
            aria-pressed={d.side === 'you'}
            onClick={() => {
              d.setSide('you')
              setShowSavedLooks(false)
            }}
          >
            You
          </button>
          <button
            type="button"
            aria-pressed={d.side === 'buddy'}
            onClick={() => {
              d.setSide('buddy')
              setShowSavedLooks(false)
            }}
          >
            {student.buddyName}
          </button>
          {sparkyEarned && (
            <button
              type="button"
              aria-pressed={d.side === 'sparky'}
              onClick={() => {
                d.setSide('sparky')
                setShowSavedLooks(false)
              }}
            >
              Sparky
            </button>
          )}
        </div>
      </div>

      <section className={styles.locker}>
        <nav className={styles.tabs} aria-label="What to change">
          {d.tabs.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={!showSavedLooks && t === d.tab}
              className={styles.tab}
              onClick={() => {
                d.setTab(t)
                setShowSavedLooks(false)
              }}
            >
              <RoomIcon name={TAB_LOOK[t].icon} size={26} />
              <span>{TAB_LOOK[t].label}</span>
            </button>
          ))}
        </nav>

        <div className={styles.inside}>
          <header className={styles.head}>
            <RoomIcon name="hanger" size={26} />
            <h2>Dress Up</h2>
            <button
              type="button"
              className={styles.savedLooksToggle}
              aria-expanded={showSavedLooks}
              onClick={() => setShowSavedLooks((shown) => !shown)}
            >
              Saved Looks
            </button>
            {d.justSaved ? (
              <span className={`${styles.lockNote} ${styles.savedNote}`} role="status">
                <Icon name="check" size={16} />
                Saved! Looking great.
              </span>
            ) : d.lockedTap ? (
              <span className={styles.lockNote} role="status">
                <RoomIcon name="lock" size={16} />
                {d.lockedTap.badge
                  ? 'Earn it at the Health Center!'
                  : d.lockedTap.stars
                    ? `Buy it in the Star Shop for ${d.lockedTap.stars} stars!`
                    : `${d.lockedTap.label} unlocks at Lv ${d.lockedTap.level}. Keep playing!`}
              </span>
            ) : (
              <span className={styles.headTab}>{TAB_LOOK[d.tab].label}</span>
            )}
          </header>

          {showSavedLooks ? (
            <div className={styles.savedLooksPanel}>
              <p className={styles.savedLooksHint}>Save your outfit to a numbered preset or load a saved look.</p>
              <div className={styles.savedLooksGrid}>
                {SAVED_LOOK_PRESETS.map((preset, index) => {
                  const look = savedLooks[index]
                  return (
                    <div key={preset.id} className={styles.savedLookSlot} data-selected={selectedLookSlot === index}>
                      <span className={styles.savedLookName}>
                        <RoomIcon name={preset.icon} size={16} />
                        <span>
                          {preset.id} · {preset.label}
                        </span>
                      </span>
                      <button type="button" className={styles.savedLookLoad} onClick={() => loadFromSlot(index)} disabled={!look}>
                        {look ? 'Load' : 'Empty'}
                      </button>
                      <button type="button" className={styles.savedLookSave} onClick={() => saveToSlot(index)}>
                        Save here
                      </button>
                    </div>
                  )
                })}
              </div>
              <p className={styles.savedLooksMessage} role="status">{savedLooksMessage}</p>
            </div>
          ) : (
          <div className={styles.scroll}>
            <ul className={styles.tiles}>
              {d.styles.map((entry) => (
                <li key={entry.item.id}>
                  <button
                    type="button"
                    className={entry.locked ? `${styles.tile} ${styles.tileLocked}` : entry.picked ? `${styles.tile} ${styles.tileOn}` : styles.tile}
                    aria-pressed={entry.picked}
                    aria-label={
                      entry.locked
                        ? entry.item.badge
                          ? `${entry.item.label}, finish the Health Center to get it`
                          : entry.item.stars
                            ? `${entry.item.label}, ${entry.item.stars} stars in the Star Shop`
                            : `${entry.item.label}, unlocks at level ${entry.item.level}`
                        : entry.item.label
                    }
                    onClick={() => d.pickStyle(entry)}
                  >
                    <span className={entry.locked ? `${styles.tilePic} ${styles.tilePicLocked}` : styles.tilePic}>{picture(entry)}</span>
                    <span className={styles.tileLabel}>{entry.item.label}</span>
                    {entry.locked && (
                      <span className={styles.lockBadge}>
                        <RoomIcon name="lock" size={16} />
                        {entry.item.badge ? 'Earn' : entry.item.stars ? `★ ${entry.item.stars}` : `Lv ${entry.item.level}`}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>

            {d.colors.length > 0 && (
              <div className={styles.colors}>
                <p className={styles.colorsTitle}>Color</p>
                <ul className={styles.swatches} style={{ '--cols': cols } as CSSProperties}>
                  {d.colors.map((entry, i) => (
                    <li key={entry.item.id}>
                      <button
                        type="button"
                        className={entry.picked ? `${styles.dot} ${styles.dotOn}` : styles.dot}
                        style={{ background: entry.item.swatch }}
                        aria-pressed={entry.picked}
                        aria-label={entry.item.label || `Color ${i + 1}`}
                        onClick={() => d.pickColor(entry)}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          )}

          <footer className={styles.foot}>
            <button type="button" className={styles.undo} onClick={d.undo} disabled={!d.changed}>
              <Icon name="arrowLeft" size={16} />
              <span>Undo all</span>
            </button>
            <button
              type="button"
              className={styles.save}
              onClick={d.save}
              disabled={!d.changed}
              data-ready={d.changed || undefined}
              data-saved={(!d.changed && d.justSaved) || undefined}
            >
              {!d.changed && d.justSaved ? <Icon name="check" size={20} /> : <RoomIcon name="sparkle" size={20} />}
              <span>{!d.changed && d.justSaved ? 'Saved!' : 'Save my look'}</span>
            </button>
          </footer>
        </div>
      </section>
    </div>
  )
}
