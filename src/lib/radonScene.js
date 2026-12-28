// The 3D radon house (three.js), shared by the hero and the "how it works" story.
// A house stands on layers of soil. Radon rises out of the ground as particles: outside the house they thin into
// the air, inside they build up near the floor and warm in colour. A detector sits on the floor; in the story it
// is placed, goes to the lab, and a certificate comes back.
// createRadonScene(el, { stage }) returns { setStage(n), dispose() }. Stages:
//   0 the house, a little radon   1 the detector is placed   2 it goes to the lab   3 the certificate
// Everything moves toward the stage's targets smoothly. Reduced motion: still frames, jumps between stages.
const N = 900
const STAGES = [
  { emit: 0.45, det: 0, lift: 0, cert: 0, zoom: 0 },
  { emit: 1, det: 1, lift: 0, cert: 0, zoom: 0.35 },
  { emit: 1, det: 1, lift: 1, cert: 0, zoom: 0.1 },
  { emit: 0.55, det: 0, lift: 1, cert: 1, zoom: 0 },
]

// the certificate: a white sheet with a header bar, text lines and a seal with a tick (no words, so no font issues)
function certCanvas(accent, warm) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 340
  const g = c.getContext('2d')
  g.fillStyle = '#fbfaf8'; g.beginPath(); g.roundRect(4, 4, 248, 332, 14); g.fill()
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; g.stroke()
  g.fillStyle = accent; g.beginPath(); g.roundRect(4, 4, 248, 54, [14, 14, 0, 0]); g.fill()
  g.fillStyle = 'rgba(0,0,0,.14)'
  ;[90, 118, 146, 174, 202].forEach((y, i) => { g.beginPath(); g.roundRect(28, y, i % 2 ? 150 : 200, 10, 5); g.fill() })
  g.fillStyle = warm; g.beginPath(); g.roundRect(28, 232, 90, 26, 6); g.fill()
  g.strokeStyle = accent; g.lineWidth = 6; g.beginPath(); g.arc(190, 278, 32, 0, Math.PI * 2); g.stroke()
  g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(175, 279); g.lineTo(186, 291); g.lineTo(206, 266); g.stroke()
  return c
}

export async function createRadonScene(el, { stage = 1 } = {}) {
  const T = await import('./three-parts.js')
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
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
  const rect = (w, h, x, y) => { const l = new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(w, h)), ink); l.position.set(x, y, D / 2 + 0.001); house.add(l) }
  rect(0.34, 0.62, -0.5, 0.31); rect(0.46, 0.34, 0.45, 0.72)

  // detector, with a slow ring
  const detMat = new T.MeshBasicMaterial({ color: col('--color-accent'), transparent: true })
  const det = new T.Mesh(new T.CylinderGeometry(0.17, 0.2, 0.13, 28), detMat); house.add(det)
  const ringMat = new T.MeshBasicMaterial({ color: col('--color-accent'), transparent: true, opacity: 0.7, side: T.DoubleSide, depthWrite: false })
  const ring = new T.Mesh(new T.RingGeometry(0.24, 0.27, 48), ringMat); ring.rotation.x = -Math.PI / 2; house.add(ring)
  const DET = [0.25, 0.115, 0.1]

  // certificate, floating beside the house
  const certTex = new T.CanvasTexture(certCanvas(css('--color-accent'), css('--rx-danger'))); certTex.colorSpace = T.SRGBColorSpace
  const certMat = new T.MeshBasicMaterial({ map: certTex, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false })
  const cert = new T.Mesh(new T.PlaneGeometry(0.95, 1.26), certMat); cert.position.set(1.95, 1.35, 0.6); rig.add(cert)

  // radon particles
  const pos = new Float32Array(N * 3), seed = new Float32Array(N * 4), heat = new Float32Array(N), alpha = new Float32Array(N)
  const inside = (x, z) => Math.abs(x) < W / 2 - 0.04 && Math.abs(z) < D / 2 - 0.04
  const spawn = (i, fresh) => {
    const under = Math.random() < 0.55 // most rise under the house, where the cracks are
    const x = under ? (Math.random() - 0.5) * (W - 0.2) : (Math.random() - 0.5) * 6
    const z = under ? (Math.random() - 0.5) * (D - 0.2) : (Math.random() - 0.5) * 3.4
    pos[i * 3] = x; pos[i * 3 + 1] = fresh ? -0.9 + Math.random() * 2.6 : -0.9 - Math.random() * 0.3; pos[i * 3 + 2] = z
    seed[i * 4] = 0.12 + Math.random() * 0.22; seed[i * 4 + 1] = Math.random() * 6.28; seed[i * 4 + 2] = 3 + Math.random() * 6; seed[i * 4 + 3] = 0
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
  rig.add(new T.Points(geo, pMat))

  const now = { ...STAGES[stage] }
  let goal = STAGES[stage]
  const ease = (dt, k) => 1 - Math.exp(-dt * k)

  const step = (dt, t) => {
    for (const k in goal) now[k] += (goal[k] - now[k]) * (still ? 1 : ease(dt, 2.2))
    const active = Math.round(now.emit * N)
    for (let i = 0; i < N; i++) {
      const k = i * 3, s = i * 4
      let x = pos[k], y = pos[k + 1], z = pos[k + 2]
      const inH = inside(x, z) && y > 0.05 && y < H
      const sp = seed[s], ph = seed[s + 1]
      if (inH) { // trapped: drift slowly, stay low, warm up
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
        alpha[i] = y < 0 ? 0.3 + (y + 0.9) * 0.45 : Math.max(0, 0.85 - y * 0.34)
        if (y > 2.4) spawn(i, false)
      }
      if (i >= active) alpha[i] = 0
      pos[k] = x; pos[k + 1] = y; pos[k + 2] = z
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.heat.needsUpdate = true; geo.attributes.alpha.needsUpdate = true
    // detector: appears on the floor, then rises out through the roof to the lab
    const lift = now.lift * now.lift
    det.position.set(DET[0], DET[1] + lift * 2.1, DET[2]); det.scale.setScalar(Math.max(0.001, now.det))
    detMat.opacity = Math.min(1, now.det) * (1 - Math.max(0, lift - 0.85) / 0.15)
    ring.position.set(DET[0], 0.06 + lift * 2.1, DET[2])
    const pulse = t * 0.6 % 1
    ring.scale.setScalar(1 + pulse * 1.8); ringMat.opacity = 0.7 * (1 - pulse) * now.det * (1 - lift)
    // certificate: rises into place and turns to face the viewer
    certMat.opacity = now.cert; cert.position.y = 1.0 + now.cert * 0.4; cert.rotation.y = 0.9 - now.cert * 0.35 + Math.sin(t * 0.8) * 0.04
    cert.visible = now.cert > 0.01
  }

  let aspect = 1
  const place = () => {
    const far = (aspect < 1 ? 12.5 : 10.5) * (1 - now.zoom * 0.3)
    camera.position.set(far * 0.55, far * 0.42, far * 0.72); camera.lookAt(0.2, 0.6 - now.zoom * 0.2, 0); camera.updateProjectionMatrix()
  }
  const size = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); camera.aspect = aspect = w / Math.max(1, h); place() }
  size()
  const draw = () => { place(); renderer.render(scene, camera) }

  const mq = matchMedia('(prefers-color-scheme: dark)')
  const recolor = () => {
    soilMats.forEach(([m, c]) => m.color.set(css(c))); ink.color.set(css('--color-ink')); glass.color.set(css('--color-tint-2'))
    detMat.color.set(css('--color-accent')); ringMat.color.set(css('--color-accent'))
    pMat.uniforms.cool.value.set(css('--color-tint-2')); pMat.uniforms.warm.value.set(css('--rx-danger'))
    draw()
  }
  mq.addEventListener('change', recolor)

  let px = 0, py = 0
  const onMove = e => { const r = el.getBoundingClientRect(); px = ((e.clientX - r.left) / r.width - 0.5) * 2; py = ((e.clientY - r.top) / r.height - 0.5) * 2 }
  const onLeave = () => { px = 0; py = 0 }
  el.addEventListener('pointermove', onMove); el.addEventListener('pointerleave', onLeave)

  let raf = 0, last = performance.now(), t = 0, running = false
  const loop = ms => {
    const dt = Math.min(0.05, (ms - last) / 1000); last = ms; t += dt
    step(dt, t)
    rig.rotation.y += ((Math.sin(t * 0.15) * 0.22 + px * 0.3) - rig.rotation.y) * 0.04
    rig.rotation.x += ((py * 0.06) - rig.rotation.x) * 0.04
    draw()
    raf = requestAnimationFrame(loop)
  }
  const start = () => { if (running || still) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop) }
  const pause = () => { running = false; cancelAnimationFrame(raf) }
  const settle = () => { for (let i = 0; i < 300; i++) { t += 0.05; step(0.05, t) } draw() }
  if (still) settle()

  const ro = new ResizeObserver(() => { size(); if (!running) draw() }); ro.observe(el)
  let seen = true
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen && !document.hidden ? start() : pause() }); io.observe(el)
  const onVis = () => (seen && !document.hidden ? start() : pause())
  document.addEventListener('visibilitychange', onVis)

  return {
    setStage(n) { goal = STAGES[Math.max(0, Math.min(STAGES.length - 1, n))]; if (still) { Object.assign(now, goal); draw() } },
    dispose() {
      pause(); io.disconnect(); ro.disconnect(); mq.removeEventListener('change', recolor); document.removeEventListener('visibilitychange', onVis)
      el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave)
      scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.() }); certTex.dispose(); renderer.dispose(); renderer.domElement.remove()
    },
  }
}
