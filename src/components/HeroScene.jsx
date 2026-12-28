import { useEffect, useRef, useState } from 'react'
import { contact } from '../data.js'

// The hero's 3D moment (three.js, loaded on demand so it never slows the first paint):
// a house standing on layers of soil. Radon rises out of the ground as small particles; outside the house it thins
// into the air, inside it builds up near the floor and warms in colour, around a detector on the floor.
// That is the whole story of the test in one picture. The permit badge sits on top as plain HTML.
// No WebGL, or reduced motion: a still frame (or just the badge), nothing moves.
const N = 900

export default function HeroScene() {
  const box = useRef(null)
  const [ok, setOk] = useState(true)

  useEffect(() => {
    const el = box.current
    let stop = () => {}, cancelled = false
    import('../lib/three-parts.js').then(T => {
      if (cancelled || !el) return
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches
      let renderer
      try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }) } catch { setOk(false); return }
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75))
      renderer.domElement.setAttribute('aria-hidden', 'true')
      el.prepend(renderer.domElement)

      const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#888'
      const col = n => new T.Color(css(n))
      const scene = new T.Scene()
      const camera = new T.PerspectiveCamera(32, 1, 0.1, 100)
      const rig = new T.Group(); scene.add(rig)

      // soil: three layers, darker with depth
      const soilMats = []
      ;[['--color-tint-3', 0.0, 0.26], ['--color-tint-3', -0.36, 0.5], ['--color-ink', -0.72, 0.16]].forEach(([c, y, a], i) => {
        const m = new T.MeshBasicMaterial({ color: col(c), transparent: true, opacity: a, depthWrite: false })
        soilMats.push([m, c])
        const g = new T.Mesh(new T.BoxGeometry(6.2, 0.34, 3.6), m); g.position.y = y - 0.17; rig.add(g)
        if (i === 0) { const e = new T.LineSegments(new T.EdgesGeometry(g.geometry), new T.LineBasicMaterial({ color: col('--color-ink'), transparent: true, opacity: 0.18 })); e.position.copy(g.position); rig.add(e) }
      })

      // house: glass walls, a roof, a floor slab, all outlined
      const W = 2.2, D = 1.7, H = 1.25
      const ink = new T.LineBasicMaterial({ color: col('--color-ink'), transparent: true, opacity: 0.75 })
      const glass = new T.MeshBasicMaterial({ color: col('--color-tint-2'), transparent: true, opacity: 0.08, side: T.DoubleSide, depthWrite: false })
      const walls = new T.BoxGeometry(W, H, D); const house = new T.Group(); rig.add(house)
      const wm = new T.Mesh(walls, glass); wm.position.y = H / 2; house.add(wm)
      const we = new T.LineSegments(new T.EdgesGeometry(walls), ink); we.position.y = H / 2; house.add(we)
      const roofShape = new T.Shape(); roofShape.moveTo(-W / 2 - 0.12, 0); roofShape.lineTo(0, 0.75); roofShape.lineTo(W / 2 + 0.12, 0); roofShape.lineTo(-W / 2 - 0.12, 0)
      const roofG = new T.ExtrudeGeometry(roofShape, { depth: D + 0.2, bevelEnabled: false }); roofG.translate(0, H, -D / 2 - 0.1)
      house.add(new T.Mesh(roofG, glass)); house.add(new T.LineSegments(new T.EdgesGeometry(roofG), ink))
      const slab = new T.Mesh(new T.BoxGeometry(W, 0.05, D), new T.MeshBasicMaterial({ color: col('--color-ink'), transparent: true, opacity: 0.22 })); slab.position.y = 0.025; house.add(slab)
      // door and window outlines on the front wall
      const rect = (w, h, x, y) => { const g = new T.EdgesGeometry(new T.PlaneGeometry(w, h)); const l = new T.LineSegments(g, ink); l.position.set(x, y, D / 2 + 0.001); house.add(l) }
      rect(0.34, 0.62, -0.5, 0.31); rect(0.46, 0.34, 0.45, 0.72)

      // detector on the floor, with a slow ring
      const detMat = new T.MeshBasicMaterial({ color: col('--color-accent') })
      const det = new T.Mesh(new T.CylinderGeometry(0.11, 0.13, 0.08, 24), detMat); det.position.set(0.25, 0.09, 0.1); house.add(det)
      const ringMat = new T.MeshBasicMaterial({ color: col('--color-accent'), transparent: true, opacity: 0.5, side: T.DoubleSide, depthWrite: false })
      const ring = new T.Mesh(new T.RingGeometry(0.16, 0.18, 40), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.set(0.25, 0.06, 0.1); house.add(ring)

      // radon particles
      const pos = new Float32Array(N * 3), seed = new Float32Array(N * 4), heat = new Float32Array(N), alpha = new Float32Array(N)
      const inside = (x, z) => Math.abs(x) < W / 2 - 0.04 && Math.abs(z) < D / 2 - 0.04
      const spawn = (i, fresh) => {
        // most rise under the house (where the cracks are), the rest anywhere in the soil
        const under = Math.random() < 0.55
        const x = under ? (Math.random() - 0.5) * (W - 0.2) : (Math.random() - 0.5) * 6
        const z = under ? (Math.random() - 0.5) * (D - 0.2) : (Math.random() - 0.5) * 3.4
        pos[i * 3] = x; pos[i * 3 + 1] = fresh ? -0.9 + Math.random() * 2.6 : -0.9 - Math.random() * 0.3; pos[i * 3 + 2] = z
        seed[i * 4] = 0.12 + Math.random() * 0.22   // rise speed
        seed[i * 4 + 1] = Math.random() * 6.28       // wobble phase
        seed[i * 4 + 2] = 3 + Math.random() * 6      // life inside the house, seconds
        seed[i * 4 + 3] = 0
        heat[i] = 0
      }
      for (let i = 0; i < N; i++) spawn(i, true)
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.BufferAttribute(pos, 3))
      geo.setAttribute('heat', new T.BufferAttribute(heat, 1))
      geo.setAttribute('alpha', new T.BufferAttribute(alpha, 1))
      const pMat = new T.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { cool: { value: col('--color-tint-2') }, warm: { value: col('--rx-danger') }, size: { value: 70 } },
        vertexShader: `attribute float heat; attribute float alpha; varying float vH; varying float vA; uniform float size;
          void main() { vH = heat; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * (0.55 + heat * 0.5) / -mv.z; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying float vH; varying float vA; uniform vec3 cool; uniform vec3 warm;
          void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; float a = smoothstep(0.5, 0.1, d) * vA; gl_FragColor = vec4(mix(cool, warm, vH), a); }`,
      })
      const points = new T.Points(geo, pMat); rig.add(points)

      const step = (dt, t) => {
        for (let i = 0; i < N; i++) {
          const k = i * 3, s = i * 4
          let x = pos[k], y = pos[k + 1], z = pos[k + 2]
          const inH = inside(x, z) && y > 0.05 && y < H
          const sp = seed[s], ph = seed[s + 1]
          if (inH) {
            // trapped: drift slowly, stay low, warm up
            seed[s + 3] += dt
            y += (Math.sin(t * 0.7 + ph) * 0.04 + (0.35 - y) * 0.15) * dt
            x += Math.sin(t * 0.5 + ph * 2) * 0.05 * dt; z += Math.cos(t * 0.4 + ph) * 0.05 * dt
            x = Math.max(-W / 2 + 0.06, Math.min(W / 2 - 0.06, x)); z = Math.max(-D / 2 + 0.06, Math.min(D / 2 - 0.06, z))
            heat[i] = Math.min(1, heat[i] + dt * 0.35)
            const life = seed[s + 2], age = seed[s + 3]
            alpha[i] = Math.min(1, age * 2) * (age > life - 1 ? Math.max(0, life - age) : 1) * 0.9
            if (age > life) spawn(i, false)
          } else {
            y += sp * dt; x += Math.sin(t + ph) * 0.03 * dt; z += Math.cos(t * 0.8 + ph) * 0.03 * dt
            heat[i] = Math.max(0, heat[i] - dt * 0.5)
            // fade in as it leaves the soil, fade out high in the air
            alpha[i] = y < 0 ? 0.3 + (y + 0.9) * 0.45 : Math.max(0, 0.85 - y * 0.34)
            if (y > 2.4) spawn(i, false)
          }
          pos[k] = x; pos[k + 1] = y; pos[k + 2] = z
        }
        geo.attributes.position.needsUpdate = true; geo.attributes.heat.needsUpdate = true; geo.attributes.alpha.needsUpdate = true
        ring.scale.setScalar(1 + (t * 0.6 % 1) * 1.8); ringMat.opacity = 0.5 * (1 - (t * 0.6 % 1))
      }

      const size = () => {
        const w = el.clientWidth, h = el.clientHeight
        renderer.setSize(w, h, false); camera.aspect = w / h
        const far = w / h < 1 ? 12.5 : 10.5
        camera.position.set(far * 0.55, far * 0.42, far * 0.72); camera.lookAt(0, 0.55, 0); camera.updateProjectionMatrix()
      }
      size()
      const ro = new ResizeObserver(() => { size(); if (still || !running) renderer.render(scene, camera) }); ro.observe(el)

      // colours follow the light/dark theme
      const mq = matchMedia('(prefers-color-scheme: dark)')
      const recolor = () => {
        soilMats.forEach(([m, c]) => m.color.set(css(c))); ink.color.set(css('--color-ink')); glass.color.set(css('--color-tint-2'))
        detMat.color.set(css('--color-accent')); ringMat.color.set(css('--color-accent'))
        pMat.uniforms.cool.value.set(css('--color-tint-2')); pMat.uniforms.warm.value.set(css('--rx-danger'))
        renderer.render(scene, camera)
      }
      mq.addEventListener('change', recolor)

      // pointer turns the scene a little; otherwise it sways on its own
      let px = 0, py = 0
      const onMove = e => { const r = el.getBoundingClientRect(); px = ((e.clientX - r.left) / r.width - 0.5) * 2; py = ((e.clientY - r.top) / r.height - 0.5) * 2 }
      const onLeave = () => { px = 0; py = 0 }
      el.addEventListener('pointermove', onMove); el.addEventListener('pointerleave', onLeave)

      let raf = 0, last = performance.now(), t = 0, running = false
      const loop = now => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt
        step(dt, t)
        rig.rotation.y += ((Math.sin(t * 0.15) * 0.22 + px * 0.3) - rig.rotation.y) * 0.04
        rig.rotation.x += ((py * 0.06) - rig.rotation.x) * 0.04
        renderer.render(scene, camera)
        raf = requestAnimationFrame(loop)
      }
      const start = () => { if (running || still) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop) }
      const pause = () => { running = false; cancelAnimationFrame(raf) }

      if (still) { for (let i = 0; i < 400; i++) step(0.05, i * 0.05); renderer.render(scene, camera) }
      // run only while the hero is on screen and the tab is visible
      let seen = true
      const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen && !document.hidden ? start() : pause() }); io.observe(el)
      const onVis = () => (seen && !document.hidden ? start() : pause())
      document.addEventListener('visibilitychange', onVis)

      stop = () => {
        pause(); io.disconnect(); ro.disconnect(); mq.removeEventListener('change', recolor); document.removeEventListener('visibilitychange', onVis)
        el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave)
        scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.() }); renderer.dispose(); renderer.domElement.remove()
      }
    }).catch(() => setOk(false))
    return () => { cancelled = true; stop() }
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
