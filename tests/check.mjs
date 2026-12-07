import assert from 'node:assert/strict'
import { Game, Unit, Tower, newMeta } from '../src/game.ts'
import { lengths, order, low, air, dist, at } from '../src/config.ts'
import { run } from './balance.mjs'
import { load, persist } from '../src/storage.ts'
let random = 11
Math.random = () => (random = (random * 16807) % 2147483647) / 2147483647
assert(lengths[1] < lengths[0] && low(3) && !low(2))
for (let k = 0; k < 6; k++)
  for (let b = 0; b < 2; b++) {
    let g = new Game(newMeta())
    g.cash = 3000
    g.build(10, k)
    let t = g.towers[0],
      r = g.stats(t).r
    assert(g.up(t) && g.up(t) && !g.up(t) && g.up(t, b) && g.up(t, 1 - b) && !g.up(t))
    assert.equal(t.branch, b)
    assert(g.stats(t).r > r)
    assert.equal(3000 - g.cash, t.spent)
    let cash = g.cash + g.refund(t)
    g.sell(t)
    assert.equal(g.cash, cash)
  }
let g = new Game(newMeta()),
  t = new Tower(10, 0)
g.towers = [t]
let gap = g.stats(t).gap
g.towers.push(new Tower(9, 5))
assert(g.stats(t).gap < gap)
gap = g.stats(t).gap
g.towers.push(new Tower(11, 5))
assert.equal(g.stats(t).gap, gap)
let u = new Unit(3, 1, 0)
g.hit(u, 30, 3)
assert(u.weak > 0 && !u.shield)
u = new Unit(0, 1, 0)
g.freeze(u, 1)
g.hit(u, 10, 4)
assert(u.hp < 54 && !u.ice)
let f = new Unit(5, 1, 0),
  a = new Unit(2, 1, 0)
g.units = [a, f]
a.p = [2, 0]
f.p = [2, 1]
t.priority = 3
assert.equal(g.target(t, 3)[0], f)
t.priority = 1
assert.equal(g.target(t, 3)[0], a)
t.k = 1
assert.equal(g.target(t, 3).length, 1)
assert.equal(g.target(t, 0.5).length, 0)
u = new Unit(6, 1, 0)
g.units = [u]
g.hit(u, 1000, 4)
assert.equal(g.units.filter((v) => v.k === 8).length, 2)
u = new Unit(4, 1, 0)
g.units = [u, new Unit(0, 1, 0)]
g.units[1].hp = 1
g.behavior(u, 2.1)
assert(g.units[1].hp > 1)
for (let [wave, k] of [
  [5, 9],
  [10, 10],
  [20, 11],
]) {
  assert.equal(order(wave)[0], k)
  u = new Unit(k, wave, 0)
  g.units = [u]
  g.behavior(u, 5.2)
  if (k === 9) assert(u.exposed)
  if (k === 10) assert.equal(g.units.length, 3)
  if (k === 11) {
    assert(u.warn > 0)
    g.state = 'fight'
    g.skill(1, u.p)
    assert.equal(u.warn, 0)
    u.d = 17
    u.hp = u.max * 0.6
    g.behavior(u, 0.01)
    assert.equal(u.phase, 1)
    g.behavior(u, 1.1)
    assert(u.warn > 0)
    g.towers = [new Tower(2, 0)]
    g.behavior(u, 2.7)
    assert(g.towers[0].jam > 0)
    u.hp = u.max * 0.2
    g.behavior(u, 0.01)
    g.behavior(u, 1.2)
    g.behavior(u, 2.7)
    assert(u.rush > 0)
  }
}
let m = newMeta()
g = new Game(m)
g.build(3, 0)
g.launch()
g.step(0.1)
assert.equal(Game.restore(m).towers[0].price, 72)
for (let i = 0; i < 10000 && g.state !== 'lose'; i++) g.step(0.05)
assert.equal(g.state, 'lose')
assert.equal(m.save, null)
let reward = m.rp
g.finish(false)
assert.equal(m.rp, reward)
globalThis.localStorage = {
  setItem(k, v) {
    this.x = v
  },
  getItem() {
    return this.x
  },
}
m.rp = 19
m.settings.volume = 0
persist(m)
assert.equal(load().rp, 19)
assert.equal(load().settings.volume, 0)
localStorage.x = '{'
assert.equal(load().rp, 0)
localStorage.x = '{"version":1,"save":{"towers":-1}}'
assert.equal(load().save, null)
for (let types of [
  [0, 5, 0, 0],
  [0, 2, 1, 0, 1],
  [3, 4],
  [0, 4, 3, 2, 1, 5],
]) {
  let result = run(types, 0, false, true)
  console.log(result)
  assert.equal(result[2], 'win')
}
console.log('All simulation checks passed')
