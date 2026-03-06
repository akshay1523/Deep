import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'

function App() {
  const FOCUS_SECONDS = 25 * 60
  const BREAK_SECONDS = 5 * 60
  const STORAGE_KEY = 'deep.sessionLog.v1'

  const [mode, setMode] = useState('focus') // 'focus' | 'break'
  const [task, setTask] = useState('')
  const [isRunning, setIsRunning] = useState(false)
  const [remainingSeconds, setRemainingSeconds] = useState(FOCUS_SECONDS)
  const [sessionLog, setSessionLog] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  })

  const audioCtxRef = useRef(null)
  const completedGuardRef = useRef(false)

  const totalSeconds = mode === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS

  const timeText = useMemo(() => {
    const mm = String(Math.floor(remainingSeconds / 60)).padStart(2, '0')
    const ss = String(remainingSeconds % 60).padStart(2, '0')
    return `${mm}:${ss}`
  }, [remainingSeconds])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionLog))
    } catch {
      // ignore storage failures
    }
  }, [sessionLog])

  useEffect(() => {
    if (!isRunning) return
    if (remainingSeconds <= 0) return

    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1))
    }, 1000)

    return () => window.clearInterval(id)
  }, [isRunning, remainingSeconds])

  const ensureAudioContext = async () => {
    if (audioCtxRef.current) {
      if (audioCtxRef.current.state === 'suspended') {
        try {
          await audioCtxRef.current.resume()
        } catch {
          // ignore
        }
      }
      return audioCtxRef.current
    }

    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return null

    const ctx = new Ctx()
    audioCtxRef.current = ctx
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume()
      } catch {
        // ignore
      }
    }
    return ctx
  }

  const playSoftBeep = async () => {
    const ctx = await ensureAudioContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(660, now)

    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(0.12, now + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(now)
    osc.stop(now + 0.3)
  }

  useEffect(() => {
    if (!isRunning) return
    if (remainingSeconds !== 0) return
    if (completedGuardRef.current) return

    completedGuardRef.current = true
    setIsRunning(false)
    playSoftBeep()

    const label = task.trim() ? task.trim() : 'Untitled'
    const endedAt = new Date().toISOString()

    setSessionLog((prev) => {
      const next = [
        {
          id: `${endedAt}-${Math.random().toString(16).slice(2)}`,
          task: label,
          endedAt,
          mode,
          seconds: totalSeconds,
        },
        ...prev,
      ]
      return next.slice(0, 200)
    })
  }, [isRunning, remainingSeconds, mode, task, totalSeconds])

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setIsRunning(false)
    completedGuardRef.current = false
    setRemainingSeconds(nextMode === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS)
  }

  const onStart = async () => {
    completedGuardRef.current = false
    await ensureAudioContext()
    setIsRunning(true)
  }

  const onPause = () => {
    setIsRunning(false)
  }

  const onReset = () => {
    setIsRunning(false)
    completedGuardRef.current = false
    setRemainingSeconds(totalSeconds)
  }

  const styles = {
    outer: {
      minHeight: '100vh',
      background: '#0f0f0f',
      color: '#eaeaea',
      fontFamily: '"DM Sans", system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif',
      display: 'flex',
      justifyContent: 'center',
      paddingTop: 64,
      paddingLeft: 16,
      paddingRight: 16,
      boxSizing: 'border-box',
    },
    inner: {
      width: '100%',
      maxWidth: 480,
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
    },
    headerRow: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
    },
    titleRow: {
      display: 'flex',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: 12,
    },
    title: {
      fontSize: 18,
      fontWeight: 700,
      letterSpacing: 0.2,
    },
    modeButtonsRow: {
      display: 'flex',
      gap: 8,
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    smallModeBtn: (active) => ({
      padding: '8px 12px',
      borderRadius: 999,
      border: `1px solid ${active ? '#ffffff' : '#222'}`,
      background: active ? '#ffffff' : '#1a1a1a',
      color: active ? '#000000' : '#ffffff',
      fontSize: 12,
      fontWeight: 700,
      cursor: 'pointer',
      userSelect: 'none',
    }),
    input: {
      width: '100%',
      padding: '14px 14px',
      borderRadius: 10,
      border: '1px solid #222',
      background: '#1a1a1a',
      color: '#ffffff',
      outline: 'none',
      fontSize: 14,
      boxSizing: 'border-box',
    },
    card: {
      border: '1px solid #222',
      background: '#111',
      borderRadius: 16,
      padding: 18,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 14,
    },
    timer: {
      fontSize: 80,
      fontWeight: 700,
      lineHeight: 1,
      letterSpacing: -1,
      fontVariantNumeric: 'tabular-nums',
      marginTop: 6,
    },
    progressWrap: {
      width: '100%',
      height: 8,
      borderRadius: 999,
      background: '#1a1a1a',
      border: '1px solid #222',
      overflow: 'hidden',
    },
    progressFill: (pct) => ({
      height: '100%',
      width: `${pct}%`,
      background: '#ffffff',
      opacity: 0.9,
      transition: 'width 250ms linear',
    }),
    actionsRow: {
      display: 'flex',
      gap: 10,
      marginTop: 6,
      width: '100%',
      justifyContent: 'center',
      flexWrap: 'wrap',
    },
    btn: (variant) => {
      const base = {
        padding: '12px 18px',
        borderRadius: 999,
        fontSize: 14,
        fontWeight: 800,
        cursor: 'pointer',
        userSelect: 'none',
        minWidth: 110,
        border: '1px solid transparent',
      }
      if (variant === 'start') {
        return { ...base, background: '#ffffff', color: '#000000' }
      }
      return { ...base, background: '#1a1a1a', color: '#ffffff', border: '1px solid #222' }
    },
    logSection: {
      marginTop: 6,
      border: '1px solid #222',
      background: '#111',
      borderRadius: 16,
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
    },
    logHeader: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    logTitle: {
      fontSize: 14,
      fontWeight: 800,
      letterSpacing: 0.2,
    },
    logHint: {
      fontSize: 12,
      color: '#a8a8a8',
    },
    logItem: {
      border: '1px solid #222',
      background: '#0f0f0f',
      borderRadius: 12,
      padding: '12px 12px',
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
    },
    logTask: {
      fontSize: 14,
      fontWeight: 700,
      color: '#ffffff',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
    logTime: {
      fontSize: 12,
      color: '#a8a8a8',
    },
    emptyLog: {
      padding: '12px 12px',
      borderRadius: 12,
      border: '1px dashed #222',
      color: '#a8a8a8',
      fontSize: 13,
    },
  }

  const progressPct = Math.min(100, Math.max(0, ((totalSeconds - remainingSeconds) / totalSeconds) * 100))

  return (
    <div style={styles.outer}>
      <div style={styles.inner}>
        <div style={styles.headerRow}>
          <div style={styles.titleRow}>
            <div style={styles.title}>Deep</div>
            <div style={styles.modeButtonsRow}>
              <button
                type="button"
                onClick={() => switchMode('focus')}
                style={styles.smallModeBtn(mode === 'focus')}
              >
                Focus (25 mins)
              </button>
              <button
                type="button"
                onClick={() => switchMode('break')}
                style={styles.smallModeBtn(mode === 'break')}
              >
                Break (5 mins)
              </button>
            </div>
          </div>

          <input
            value={task}
            onChange={(e) => setTask(e.target.value)}
            placeholder="what are you working on?"
            style={styles.input}
            aria-label="What are you working on?"
          />
        </div>

        <div style={styles.card}>
          <div style={styles.timer}>{timeText}</div>

          <div style={styles.progressWrap} aria-hidden="true">
            <div style={styles.progressFill(progressPct)} />
          </div>

          <div style={styles.actionsRow}>
            <button type="button" onClick={onStart} style={styles.btn('start')} disabled={isRunning}>
              Start
            </button>
            <button type="button" onClick={onPause} style={styles.btn('dark')} disabled={!isRunning}>
              Pause
            </button>
            <button type="button" onClick={onReset} style={styles.btn('dark')}>
              Reset
            </button>
          </div>
        </div>

        <div style={styles.logSection}>
          <div style={styles.logHeader}>
            <div style={styles.logTitle}>Session log</div>
            <div style={styles.logHint}>Completed sessions</div>
          </div>

          {sessionLog.length === 0 ? (
            <div style={styles.emptyLog}>No sessions yet. Finish a focus or break to see it logged here.</div>
          ) : (
            <AnimatePresence initial={false}>
              {sessionLog.map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  style={styles.logItem}
                >
                  <div style={styles.logTask}>{item.task}</div>
                  <div style={styles.logTime}>{new Date(item.endedAt).toLocaleString()}</div>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>
      </div>
    </div>
  )
}

export default App
