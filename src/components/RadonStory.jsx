import { useEffect, useRef, useState } from 'react'
import { steps } from '../data.js'
import { createRadonScene } from '../lib/radonScene.js'

// "How it works" as one picture that changes while you scroll (idea from oryzo.ai): the four steps on one side,
// the radon house on the other. As the section moves up the screen the next step lights up and the house shows it:
// radon in the house, the detector placed, the detector going to the lab, the certificate.
// Choosing a step (click or keyboard) shows it too. No extra scroll length: it runs over the section's own height.
const SAY = [
  'ראדון עולה מהקרקע ומצטבר בבית.',
  'הטכנאי מציב גלאי על הרצפה.',
  'הגלאי חוזר למעבדה לניתוח.',
  'מקבלים תעודה רשמית עם התוצאה.',
]

export default function RadonStory() {
  const root = useRef(null), stage = useRef(null), scene = useRef(null)
  const [on, setOn] = useState(0)
  const [ok, setOk] = useState(true)
  const picked = useRef(0)

  useEffect(() => {
    let gone = false
    createRadonScene(stage.current, { stage: 0 }).then(s => { if (gone) s.dispose(); else { scene.current = s; s.setStage(on) } }).catch(() => setOk(false))
    return () => { gone = true; scene.current?.dispose(); scene.current = null }
  }, [])
  useEffect(() => { scene.current?.setStage(on) }, [on])

  useEffect(() => {
    let raf = 0
    const tick = () => {
      raf = 0
      if (Date.now() - picked.current < 1200) return // a click wins for a moment over the scroll position
      const r = root.current.getBoundingClientRect()
      // stage 0 when the section's top is at 85% of the screen, the last stage once its bottom is above the middle
      const p = (innerHeight * 0.85 - r.top) / Math.max(1, r.height + innerHeight * 0.35)
      setOn(Math.max(0, Math.min(steps.length - 1, Math.floor(p * steps.length))))
    }
    const ask = () => { if (!raf) raf = requestAnimationFrame(tick) }
    tick()
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask)
    return () => { removeEventListener('scroll', ask); removeEventListener('resize', ask); cancelAnimationFrame(raf) }
  }, [])

  const pick = i => { picked.current = Date.now(); setOn(i) }
  return (
    <div ref={root} className={`story${ok ? '' : ' story--flat'}`}>
      <ol className="stages story__steps">
        {steps.map((st, i) => (
          <li key={st.title} className={i === on ? 'is-on' : ''}>
            <h3><button type="button" className="story__pick" aria-pressed={i === on} onClick={() => pick(i)}>{st.title}</button></h3>
            <p>{st.text}{st.time ? `, ${st.time}` : ''}</p>
          </li>
        ))}
      </ol>
      {ok && (
        <div ref={stage} className="story__stage plate glass">
          <p className="story__say" aria-hidden="true"><span className="fig">{on + 1}/{steps.length}</span> {SAY[on]}</p>
        </div>
      )}
    </div>
  )
}
