import { Game, newMeta } from '../src/game.ts'
export function run(types, mode = 0, verbose = false, abilities = false) {
  let g = new Game(newMeta(), mode),
    slots = [10, 15, 11, 16, 9, 8, 17, 12, 2, 5, 14, 3, 4, 1, 6, 7, 0, 13],
    peak = 0,
    clock = 0
  for (let w = 1; w <= 40; w++) {
    if (g.state === 'pick') g.pick(g.choices[0])
    let n = Math.min(18, Math.floor(2 + w * 0.33))
    for (let i = g.towers.length; i < n; i++) if (!g.build(slots[i], types[i % types.length])) break
    for (let l = 1; l < 5; l++)
      for (let t of g.towers) if (t.level === l) g.up(t, t.k === 3 || t.slot === 11 ? 1 : 0)
    if (w === 1) g.launch()
    for (let i = 0; i < 6000; i++) {
      if (abilities && g.state === 'fight') {
        let u = g.units.find((u) => u.boss && u.d > 9) || g.units.find((u) => u.left < 6)
        if (u) {
          g.skill(0, u.p)
          g.skill(1, u.p)
        }
        if (g.life < 25) g.skill(2, [10, 3])
      }
      g.step(1 / 30)
      clock += 1 / 30
      peak = Math.max(peak, g.units.length)
      if (g.wave !== w || ['lose', 'win'].includes(g.state)) break
    }
    if (verbose) console.log(w, g.life, g.cash, g.towers.map((t) => t.level).join(''), g.time.toFixed(1))
    if (g.state === 'lose' || g.state === 'win') break
  }
  return [types.join(''), mode, g.state, g.wave, g.life, g.kills, Math.round(clock), peak]
}
if (process.argv[1]?.includes('balance'))
  for (let types of [
    [0, 5, 0, 0],
    [0, 2, 1, 0, 1],
    [3, 4, 3, 4],
    [0],
    [1],
    [2],
    [3],
    [4],
    [0, 4, 3, 2, 1, 5],
  ])
    console.log(run(types, 0, !!process.argv[2]))
