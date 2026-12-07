import {
  type P,
  pads,
  order,
  at,
  dist,
  pathFor,
  lengths,
  air,
  hp,
  speed,
  range,
  period,
  damage,
  cost,
  cards,
  cool,
  rules,
  enemy,
} from './config.ts'
export class Tower {
  level = 1
  branch = -1
  priority = 0
  spent = 0
  timer = 0
  angle = 0
  jam = 0
  shots = 0
  kick = 0
  slot: number
  k: number
  constructor(slot: number, k: number) {
    this.slot = slot
    this.k = k
    this.spent = cost[k]
  }
  get p() {
    return pads[this.slot]
  }
  get price() {
    return Math.round(cost[this.k] * [0, 0.8, 1.05, 1.35, 1.65][this.level])
  }
}
export class Unit {
  k: number
  route: number
  p: P
  max: number
  hp: number
  shield = 0
  d: number
  v: number
  age = 0
  slow = 0
  chill = 0
  ice = 0
  resist = 0
  weak = 0
  mark = 0
  flash = 0
  phase = 0
  next = 2
  warn = 0
  rush = 0
  hit = false
  exposed = false
  constructor(k: number, w: number, mode: number, d = 0, route = pathFor(k, w)) {
    this.k = k
    this.route = route
    this.d = d
    this.p = at(route, d)
    this.max = this.hp =
      hp[k] *
      (mode === 1 ? rules.hard : 1) *
      (this.boss ? 1 : 1 + 0.11 * (Math.min(20, w) - 1) + 0.011 * (Math.min(20, w) - 1) ** 2) *
      1.105 ** Math.max(0, w - 20)
    if (k === 3 || k === 12) this.shield = this.hp * 0.8
    this.v = speed[k] * (mode === 1 ? 1.06 : 1) * Math.min(1.6, 1 + Math.max(0, w - 20) * 0.016)
  }
  get boss() {
    return this.k >= 9 && this.k <= 11
  }
  get left() {
    return lengths[this.route] - this.d
  }
}
export type EventFX = { kind: string; p: P; to?: P; k?: number; n?: number; h?: number; y?: number }
export type Shot = {
  p: P
  to: P
  t: number
  max: number
  r: number
  power: number
  b: number
  l: number
  air: boolean
}
export const newMeta = () => ({
  version: 1,
  rp: 0,
  best: [0, 0, 0],
  wins: [0, 0, 0],
  score: 0,
  tech: [0, 0, 0, 0, 0, 0],
  kit: 0,
  taught: false,
  save: null as any,
  settings: { volume: 72, amb: 35, sfx: 72, shake: true, numbers: true, quality: 1, fx: 1 },
})
export type Meta = ReturnType<typeof newMeta>
export class Game {
  meta: Meta
  mode: number
  kit: number
  tech: number[]
  wave = 1
  cash: number
  life: number
  max: number
  kills = 0
  elapsed = 0
  wait = 0
  state = 'prep'
  reward = 0
  clean = true
  towers: Tower[] = []
  units: Unit[] = []
  shots: Shot[] = []
  fires: { p: P; t: number; power: number; r: number }[] = []
  cd = [0, 0, 0]
  perks: number[] = []
  choices: number[] = []
  queue: number[] = []
  spawn = 0
  time = 0
  emit: (ev: EventFX) => void = () => {}
  notify: (s: string) => void = () => {}
  save = () => {}
  constructor(meta: Meta, mode = 0) {
    this.meta = meta
    this.mode = mode
    this.tech = [...meta.tech]
    this.kit = meta.kit
    this.cash = rules.start + 15 * this.tech[0] + (this.kit === 1 ? 30 : 0)
    this.life = this.max = rules.life + 3 * this.tech[2]
  }
  snapshot() {
    const {
      mode,
      kit,
      tech,
      wave,
      cash,
      life,
      max,
      kills,
      elapsed,
      clean,
      cd,
      perks,
      choices,
      state,
      towers,
      wait,
    } = this
    this.meta.save = JSON.parse(
      JSON.stringify({
        mode,
        kit,
        tech,
        wave,
        cash,
        life,
        max,
        kills,
        elapsed,
        clean,
        cd,
        perks,
        choices,
        state,
        towers,
        wait,
      }),
    )
    this.save()
  }
  static restore(m: Meta) {
    const s = m.save,
      g = new Game(m)
    for (const name of [
      'mode',
      'kit',
      'tech',
      'wave',
      'cash',
      'life',
      'max',
      'kills',
      'elapsed',
      'clean',
      'cd',
      'perks',
      'choices',
      'state',
      'wait',
    ] as const)
      (g as any)[name] = s[name]
    g.towers = s.towers.map((t: Tower) => Object.assign(new Tower(t.slot, t.k), t))
    return g
  }
  has(i: number) {
    return this.perks.includes(i)
  }
  get bonus() {
    return Math.ceil((this.wait * rules.bonus) / rules.wait)
  }
  launch() {
    if (this.state !== 'prep') return
    this.snapshot()
    this.cash += this.bonus
    this.wait = 0
    this.queue = order(this.wave)
    this.spawn = 0
    this.time = 0
    this.state = 'fight'
  }
  build(slot: number, k: number) {
    if (this.cash < cost[k] || this.towers.some((t) => t.slot === slot)) return false
    this.cash -= cost[k]
    this.towers.push(new Tower(slot, k))
    this.emit({ kind: 'build', p: pads[slot], k })
    return true
  }
  up(t: Tower, b = -1) {
    if (t.level >= 5 || t.price > this.cash || (t.level === 3 && ![0, 1].includes(b))) return false
    if (t.level === 3) t.branch = b
    this.cash -= t.price
    t.spent += t.price
    t.level++
    this.emit({ kind: 'up', k: t.k, p: t.p })
    return true
  }
  refund(t: Tower) {
    return Math.floor(t.spent * (rules.sell + 0.05 * this.tech[1]) + 1e-6)
  }
  sell(t: Tower) {
    if (this.towers.includes(t)) {
      this.cash += this.refund(t)
      this.towers = this.towers.filter((x) => x !== t)
      this.emit({ kind: 'sell', p: t.p })
    }
  }
  stats(t: Tower, l = t.level, b = t.branch) {
    let k = t.k,
      a = b === 0,
      z = b === 1,
      f = l === 5,
      boost = 0,
      reach = 0,
      buffed = false
    if (k !== 5)
      for (let s of this.towers)
        if (s.k === 5 && s.jam <= 0 && dist(t.p, s.p) <= this.stats(s).r) {
          buffed = true
          boost = Math.max(boost, this.stats(s).buff)
          reach = Math.max(reach, this.stats(s).reach)
        }
    let buff = a ? (f ? 0.48 : 0.35) : 0.1 + 0.04 * (l - 1),
      extra = z ? (f ? 0.27 : 0.18) : 0
    let power = Math.round(
      damage[k] *
        [0, 1, 1.65, 2.45, 3.2, 4.55][l] *
        (k === 4 && a ? (f ? 1.9 : 1.55) : k === 3 && z ? 2.1 : k === 0 && z ? 0.72 : 1) *
        (buffed && this.has(5) ? 1.15 : 1),
    )
    let gap = period[k] / (1 + boost) / (k === 0 && a ? (f ? 1.45 : 1.23) : 1)
    let r = (range[k] + 0.17 * (l - 1) + (k === 4 && a ? (f ? 3 : 2) : 0)) * (1 + reach)
    let count =
      k === 0 && z
        ? f
          ? 4
          : 3
        : k === 2 && z
          ? f
            ? 6
            : 4
          : k === 3
            ? a
              ? f
                ? 8
                : 6
              : z
                ? 1
                : 3
            : 1
    let radius = (a ? (f ? 2.65 : 2.2) : 1.65) * (this.has(4) ? 1.4 : 1)
    let status = [
      a ? '无视 ' + (f ? 100 : 75) + '% 护甲' : z ? '同时攻击 ' + count + ' 目标' : '持续点射',
      '半径 ' +
        radius.toFixed(1) +
        (a ? ' · 震晕 ' + (f ? 0.65 : 0.4) + ' 秒' : z ? ' · 燃烧 ' + (f ? 5 : 3) + ' 秒' : ''),
      a ? '强冻 ' + (f ? 1.4 : 1) + ' 秒 · 碎裂增强' : '减速 ' + (30 + 4 * l) + '% · ' + count + ' 目标',
      z ? '护盾伤害 ×' + (f ? 5 : 4) + ' · 易伤 30%' : '连锁 ' + count + ' 体 · 破盾易伤',
      z ? '贯穿 ' + (f ? 6 : 4) + ' 体' : '完全穿甲' + (a ? ' · 远距重击' : ''),
      '攻速 +' +
        Math.round(buff * 100) +
        '% · 标记 +' +
        (z && f ? 25 : 12) +
        '%' +
        (z ? ' · 射程 +' + Math.round(extra * 100) + '%' : ''),
    ][k]
    return { power, gap, r, count, radius, buff, reach: extra, status }
  }
  pick(i: number) {
    if (this.state !== 'pick' || !this.choices.includes(i)) return
    this.perks.push(i)
    if (i === 6) this.cash += 180
    this.state = 'prep'
    this.choices = []
    this.snapshot()
  }
  get radius() {
    return [3.45, this.kit === 2 ? 5.2 : 3.8, 1.6]
  }
  get repair() {
    return 7 + 2 * this.tech[3]
  }
  skill(i: number, p: P) {
    if (this.state !== 'fight' || this.cd[i] > 0 || (i === 2 && this.life === this.max)) return false
    this.cd[i] = cool[i] * (this.has(7) ? 0.75 : 1)
    if (i === 0)
      this.shots.push({
        p: [p[0] - 3, p[1] - 6],
        to: p,
        t: 0.85,
        max: 0.85,
        r: this.radius[0],
        power: (180 + this.wave * 48) * (this.has(9) ? 1.45 : 1),
        b: -1,
        l: 0,
        air: true,
      })
    if (i === 1)
      for (let u of [...this.units])
        if (dist(u.p, p) <= this.radius[1]) {
          this.freeze(u, 3)
          u.slow = 5
          u.chill = 0.5
          if (u.warn > 0) {
            u.warn = 0
            u.next = u.age + 6
            this.notify('干扰已打断')
          }
          if (this.has(8)) this.hit(u, u.max * (u.boss ? 0.03 : 0.12), -1)
        }
    if (i === 2) this.life = Math.min(this.max, this.life + this.repair)
    this.emit({ kind: ['strike', 'pulse', 'heal'][i], p, n: this.radius[i] })
    return true
  }
  freeze(u: Unit, n: number) {
    if (u.resist > 0) return
    u.ice = u.boss ? n * 0.38 : n
    u.resist = u.ice + (u.boss ? 3.5 : 0.9)
  }
  hit(u: Unit, raw: number, k: number, b = -1, l = 1) {
    if (u.hp <= 0) return
    let armor = u.k === 2 ? 0.57 : u.k === 9 && !u.exposed ? 0.72 : u.k === 11 ? 0.22 : 0
    let pen = k === 4 || k === -1 ? 1 : k === 0 && b === 0 ? (l === 5 ? 1 : 0.75) : k === 1 ? 0.35 : 0
    let n =
      raw *
      (1 - armor * Math.max(0, 1 - pen - (this.has(11) ? 0.25 : 0))) *
      (u.weak > 0 ? 1.3 : 1) *
      (u.mark > 0 ? (u.mark > 5 ? 1.25 : 1.12) : 1) *
      (u.exposed ? 1.5 : 1)
    if (k === 4 && !u.hit) {
      u.hit = true
      if (this.has(2) && (u.boss || [2, 3, 4].includes(u.k))) n *= 1.8
    }
    if (u.shield > 0) {
      let mult = k === 3 ? (b === 1 ? l : 2.5) : 1,
        loss = Math.min(u.shield, n * mult)
      u.shield -= loss
      n -= loss / mult
      if (!u.shield) {
        if (k === 3) u.weak = 3
        this.emit({ kind: 'break', p: u.p })
      }
    }
    if (k === 3 && b === 1) u.weak = l === 5 ? 3 : 1.6
    let shatter = u.ice > 0 && (k === 1 || k === 4)
    if (shatter) {
      u.ice = 0
      n *= u.chill > 0.55 ? 2 : 1.55
      this.emit({ kind: 'ice', p: u.p })
    }
    u.hp -= Math.max(0, n)
    u.flash = 0.085
    this.emit({ kind: 'hit', p: u.p, k, n: Math.round(n), h: air(u.k) ? 2 : 0.7 })
    if (u.hp <= 0) {
      this.kills++
      this.cash += u.boss ? 95 : u.k === 8 || u.k === 12 ? 1 : u.k === 2 ? 7 : 4
      this.emit({ kind: u.boss ? 'bossdown' : 'kill', p: u.p, k: u.k })
      if (u.k === 6)
        for (let d of [0, 0.55])
          this.units.push(new Unit(8, this.wave, this.mode, Math.max(0, u.d - d), u.route))
      if (k === 3 && this.has(1)) {
        let v = this.units.find((x) => x.hp > 0 && dist(u.p, x.p) < 3.5)
        if (v) {
          this.emit({ kind: 'beam', p: u.p, to: v.p, k })
          this.hit(v, raw * 0.7, -1)
        }
      }
    }
    if (shatter && this.has(0))
      for (let v of this.units) if (v !== u && dist(u.p, v.p) < 2.8) this.hit(v, n * 0.45, -1)
  }
  target(t: Tower, r: number) {
    const rank = (u: Unit) =>
      t.priority === 1
        ? -u.hp
        : t.priority === 2
          ? -u.v
          : u.left - (t.priority === 3 && air(u.k) ? 100 : 0)
    return this.units
      .filter((u) => u.hp > 0 && (t.k !== 1 || !air(u.k)) && dist(u.p, t.p) <= r)
      .sort((a, b) => rank(a) - rank(b))
  }
  attack(t: Tower) {
    let { power, gap, r, count, radius } = this.stats(t),
      targets = this.target(t, r),
      u = targets[0],
      { k, branch: b, level: l } = t
    if (!u) return
    t.angle = Math.atan2(u.p[0] - t.p[0], u.p[1] - t.p[1])
    t.timer = gap
    t.shots++
    t.kick = 0.14
    if (k === 5) {
      u.mark = Math.max(u.mark, b === 1 && l === 5 ? 7 : 2)
      this.emit({ kind: 'tag', p: u.p, k })
      return
    }
    if (k === 1) {
      this.shots.push({
        p: t.p,
        to: at(u.route, u.d + (u.ice > 0 ? 0 : u.v * 0.57 * (1 - u.chill))),
        t: 0.6,
        max: 0.6,
        power,
        r: radius,
        b,
        l,
        air: false,
      })
      this.emit({ kind: 'lob', p: t.p })
      return
    }
    if (k === 4 && b === 1) {
      let x = Math.sin(t.angle),
        y = Math.cos(t.angle)
      targets = [
        u,
        ...targets.filter(
          (v) =>
            v !== u &&
            (v.p[0] - t.p[0]) * x + (v.p[1] - t.p[1]) * y > 0 &&
            Math.abs((v.p[0] - t.p[0]) * y - (v.p[1] - t.p[1]) * x) < 0.72,
        ),
      ]
      count = l === 5 ? 6 : 4
    }
    let prev = t.p,
      h = 1.35,
      seen = new Set<Unit>()
    for (let j = 0; j < count && u; j++) {
      let y = air(u.k) ? 2 : 0.6
      this.emit({ kind: 'beam', p: prev, to: u.p, k, h, y })
      if (k === 2) {
        u.slow = 1.7
        u.chill = Math.max(u.chill, b === 0 ? 0.62 : 0.3 + 0.04 * l)
        if (b === 0 || t.shots % 3 === 0) this.freeze(u, b === 0 ? (l === 5 ? 1.4 : 1) : 0.42)
      }
      this.hit(u, power, k, b, l)
      if (k === 0 && t.shots % 5 === 0 && this.has(3)) this.hit(u, power, k, b, l)
      if (k === 3) {
        seen.add(u)
        prev = u.p
        h = y
        u = this.units
          .filter((v) => v.hp > 0 && !seen.has(v) && dist(prev, v.p) < (b === 0 ? 4.3 : 2.6))
          .sort((a, b) => dist(prev, a.p) - dist(prev, b.p))[0]
      } else u = targets[j + 1]
    }
  }
  behavior(u: Unit, dt: number) {
    u.age += dt
    for (const key of ['slow', 'ice', 'weak', 'flash', 'resist', 'rush', 'mark'] as const)
      u[key] = Math.max(0, u[key] - dt)
    if (!u.slow) u.chill = 0
    if (u.k === 9) {
      let open = u.age % 8 >= 5
      if (open && !u.exposed) this.notify('甲壳开启 · 伤害提高 50%')
      u.exposed = open
    }
    if (u.k === 11) {
      let phase = u.hp / u.max < 0.34 || u.age > 28 ? 2 : u.hp / u.max < 0.68 || u.age > 14 ? 1 : 0
      if (phase !== u.phase) {
        u.phase = phase
        this.notify(phase === 1 ? '第二阶段 · 电磁压制' : '最终阶段 · 狂暴突进')
        u.next = u.age + 1
      }
      if (u.warn > 0) {
        u.warn -= dt
        if (u.warn <= 0) {
          if (!u.phase)
            for (let i = 0; i < 4; i++)
              this.units.push(
                new Unit(i % 2 ? 1 : 3, this.wave, this.mode, Math.max(0, u.d - i), u.route),
              )
          if (u.phase === 1) for (let t of this.towers) if (dist(t.p, u.p) < 5) t.jam = 3
          if (u.phase === 2) u.rush = 2
          this.emit({ kind: 'emp', p: u.p })
        }
      }
    }
    if (u.age >= u.next) {
      u.next = u.age + 2
      if (u.k === 4)
        for (let v of this.units)
          if (v !== u && v.hp > 0 && dist(u.p, v.p) < 3)
            v.hp = Math.min(v.max, v.hp + v.max * (v.boss ? 0.01 : 0.09))
      if (u.k === 12)
        for (let v of this.units)
          if (v.k === 10) v.shield = Math.min(v.max * 0.2, v.shield + v.max * 0.009)
      if (u.k === 10) {
        u.next = u.age + 9
        this.notify('护盾编队入场 · 集火无人机')
        for (let i of [-1, 1]) this.units.push(new Unit(12, this.wave, this.mode, Math.max(0, u.d + i)))
      }
      if (u.k === 11) {
        u.next = u.age + 9
        u.warn = 2.6
        this.notify(['召援', '干扰', '冲锋'][u.phase] + '预警 · 冰冻脉冲可打断')
      }
    }
    if (u.ice <= 0)
      u.d += dt * u.v * (u.rush > 0 ? 3.8 : 1) * (1 - Math.min(u.chill, u.boss ? 0.28 : 0.65))
    u.p = at(u.route, u.d)
    if (u.left <= 0) {
      this.clean = false
      this.life = Math.max(0, this.life - (u.boss ? 40 : u.k === 2 ? 4 : u.k === 8 ? 1 : 2))
      u.hp = 0
      this.emit({ kind: 'leak', p: u.p })
    }
  }
  finish(win: boolean) {
    if (this.state === 'win' || this.state === 'lose') return
    this.state = win ? 'win' : 'lose'
    const m = this.meta,
      i = this.mode,
      n = win ? 20 : this.wave - 1
    this.reward =
      Math.floor(n / 2) +
      (win ? (m.wins[i] ? 5 : 15) + (this.clean ? 6 : 0) : 0) +
      (i === 1 ? Math.floor(n / 4) : 0)
    if (win) m.wins[i]++
    m.best[i] = Math.max(m.best[i], n)
    if (i === 2) m.score = Math.max(m.score, this.kills)
    m.rp += this.reward
    m.save = null
    this.save()
    this.emit({ kind: this.state, p: [10, 3] })
  }
  step(dt: number) {
    if (this.state === 'prep') {
      if (this.wait > 0 && (this.wait = Math.max(0, this.wait - dt)) === 0) this.launch()
      return
    }
    if (this.state !== 'fight') return
    this.elapsed += dt
    this.time += dt
    this.cd = this.cd.map((x) => Math.max(0, x - dt))
    if (this.queue.length && (this.spawn -= dt) <= 0) {
      let u = new Unit(this.queue.shift()!, this.wave, this.mode)
      this.units.push(u)
      this.spawn = rules.interval / (order(this.wave).length - 1)
      if (u.boss) {
        this.notify('首领来袭 · ' + enemy[u.k])
        this.emit({ kind: 'boss', p: u.p })
      }
    }
    for (const u of [...this.units]) if (u.hp > 0) this.behavior(u, dt)
    if (!this.life) {
      this.finish(false)
      return
    }
    for (let s of this.shots)
      if ((s.t -= dt) <= 0) {
        this.emit({ kind: s.air ? 'bomb' : 'boom', p: s.to, n: s.r })
        for (let u of [...this.units])
          if ((s.air || !air(u.k)) && dist(u.p, s.to) <= s.r) {
            this.hit(u, s.power, s.air ? -1 : 1)
            if (s.b === 0) this.freeze(u, s.l === 5 ? 0.65 : 0.4)
          }
        if (s.b === 1) this.fires.push({ p: s.to, t: s.l === 5 ? 5 : 3, power: s.power * 0.38, r: s.r })
      }
    this.shots = this.shots.filter((s) => s.t > 0)
    for (let f of this.fires) {
      f.t -= dt
      for (let u of this.units) if (!air(u.k) && dist(f.p, u.p) < f.r) this.hit(u, f.power * dt, -2)
    }
    this.fires = this.fires.filter((f) => f.t > 0)
    for (let t of this.towers) {
      t.jam = Math.max(0, t.jam - dt)
      t.kick = Math.max(0, t.kick - dt)
      t.timer -= dt
      if (t.timer <= 0 && !t.jam) this.attack(t)
    }
    this.units = this.units.filter((u) => u.hp > 0)
    if (!this.units.length && !this.queue.length) {
      this.shots = []
      this.fires = []
      this.towers.forEach((t) => (t.jam = t.timer = t.kick = 0))
      if (this.has(10)) this.life = Math.min(this.max, this.life + 2)
      if (this.wave === 20 && this.mode !== 2) {
        this.finish(true)
        return
      }
      this.cash += rules.reward + this.wave * 3
      this.notify('第 ' + this.wave + ' 波守住了 · 补给 +' + (rules.reward + this.wave * 3))
      this.state = 'prep'
      this.wait = rules.wait
      this.wave++
      if ([5, 9, 13, 17].includes(this.wave)) {
        this.state = 'pick'
        const valid = cards
          .map((c, i) => i)
          .filter(
            (i) =>
              !this.has(i) &&
              (i !== 11 || this.tech[4]) &&
              (cards[i][2] < 0 || this.towers.some((t) => t.k === cards[i][2])),
          )
        if (valid.length < 3)
          valid.push(
            ...cards.map((_, i) => i).filter((i) => i < 6 && !this.has(i) && !valid.includes(i)),
          )
        while (this.choices.length < 3)
          this.choices.push(valid.splice(Math.floor(Math.random() * valid.length), 1)[0])
      }
      this.snapshot()
    }
  }
}
