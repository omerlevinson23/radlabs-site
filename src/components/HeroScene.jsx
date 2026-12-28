import { useEffect, useRef, useState } from 'react'
import { contact } from '../data.js'
import { createRadonScene } from '../lib/radonScene.js'

// The hero's 3D moment: the radon house (src/lib/radonScene.js) with the detector on the floor.
// three.js loads on demand, so it never slows the first paint. Without WebGL only the permit badge shows.
export default function HeroScene() {
  const box = useRef(null)
  const [ok, setOk] = useState(true)
  useEffect(() => {
    let scene, gone = false
    createRadonScene(box.current, { stage: 1 }).then(s => { if (gone) s.dispose(); else scene = s }).catch(() => setOk(false))
    return () => { gone = true; scene?.dispose() }
  }, [])
  return (
    <div ref={box} className={`hero3d plate glass${ok ? '' : ' hero3d--flat'}`}>
      <p className="hero3d__caption">ראדון עולה מהקרקע ומצטבר בתוך הבית. גלאי על הרצפה מודד כמה.</p>
      <div className="hero3d__badge glass">
        <span className="cast__label">היתר מס׳</span>
        <span className="hero3d__fig fig">{contact.permit}</span>
        <span className="hero3d__unit">מהמשרד להגנת הסביבה</span>
      </div>
    </div>
  )
}
