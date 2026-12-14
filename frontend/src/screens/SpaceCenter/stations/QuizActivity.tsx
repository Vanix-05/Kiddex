import { useState } from 'react'
import { CheckCircle2, ArrowRight } from 'lucide-react'
import { CELESTIAL_ASSETS } from '../spaceAssets'
import type { SpaceQuizOption, SpaceQuizQuestion } from '../spaceData'
import type { GuideSay } from './StationShell'
import styles from './SpaceMuseum.module.css'

/**
 * Reusable elementary-friendly 3-option Knowledge Check quiz.
 * Never penalizes wrong answers: explains in friendly words, counts attempts for stats,
 * and allows immediate retries until answered correctly.
 */
export function QuizActivity({
  title,
  questions,
  onSay,
  onComplete,
}: {
  title: string
  questions: readonly SpaceQuizQuestion[]
  onSay: (say: GuideSay) => void
  onComplete: (stats: { correctAnswers: number; incorrectAttempts: number }) => void
}) {
  const [index, setIndex] = useState(0)
  const [wrongIds, setWrongIds] = useState<string[]>([])
  const [solved, setSolved] = useState(false)
  const [correctCount, setCorrectCount] = useState(0)
  const [incorrectCount, setIncorrectCount] = useState(0)

  const q = questions[index]

  const pickOption = (opt: SpaceQuizOption) => {
    if (solved) return
    if (opt.id === q.correctId) {
      setSolved(true)
      const nextCorrect = correctCount + 1
      setCorrectCount(nextCorrect)
      onSay({ text: q.correctExplanation, tone: 'right' })
      if (index + 1 === questions.length) {
        // Store final count in next step button so learner reads explanation cleanly
      }
    } else {
      // Tapping the same wrong answer again is not another try.
      if (wrongIds.includes(opt.id)) return
      setWrongIds((prev) => [...prev, opt.id])
      setIncorrectCount((c) => c + 1)
      onSay({ text: `Nice try! Hint from Kitty: ${q.wrongHint}`, tone: 'hint' })
    }
  }

  const goNext = () => {
    if (index + 1 < questions.length) {
      const nextQ = questions[index + 1]
      setIndex(index + 1)
      setWrongIds([])
      setSolved(false)
      onSay({ text: `Question ${index + 2} of ${questions.length}: ${nextQ.prompt}`, tone: 'info' })
    } else {
      onComplete({ correctAnswers: correctCount, incorrectAttempts: incorrectCount })
    }
  }

  return (
    <div className={styles.quizBox}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span className={styles.quizCount}>
          {title} · Question {index + 1} of {questions.length}
        </span>
        {q.celestialHint && (
          <img
            src={CELESTIAL_ASSETS[q.celestialHint]}
            alt=""
            style={{ width: 38, height: 38, objectFit: 'contain' }}
          />
        )}
      </div>

      <h3 className={styles.quizPrompt}>{q.prompt}</h3>

      <div className={styles.quizChoices}>
        {q.options.map((opt) => {
          const isCorrect = solved && opt.id === q.correctId
          const isWrong = wrongIds.includes(opt.id)
          return (
            <button
              key={opt.id}
              type="button"
              disabled={solved}
              onClick={() => pickOption(opt)}
              className={`${styles.choiceBtn} ${isCorrect ? styles.choiceCorrect : isWrong ? styles.choiceWrong : ''}`}
            >
              <span className={styles.choiceKey}>{opt.id}</span>
              <span>{opt.label}</span>
              {isCorrect && <CheckCircle2 size={20} color="#1f7a46" style={{ marginLeft: 'auto' }} aria-hidden="true" />}
            </button>
          )
        })}
      </div>

      {solved && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
          <button type="button" className={styles.primaryBtn} onClick={goNext} autoFocus>
            <span>{index + 1 < questions.length ? 'Next Question' : 'Complete Station'}</span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
