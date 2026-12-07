import { newMeta, type Meta } from './game.ts'
import { cards } from './config.ts'
const key = 'tidal-front-v1'
export function load(): Meta {
  const m = newMeta()
  try {
    const a = JSON.parse(localStorage.getItem(key) || 'null')
    if (a?.version !== 1) return m
    let num = (x: any, n = 1e9) => Number.isFinite(x) && x >= 0 && x <= n
    let list = (x: any, n: number) => Array.isArray(x) && x.length === n && x.every((v) => num(v))
    if (
      list(a.tech, 6) &&
      a.tech.every((x: number, i: number) => Number.isInteger(x) && x <= [3, 2, 3, 2, 1, 1][i])
    )
      m.tech = a.tech
    if (list(a.best, 3) && list(a.wins, 3)) {
      m.best = a.best
      m.wins = a.wins
    }
    if (num(a.rp)) m.rp = a.rp
    if (num(a.score)) m.score = a.score
    m.kit = [0, 1, 2].includes(a.kit) ? a.kit : 0
    m.taught = !!a.taught
    for (let k in m.settings) {
      let v = a.settings?.[k]
      if (
        typeof v === typeof (m.settings as any)[k] &&
        (typeof v === 'boolean' ||
          (num(v, ['quality', 'fx'].includes(k) ? 2 : 100) && Number.isInteger(v)))
      )
        (m.settings as any)[k] = v
    }
    let s = a.save
    if (
      s &&
      ['prep', 'pick'].includes(s.state) &&
      [0, 1, 2].includes(s.mode) &&
      num(s.wave, 5000) &&
      Number.isInteger(s.wave) &&
      s.wave > 0 &&
      [s.life, s.cash, s.max, s.elapsed, s.wait, s.kills].every((x) => num(x)) &&
      list(s.tech, 6) &&
      list(s.cd, 3) &&
      Array.isArray(s.towers) &&
      s.towers.length <= 18 &&
      s.towers.every(
        (t: any) =>
          [t.k, t.slot, t.level, t.priority, t.spent].every(Number.isInteger) &&
          num(t.slot, 17) &&
          num(t.k, 5) &&
          num(t.level, 5) &&
          t.level > 0 &&
          [-1, 0, 1].includes(t.branch) &&
          Number.isFinite(t.angle) &&
          Number.isFinite(t.timer) &&
          Number.isFinite(t.jam) &&
          Number.isFinite(t.kick),
      ) &&
      [s.choices, s.perks].every(
        (x) => Array.isArray(x) && x.every((i) => Number.isInteger(i) && cards[i]),
      ) &&
      (s.state !== 'pick' || s.choices.length === 3)
    )
      m.save = s
  } catch {}
  return m
}
export function persist(m: Meta) {
  try {
    localStorage.setItem(key, JSON.stringify(m))
    return true
  } catch {
    return false
  }
}
