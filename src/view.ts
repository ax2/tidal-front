import * as T from 'three'
import { air, at, colors, dist, lengths, low, order, pads, pathFor, type P } from './config.ts'
import { Game, type EventFX, Tower, Unit } from './game.ts'
import { group, tower, creature, white, navy, orange, box, rock, cyl, bake, mat } from './models.ts'
import { island, padY, floor } from './island.ts'
const tau = Math.PI * 2
export function makeView(canvas: HTMLCanvasElement, hud: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.type = T.PCFShadowMap
  const ctx = hud.getContext('2d')!,
    scene = new T.Scene(),
    camera = new T.OrthographicCamera(-15, 15, 10, -10, 0.1, 180),
    hero = new T.PerspectiveCamera(38, 1, 0.1, 160)
  const sun = new T.DirectionalLight(0xffedc9, 2.4)
  sun.position.set(-9, 17, 7)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 17, bottom: -17, near: 0.5, far: 54 })
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.normalBias = 0.035
  sun.shadow.bias = -0.00035
  scene.add(sun, new T.HemisphereLight(0xfffaff, 0x7c9dbb, 1.88))
  const map = island(scene),
    display = group(scene),
    units = group(scene),
    pool = new Map<number, T.Group[]>(),
    visible = new Map<any, T.Group>()
  let heroTower = tower(4, 5, 0)
  display.add(heroTower)
  heroTower.position.set(5, 0.72, 6)
  heroTower.scale.setScalar(1.54)
  for (let [x, z, k] of [
    [1, 5, 2],
    [10, 0, 5],
    [7, -3, 0],
    [-3, 6, 1],
    [2, -1, 3],
  ]) {
    let o = tower(k, 4, 1)
    o.position.set(x, 0.38, z)
    display.add(o)
  }
  const clouds = group(display)
  for (let j = 0; j < 16; j++)
    for (let i = 0; i < 7; i++)
      rock(
        clouds,
        white,
        -55 + j * 7 + Math.sin(i * 18) * 3,
        6 + Math.sin(j * 3) * 1.4 + Math.cos(i),
        -30 - (j % 4) * 7,
        2.8,
        1.05,
        2,
      )
  bake(clouds)
  const fog = new T.FogExp2(0x93edff, 0.033)
  let portrait = false,
    shift = 0,
    w = 0,
    h = 0,
    scale = 1,
    zoom = 1,
    goal = 1,
    cx = 0,
    cz = 0,
    quality = -1,
    shake = 0,
    t = 0,
    menu = true
  const effects: (EventFX & { age: number; ttl: number })[] = []
  function effect(e: EventFX) {
    if (e.kind === 'hit' && (!e.n || e.n < 2)) return
    if (['bossdown', 'boss', 'bomb', 'leak', 'emp'].includes(e.kind)) shake = 0.28
    if (effects.length > 185) effects.shift()
    effects.push({
      ...e,
      age: 0,
      ttl: e.kind === 'beam' ? 0.145 : e.kind === 'hit' ? 0.52 : e.kind === 'bossdown' ? 1.5 : 0.66,
    })
  }
  const ball = new T.Mesh(new T.IcosahedronGeometry(0.14, 1), mat(0xff9622, true))
  function reset() {
    visible.clear()
    units.clear()
    effects.length = 0
    shake = 0
    goal = zoom = 1
    cx = cz = 0
  }
  function resize(q: number) {
    if (w === innerWidth && h === innerHeight && q === quality) return
    w = innerWidth
    h = innerHeight
    quality = q
    let ratio = Math.min(devicePixelRatio, [0.85, 1.35, 2][q], Math.sqrt([1.1e6, 2.2e6, 4e6][q] / w / h))
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    renderer.shadowMap.enabled = q > 0
    let r = Math.min(devicePixelRatio, 2)
    hud.width = w * r
    hud.height = h * r
    ctx.setTransform(r, 0, 0, r, 0, 0)
    hero.aspect = w / h
    hero.updateProjectionMatrix()
  }
  const sin = 0.775,
    cos = Math.sqrt(1 - sin * sin)
  function point([x, z]: P, y = 0): P {
    return [
      w / 2 + (portrait ? cz - z : x - cx) * scale,
      h / 2 - shift + ((portrait ? x - cx : z - cz) * sin - y * cos) * scale,
    ]
  }
  function ground(x: number, y: number): P {
    return portrait
      ? [(y - h / 2 + shift) / scale / sin + cx, cz - (x - w / 2) / scale]
      : [(x - w / 2) / scale + cx, (y - h / 2) / scale / sin + cz]
  }
  function select(x: number, y: number) {
    let best = -1,
      min = Math.max(23, scale * 0.99)
    pads.forEach((p, i) => {
      let d = dist([x, y], point(p, padY(i) + 0.23))
      if (d < min) {
        min = d
        best = i
      }
    })
    return best
  }
  function circle(p: P, r: number, color: string, fill = false, y = 0.19) {
    let [x, z] = point(p, y)
    ctx.beginPath()
    ctx.ellipse(x, z, r * scale, r * scale * sin, 0, 0, tau)
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    ctx.stroke()
    if (fill) {
      ctx.fillStyle = color + '22'
      ctx.fill()
    }
  }
  function line(a: P, b: P, c: string, width: number) {
    ctx.strokeStyle = c
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(...a)
    ctx.lineTo(...b)
    ctx.stroke()
  }
  function dot(x: number, y: number, r: number, c: string) {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fill()
  }
  function label(s: string, x: number, y: number, c: string, size = 12) {
    ctx.font = '900 ' + size + 'px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.lineWidth = 3
    ctx.strokeStyle = '#092641b0'
    ctx.strokeText(s, x, y)
    ctx.fillStyle = c
    ctx.fillText(s, x, y)
  }
  function render(
    g: Game,
    home: boolean,
    selected: number,
    preview: number,
    aim: P | null,
    skill: number,
    dt: number,
  ) {
    let opt = g.meta.settings
    resize(opt.quality)
    menu = home
    t += dt
    shake = Math.max(0, shake - dt)
    display.visible = menu
    units.visible = !menu
    scene.fog = menu ? fog : null
    map.animate(t, menu || low(g.wave), dt, quality)
    ctx.clearRect(0, 0, w, h)
    if (menu) {
      let narrow = w / h < 1,
        ofs = narrow ? 0 : Math.min(3, (w / h) * 1.55)
      hero.position.set(3.7 + Math.sin(t * 0.21) * 0.38, 4.65, 14.65 + (narrow ? 2 : 0))
      hero.lookAt(5 - ofs, 2.65 + (narrow ? -1.7 : 0), 6)
      heroTower.children[1].rotation.y = -0.73 + Math.sin(t * 0.47) * 0.24
      renderer.render(scene, hero)
      return
    }
    zoom += (goal - zoom) * Math.min(1, dt * 12)
    portrait = w <= h
    shift = portrait && (selected >= 0 || skill >= 0) ? Math.max(0, Math.min(85, h * 0.2 - 74)) : 0
    scale =
      (portrait
        ? Math.min(w / 18.9, (h - 187) / 23)
        : Math.min(w / 29, (h - (h < 500 ? 91 : 148)) / 15.6)) * zoom
    let maxX = Math.max(0, 14.6 - (portrait ? (h - 200) / sin : w) / scale / 2),
      maxZ = Math.max(0, 10 - (portrait ? w : (h - 136) / sin) / scale / 2)
    cx = Math.max(-maxX, Math.min(maxX, cx))
    cz = Math.max(-maxZ, Math.min(maxZ, cz))
    let jitter = opt.shake ? shake * (Math.random() - 0.5) * 0.66 : 0
    camera.position.set(
      cx + jitter + (portrait ? 40 * cos : 0),
      40 * sin,
      cz + (portrait ? 0 : 40 * cos),
    )
    camera.lookAt(cx + jitter, 0, cz)
    camera.left = -w / scale / 2
    camera.right = -camera.left
    camera.top = (h / 2 - shift) / scale
    camera.bottom = (-h / 2 - shift) / scale
    camera.updateProjectionMatrix()
    let live = new Set<any>([...g.towers, ...g.units, ...g.shots])
    for (let [key, obj] of visible)
      if (!live.has(key) || (key instanceof Tower && obj.userData.level !== key.level)) {
        units.remove(obj)
        visible.delete(key)
        if (key instanceof Unit) {
          let q = pool.get(key.k) || []
          if (q.length < 28) q.push(obj)
          pool.set(key.k, q)
        }
      }
    for (let key of live) {
      let obj = visible.get(key)
      if (!obj) {
        obj =
          key instanceof Tower
            ? tower(key.k, key.level, key.branch)
            : key instanceof Unit
              ? pool.get(key.k)?.pop() || creature(key.k)
              : ball.clone()
        obj!.userData = { born: t, level: key.level }
        visible.set(key, obj!)
        units.add(obj!)
      }
      let o = obj!
      if (key instanceof Tower) {
        o.position.set(key.p[0], padY(key.slot) + 0.19, key.p[1])
        let a = o.children[1]
        a.rotation.y = key.k === 5 ? t * 2 : key.angle
        a.children[0].position.z = -key.kick * 1.5
        o.scale.y = 0.18 + 0.82 * Math.min(1, (t - o.userData.born) * 3.5)
      } else if (key instanceof Unit) {
        let [x, z] = key.p,
          q = at(key.route, key.d + 0.16)
        o.position.set(
          x,
          (air(key.k) ? 1.72 : key.k === 7 ? 0.25 : Math.max(0.08, floor(key.p))) +
            0.06 * Math.sin(key.age * 9),
          z,
        )
        o.rotation.y = Math.atan2(q[0] - x, q[1] - z)
        o.rotation.z = Math.sin(key.age * 10) * 0.095
        o.children[1].rotation.y = t * 5
        let body = o.children[0].children[0] as T.Mesh
        if (!body.userData.normal) body.userData.normal = body.material
        body.material =
          key.flash > 0 ? mat(0xffedc3, true) : key.ice > 0 ? mat(0x84efff, true) : body.userData.normal
      } else {
        let f = 1 - key.t / key.max
        o.position.set(
          key.p[0] + (key.to[0] - key.p[0]) * f,
          (key.air ? 8 : 1.8) * (1 - f) + 3.6 * Math.sin(Math.PI * f),
          key.p[1] + (key.to[1] - key.p[1]) * f,
        )
        o.scale.setScalar(key.air ? 2 : 1)
        if (key.air) circle(key.to, key.r, '#ff4c33', true)
      }
    }
    renderer.render(scene, camera)
    let routes = new Set(order(g.wave).map((k) => pathFor(k, g.wave)))
    for (let j of routes) {
      let color = j === 3 ? '#baedff' : j === 2 ? '#ff9754' : '#fff6cb',
        y = j === 3 ? 1.58 : 0.19
      ctx.globalAlpha = g.state === 'prep' ? 0.93 : 0.55
      for (let d = (t * 1.25) % 1.64; d < lengths[j] - 0.32; d += 1.64) {
        let a = point(at(j, d), y),
          b = point(at(j, d + 0.32), y)
        ctx.save()
        ctx.translate(...a)
        ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]))
        let r = Math.min(8, Math.max(4, scale * 0.19))
        for (let dir of [-1, 1]) {
          line([-r, dir * r], [1, 0], '#8b421b99', 4)
          line([-r, dir * r], [1, 0], color, 2.5)
        }
        ctx.restore()
      }
      ctx.globalAlpha = 1
      let p = point(at(j, 1.4), y)
      label(j === 3 ? '空袭' : j === 2 ? '侧翼' : '登陆', p[0], p[1] - 10, color)
    }
    for (let i = 0; i < pads.length; i++) {
      let p = pads[i],
        u = g.towers.find((a) => a.slot === i),
        [x, y] = point(p, padY(i) + 0.24)
      if (!u) {
        let r = Math.max(4, scale * 0.29)
        line([x - r, y], [x + r, y], '#9bfaff', Math.max(2, r * 0.38))
        line([x, y - r], [x, y + r], '#9bfaff', Math.max(2, r * 0.38))
      } else {
        if (u.jam) label('干扰', x, y, '#ff724d')
        else {
          for (let j = 0; j < u.level; j++)
            dot(x + (j - (u.level - 1) / 2) * 5, y + scale * 0.46, 2.2, colors[u.k])
        }
        if (u.k === 4 && u.timer < 0.38 && u.timer > 0)
          circle(u.p, 0.52 - u.timer, '#72ffde', true, 1.55)
      }
      if (selected === i) {
        circle(p, 1.04, '#ff752e', false, padY(i) + 0.21)
        let a = u || (preview >= 0 ? new Tower(i, preview) : null)
        if (a) circle(p, g.stats(a).r, colors[a.k], true)
      }
    }
    if (aim) circle(aim, g.radius[skill], ['#ff4d29', '#87ffff', '#84ffae'][skill], true)
    for (let f of g.fires) {
      circle(f.p, f.r, '#ff6623', true)
      let [x, y] = point(f.p)
      for (let i = 0; i < 11; i++)
        dot(
          x + Math.cos(i * 7) * scale * f.r * 0.72,
          y + Math.sin(i * 5) * scale * 0.64 - ((t * 28) % 17),
          3,
          '#ffae38',
        )
    }
    for (let u of g.units) {
      let [x, y] = point(u.p, (air(u.k) ? 2.72 : 1.29) + (u.boss ? 1 : 0)),
        r = u.boss ? 28 : Math.min(17, Math.max(8, scale * 0.4))
      if (u.warn > 0) {
        circle(u.p, 5, '#ff4828', true)
        label(['召援', '干扰', '冲锋'][u.phase] + ' ' + u.warn.toFixed(1), x, y - 15, '#fff')
      }
      if (u.shield > 0 || u.ice > 0)
        circle(u.p, u.boss ? 1.39 : 0.65, '#70eaff', true, air(u.k) ? 2 : 0.56)
      ctx.fillStyle = '#142b40'
      ctx.fillRect(x - r - 1, y - 5, r * 2 + 2, 6)
      ctx.fillStyle = u.ice ? '#8afaff' : '#ff653c'
      ctx.fillRect(x - r, y - 4, (r * 2 * u.hp) / u.max, 4)
      if (u.shield) {
        ctx.fillStyle = '#5acfff'
        ctx.fillRect(x - r, y - 7, r * 2 * Math.min(1, u.shield / u.max), 3)
      }
      if (u.weak || u.mark || u.exposed || u.slow)
        label(u.weak || u.exposed ? '破' : u.mark ? '◎' : '❄', x, y - 8, '#fff', 10)
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      let e = effects[i]
      e.age += dt
      let f = e.age / e.ttl
      if (f >= 1) {
        effects.splice(i, 1)
        continue
      }
      let [x, y] = point(e.p, e.h || 0.6),
        k = e.k ?? 0,
        c = colors[k] || '#ff8944'
      ctx.globalAlpha = 1 - f
      if (e.kind === 'beam') {
        let b = point(e.to!, e.y),
          a: P = [x, y]
        if (opt.fx) {
          ctx.shadowBlur = 9
          ctx.shadowColor = c
        }
        let count = k === 3 ? 8 : 1
        for (let j = 1; j <= count; j++) {
          let q: P =
            j === count
              ? b
              : [
                  x + ((b[0] - x) * j) / count + Math.random() * 9 - 4,
                  y + ((b[1] - y) * j) / count + Math.random() * 9 - 4,
                ]
          line(a, q, c, k === 4 ? 7 : k === 0 ? 2 : 4)
          line(a, q, 'white', 1.2)
          a = q
        }
        dot(x, y, 5, c)
        dot(...b, 4, 'white')
        ctx.shadowBlur = 0
      } else if (e.kind === 'hit') {
        if (opt.numbers) label(String(e.n), x + 8, y - 12 - f * 30, '#fff6c9', e.n! > 99 ? 16 : 11)
      } else if (!['win', 'lose', 'lob'].includes(e.kind)) {
        let big = ['bomb', 'bossdown', 'pulse', 'emp', 'boss'].includes(e.kind),
          r = (e.n || (big ? 4 : 1.22)) * Math.sqrt(f)
        c = ['ice', 'break', 'pulse'].includes(e.kind)
          ? '#79fcff'
          : ['up', 'build', 'heal', 'tag'].includes(e.kind)
            ? '#63ffc9'
            : '#ff762f'
        circle(e.p, r, c, big || e.kind === 'boom')
        if (opt.fx && quality)
          for (let j = 0; j < (big ? 36 : 10) * opt.fx; j++) {
            let a = j * 2.4,
              d = scale * r * (0.45 + (j % 6) * 0.13)
            dot(
              x + Math.cos(a) * d,
              y + Math.sin(a) * d * 0.65 - Math.sin(f * 3.14) * scale * (j % 3),
              Math.max(1, (1 - f) * (big ? 7 : 4)),
              j % 3 ? c : '#fffcef',
            )
          }
      }
      ctx.globalAlpha = 1
    }
  }
  return {
    render,
    reset,
    select,
    ground,
    effect,
    point,
    zoom: (f: number) => {
      if (!f) {
        goal = 1
        cx = cz = 0
      } else goal = Math.min(2.6, Math.max(1, goal * f))
    },
    pan: (x: number, y: number) => {
      cx -= (portrait ? y / sin : x) / scale
      cz -= (portrait ? -x : y / sin) / scale
    },
  }
}
