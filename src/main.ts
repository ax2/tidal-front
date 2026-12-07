import './style.css'
import { Game, Tower } from './game.ts'
import {
  type P,
  dist,
  pads,
  types,
  colors,
  enemy,
  traits,
  priority,
  low,
  order,
  use,
  cards,
  research,
  branches,
  cost,
  skills,
  modes,
  air,
  cool,
} from './config.ts'
import { makeView } from './view.ts'
import { load, persist } from './storage.ts'
import { audio } from './audio.ts'
const el = (s: string) => document.getElementById(s)!,
  ui = el('ui'),
  canvas = el('map') as HTMLCanvasElement
let view: ReturnType<typeof makeView>
try {
  view = makeView(el('sea') as HTMLCanvasElement, canvas)
} catch (err) {
  ui.innerHTML = '<div class="center">无法初始化 WebGL 2，请启用硬件加速后重试。</div>'
  throw err
}
const meta = load(),
  opt = meta.settings,
  snd = audio(opt)
let g = new Game(meta),
  mode = 0,
  home = true,
  dialog = '',
  back = '',
  sel = -1,
  preview = -1,
  skill = -1,
  aim: P | null = null,
  rate = 1,
  sell = false,
  timer = 0,
  tip = 0
const paths: Record<string, string> = {
  shield: 'M12 2L3 6v6q1 7 9 10 8-3 9-10V6Z M8 12l3 3 5-6',
  play: 'M6 3l14 9-14 9Z',
  pause: 'M7 5v14M17 5v14',
  gear: 'M9 3h6l1 3 4 1 2 5-3 3 1 4-5 3-3-2-4 2-5-4 1-4-2-3 2-5 4 1Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  book: 'M3 4q5-2 9 1 4-3 9-1v15q-6-2-9 1-4-3-9-1Z M12 5v15',
  lab: 'M8 3h8M10 3v6l-7 11q9 3 18 0L14 9V3M7 14h10',
  coin: 'M12 2l9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5M12 12v10',
  aim: 'M12 2v6m0 8v6M2 12h6m8 0h6M20 12a8 8 0 1 0-16 0 8 8 0 1 0 16 0',
  snow: 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3',
  med: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  jet: 'M3 13l8-5 1-6 2 6 8 5v3l-8-2v5l3 2H8l3-2v-5l-8 2Z',
  arrow: 'M4 12h16M13 5l7 7-7 7',
  wave: 'M2 8q5-5 10 0t10 0M2 15q5-5 10 0t10 0',
  close: 'M5 5l14 14M19 5 5 19',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7Z',
  radar: 'M12 12 21 3M12 2a10 10 0 1 0 10 10M12 7a5 5 0 1 0 5 5',
  shell: 'M4 19l3-6 9-9 5-1-1 6-9 9ZM7 13l4 5M13 7l4 5',
}
const icon = (id: string) => `<svg viewBox="0 0 24 24"><path d="${paths[id]}"/></svg>`
const btn = (id: string, txt: string, cl = '') => `<button data-id="${id}" class="${cl}">${txt}</button>`
const pad = (n: number) => String(n).padStart(2, '0')
const row = (s: string) => '<div class="row">' + s + '</div>'
const money = (n: number) => `<b class="gold">${icon('coin')}${n}</b>`
const heading = (a: string, s: string) => `<small>${a}</small><h2>${s}</h2>`
function toast(s: string) {
  el('toast').innerText = s
  el('toast').className = 'show'
  clearTimeout(timer)
  timer = window.setTimeout(() => (el('toast').className = ''), 2550)
}
function save() {
  if (!persist(meta)) toast('浏览器未开放本地存储，本次进度无法保存')
}
function clear() {
  aim = null
  sel = preview = skill = -1
  sell = false
}
function start(resume = false) {
  clear()
  home = false
  rate = 1
  dialog = ''
  view.reset()
  g = resume ? Game.restore(meta) : new Game(meta, mode)
  mode = g.mode
  g.emit = (e) => {
    snd.sound(e)
    view.effect(e)
  }
  g.notify = toast
  g.save = save
  if (!resume) {
    g.snapshot()
    if (!meta.taught) {
      dialog = 'help'
      back = ''
      tip = 0
    }
  }
  draw()
}
function menu() {
  return `<div class="menu"><div class="top"><div class="brand"><svg viewBox="0 0 48 42"><path d="M2 7h44L24 39ZM10 15h28M17 23h14M24 0v31"/></svg> 潮汐防卫司令部</div>${row(btn('help', icon('book') + '<span>作战指南</span>') + btn('settings', icon('gear')))}</div>
 <div class="hero"><div class="eyebrow"><i></i>TIDAL FRONT <i></i></div><h1>潮汐前线</h1><div class="sub">海岸堡垒</div>
 <div class="modes">${modes.map((s, i) => btn('mode' + i, s + (i === 2 && !meta.wins.some(Boolean) ? ' · 锁定' : ''), mode === i ? 'active' : '')).join('')}</div>
 ${btn('start', icon('play') + '开始战役' + icon('arrow'), 'primary launch')}
 ${row((meta.save ? btn('continue', '继续 · 第 ' + meta.save.wave + ' 波') : '') + btn('research', icon('lab') + '研究中心 <b>' + meta.rp + '</b>'))}
 </div>
 <div class="foot"><span>最高防守　${pad(meta.best[mode])} 波　 /　通关 ${meta.wins[mode]} 次 ${mode === 2 ? ' · 最佳击杀 ' + meta.score : ''}</span><span>V 1.0.0</span></div></div>`
}
function intel(w: number) {
  let a = order(w)
  return [...new Set(a)]
    .map((i) => `<p><strong>${enemy[i]} × ${a.filter((v) => v === i).length}</strong>　${traits[i]}</p>`)
    .join('')
}
function battle() {
  return `<div class="top hud"><div class="stats"><b>${icon('shield')}<span id="life"></span></b><b class="gold">${icon('coin')}<span id="cash"></span></b></div>
 ${btn('intel', '<div><strong>第 ' + pad(g.wave) + ' 波' + (mode === 2 ? '' : ' / 20') + '</strong><em id="remaining"></em></div>', 'wave')}
 ${row(btn('rate', rate + '×') + btn('pause', icon('pause')))}</div><div id="boss"></div>
 <div class="forecast ${g.state}">${btn(
   'intel',
   icon('wave') +
     (low(g.wave) ? '退潮 · 浅滩' : '涨潮 · 北线') +
     '　' +
     [...new Set(order(g.wave))]
       .map((i) => enemy[i])
       .slice(0, 3)
       .join(' / ') +
     '　›',
 )}</div>
 <div class="camera">${btn('in', '＋') + btn('reset', icon('aim')) + btn('out', '−')}</div>
 <div class="bottom"><div class="skills">${skills.map((s, i) => btn('skill' + i, icon(['jet', 'snow', 'med'][i]) + '<small>' + s + '</small><em id="cd' + i + '"></em>', skill === i ? 'selected' : '')).join('')}</div>
 ${g.state === 'prep' ? btn('go', icon('play') + '<div id="go"></div>', 'primary') : btn('intel', g.wave === 20 && mode !== 2 ? '最终波情报 ›' : '下波情报 ›', 'next')}</div>
 ${sel >= 0 || skill >= 0 ? panel() : ''}`
}
function panel() {
  let t = g.towers.find((t) => t.slot === sel)
  let wrap = (s: string, title: string) =>
    `<aside class="${sel >= 0 && view.point(pads[sel])[0] > innerWidth * 0.55 ? 'left' : ''}"><header>${title}${btn('close', icon('close'))}</header>${s}</aside>`
  if (skill >= 0)
    return wrap(
      `<p>${['0.85 秒后轰炸范围内陆空单位', '范围冻结 3 秒，可打断巨兽预警', '基地恢复 ' + g.repair + ' 耐久'][skill]} · 冷却 ${cool[skill] * (g.has(7) ? 0.75 : 1)} 秒</p>${row(btn('close', '取消') + btn('cast', aim ? '确认释放' : '请点选目标', 'primary'))}`,
      skills[skill],
    )
  if (!t) {
    let s =
      '<div class="build">' +
      types
        .map((name, i) =>
          btn(
            'choose' + i,
            `<b style="color:${colors[i]}">${icon(['shell', 'jet', 'snow', 'bolt', 'aim', 'radar'][i])}${name}</b>${money(cost[i])}`,
            preview === i ? 'selected' : '',
          ),
        )
        .join('') +
      '</div>'
    if (preview >= 0) {
      let a = g.stats(new Tower(sel, preview))
      s +=
        `<p>${use[preview]}　射程 ${a.r.toFixed(1)}<br>${a.status}${a.power ? ' · 伤害 ' + a.power + ' / ' + a.gap.toFixed(2) + ' 秒' : ''}</p>` +
        row(btn('close', '取消') + btn('build', '确认建造 ' + money(cost[preview]), 'primary'))
    }
    return wrap(s, '阵地 ' + pad(sel + 1) + '　选择防御塔')
  }
  let info = (l: number, b: number) => {
    let a = g.stats(t!, l, b)
    return `<em>伤害 ${a.power}　间隔 ${a.gap.toFixed(2)}s　射程 ${a.r.toFixed(1)}</em><em>${a.status}</em>`
  }
  let s = info(t.level, t.branch) + btn('priority', '优先 · ' + priority[t.priority] + '　↻', 'wide')
  if (t.level < 5)
    s +=
      (t.level === 3 ? '<small>选择一条专精，升级后锁定</small>' : '') +
      (t.level === 3 ? [0, 1] : [t.branch])
        .map((b) =>
          btn(
            'up' + (b + 1),
            `<div>${b < 0 ? '升级至 Lv.' + (t!.level + 1) : branches[t!.k][b] + (t!.level === 4 ? ' · 终极' : '')}　${money(t!.price)}${info(t!.level + 1, b)}</div>`,
            'upgrade',
          ),
        )
        .join('')
  s += row(
    btn('sell', (sell ? '确认出售 +' : '出售 +') + g.refund(t), sell ? 'danger' : '') +
      btn('close', '收起'),
  )
  return wrap(s, types[t.k] + ' Lv.' + t.level + ' ' + (t.branch < 0 ? '' : branches[t.k][t.branch]))
}
function modal() {
  let s = '',
    close = true
  if (dialog === 'help') {
    let helps = [
      [
        '部署第一道防线',
        '点亮着 ＋ 的平台，再选塔查看射程和价格。建议先在两条路线汇合处建速射和磁轨，留意左侧登陆点。',
      ],
      [
        '跟随潮线布防',
        '退潮会开放浅滩捷径。橙色箭头标出突袭艇，蓝色箭头标出空中航线。点波次查看情报。拖动画面、双指缩放，准星键复位。',
      ],
      [
        '守住二十波',
        '点已建塔升级，四级二选一。冰冻后用榴弹或磁轨碎裂。战斗中点技能、点地图、确认释放。每波准备阶段自动存档。',
      ],
    ]
    s =
      heading('作战指南　0' + (tip + 1) + ' / 03', helps[tip][0]) +
      '<p>' +
      helps[tip][1] +
      '</p>' +
      row(btn('back', '跳过') + btn('more', tip === 2 ? '准备就绪' : '下一步', 'primary'))
  } else if (dialog === 'settings') {
    s =
      heading('OPTIONS', '设置') +
      (['volume', 'amb', 'sfx'] as const)
        .map(
          (k, i) =>
            `<label>${['总音量', '海浪与风声', '战斗与界面'][i]} <input data-vol="${k}" type="range" value="${opt[k]}"></label>`,
        )
        .join('') +
      ['画质', '特效强度']
        .map((n, i) =>
          row(
            '<span>' +
              n +
              '</span>' +
              ['低', '中', '高']
                .map((a, j) =>
                  btn((i ? 'fx' : 'quality') + j, a, (i ? opt.fx : opt.quality) === j ? 'active' : ''),
                )
                .join(''),
          ),
        )
        .join('') +
      row(
        btn('shake', '震屏 ' + (opt.shake ? '开' : '关')) +
          btn('numbers', '伤害数字 ' + (opt.numbers ? '开' : '关')),
      ) +
      btn('back', '完成', 'primary wide')
  } else if (dialog === 'research') {
    s =
      heading('永久研究　 /　' + meta.rp + ' 研究点', '研究中心') +
      '<p>新战役生效。每守住两波获得 1 点，首次通关另奖 15 点，无漏怪通关再奖 6 点。</p><div class="research">' +
      research
        .map(([n, d, max, c, pre], i) => {
          let l = meta.tech[i]
          return btn(
            'tech' + i,
            `<div>${n}　${l} / ${max}<em>${l === max ? '已满级' : '下一级'} · ${d}</em><em>${pre < 0 ? '无前置' : '需 ' + research[Number(pre)][0] + ' 1 级'}　${l === max ? '' : c + l * 2 + ' 点'}</em></div>`,
          )
        })
        .join('') +
      '</div>' +
      row(
        ['标准', '补给 +30', '冰冻范围 +1.4']
          .map((x, i) => btn('kit' + i, x, meta.kit === i ? 'active' : ''))
          .join(''),
      ) +
      btn('back', '返回', 'wide')
  } else if (dialog === 'pause') {
    s =
      heading('第 ' + g.wave + ' 波　 /　' + modes[g.mode], '战斗暂停') +
      btn('back', '继续战斗', 'primary wide') +
      row(btn('help', '指南') + btn('settings', '设置') + btn('restart', '重试')) +
      btn('menu', '返回主菜单 · 保留本波准备存档', 'wide')
  } else if (dialog === 'confirm' || dialog === 'restart') {
    s =
      heading('新战役', '重新部署？') +
      '<p>将替换当前战役存档，永久研究和纪录保留。</p>' +
      row(btn('back', '取消') + btn('new', '确认开始', 'primary'))
  } else if (dialog === 'intel') {
    s =
      heading('潮汐情报 · ' + (low(g.wave) ? '浅滩捷径' : '北侧长线'), '第 ' + g.wave + ' 波') +
      intel(g.wave) +
      (mode === 2 || g.wave < 20
        ? '<h3>下一波 · ' + (low(g.wave + 1) ? '退潮' : '涨潮') + '</h3>' + intel(g.wave + 1)
        : '') +
      '<p>已获得强化　' +
      (g.perks.map((i) => cards[i][0]).join('、') || '无') +
      '</p>' +
      btn('back', '返回战场', 'wide')
  } else if (g.state === 'pick') {
    close = false
    s =
      heading('战术强化　 /　' + (g.wave - 1) / 4 + ' OF 4', '选择一项增援') +
      '<p>本局有效，每项限选一次。同类支援取最高值。</p>' +
      g.choices
        .map((i) =>
          btn(
            'card' + i,
            '<div>' + cards[i][0] + '<em>' + cards[i][1] + '</em></div>' + icon('arrow'),
            'upgrade',
          ),
        )
        .join('')
  } else {
    close = false
    s =
      heading(modes[g.mode] + '　 /　海岸堡垒', g.state === 'win' ? '海岸守住了！' : '防线失守') +
      `<p>守住 ${g.wave - (g.state === 'win' ? 0 : 1)} 波　击杀 ${g.kills}　用时 ${Math.floor(g.elapsed / 60)}:${pad(Math.floor(g.elapsed % 60))}</p><h3>研究点 +${g.reward}　 /　历史最佳 ${meta.best[g.mode]} 波</h3>` +
      (g.state === 'win'
        ? '<p>无尽模式已解锁</p>'
        : '<p>建议在交汇处集中升级，留好冰冻脉冲应对首领。</p>') +
      btn('new', '再来一局', 'primary wide') +
      row(btn('menu', '主菜单') + btn('research', '研究中心'))
  }
  return `<div class="veil"><section>${close ? btn('back', icon('close'), 'x') : ''}${s}</section></div>`
}
function draw() {
  ui.innerHTML =
    (home ? menu() : battle()) +
    (dialog || (!home && ['pick', 'win', 'lose'].includes(g.state)) ? modal() : '')
  snd.stop(document.hidden || dialog === 'pause' || back === 'pause')
  hud()
}
function hud() {
  if (home) return
  el('cash').innerText = String(g.cash)
  el('life').innerText = g.life + '/' + g.max
  el('remaining').innerText =
    g.state === 'prep' ? '准备阶段' : '剩余 ' + (g.units.length + g.queue.length)
  let boss = g.units.find((u) => u.boss)
  el('boss').innerHTML = boss
    ? `<div>${enemy[boss.k]}　${Math.ceil(boss.hp)} ${boss.exposed ? '弱点暴露' : boss.warn > 0 ? '⚠ 冰冻打断' : ''}<div style="width:${(100 * boss.hp) / boss.max}%"></div></div>`
    : ''
  if (el('go'))
    el('go').innerText = g.wait ? '提前开波 +' + g.bonus + ' · ' + Math.ceil(g.wait) + 's' : '开始进攻'
  g.cd.forEach((x, i) => {
    el('cd' + i).innerText = x ? Math.ceil(x) + 's' : ''
    el('cd' + i).parentElement!.style.setProperty(
      '--cd',
      (100 * x) / (cool[i] * (g.has(7) ? 0.75 : 1)) + '%',
    )
  })
}
function open(id: string) {
  back = dialog
  dialog = id
  tip = 0
  draw()
}
function act(id: string) {
  const i = Number(id.match(/\d+$/)?.[0] || 0),
    t = g.towers.find((t) => t.slot === sel)
  snd.init()
  snd.sound({ kind: 'ui' })
  if (id === 'start') return meta.save ? open('confirm') : start()
  if (id === 'new' || id === 'continue') return start(id === 'continue')
  if (id.startsWith('mode')) {
    if (i === 2 && !meta.wins.some(Boolean)) return toast('通关普通或困难后解锁')
    mode = i
  }
  if (['help', 'settings', 'research', 'pause', 'intel', 'restart'].includes(id)) return open(id)
  if (id === 'more' && ++tip === 3) id = 'back'
  if (id === 'back') {
    if (dialog === 'help') {
      meta.taught = true
      save()
    }
    dialog = back
    back = ''
  }
  if (id === 'menu') {
    if (g.state === 'prep') g.snapshot()
    home = true
    dialog = back = ''
    clear()
    view.reset()
  }
  if (id === 'rate') rate = 3 - rate
  if (id === 'go') {
    clear()
    g.launch()
  }
  if (id === 'close') clear()
  if (id.startsWith('choose')) preview = i
  if (id === 'build') {
    if (!g.build(sel, preview)) return toast('补给不足，还差 ' + (cost[preview] - g.cash))
    clear()
  }
  if (t && id === 'priority') t.priority = (t.priority + 1) % 4
  if (t && id.startsWith('up')) {
    if (!g.up(t, i - 1)) return toast('补给不足，还差 ' + (t.price - g.cash))
    sell = false
  }
  if (t && id === 'sell') {
    if (sell) {
      g.sell(t)
      clear()
    } else sell = true
  }
  if (id.startsWith('skill')) {
    if (g.state !== 'fight') return toast('开波后可释放技能')
    if (g.cd[i]) return toast('冷却中 · ' + Math.ceil(g.cd[i]) + ' 秒')
    if (i === 2 && g.life === g.max) return toast('基地耐久已满')
    clear()
    skill = i
    if (i === 2) aim = [11, 2.8]
  }
  if (id === 'cast') {
    if (!aim) return toast('请先在地图点选目标')
    g.skill(skill, aim)
    clear()
  }
  if (id.startsWith('card')) g.pick(i)
  if (id.startsWith('tech')) {
    let [, d, max, c, p] = research[i],
      l = meta.tech[i]
    if (l >= max) return toast('已达到研究上限')
    if (p >= 0 && !meta.tech[p]) return toast('请先研究' + research[Number(p)][0])
    if (meta.rp < c + l * 2) return toast('研究点不足')
    meta.rp -= c + l * 2
    meta.tech[i]++
    save()
    toast(d)
  }
  if (id.startsWith('kit')) {
    if (i && !meta.tech[i + 3]) return toast('需解锁' + research[i + 3][0])
    meta.kit = i
    save()
  }
  if (id === 'numbers' || id === 'shake') {
    opt[id] = !opt[id]
    save()
  }
  if (id.startsWith('quality') || id.startsWith('fx')) {
    opt[id.startsWith('fx') ? 'fx' : 'quality'] = i
    save()
  }
  if (['in', 'out', 'reset'].includes(id)) view.zoom(id === 'reset' ? 0 : id === 'in' ? 1.25 : 0.8)
  if (!home && g.state === 'prep' && ['build', 'priority', 'sell', 'up0', 'up1', 'up2'].includes(id))
    g.snapshot()
  draw()
}
ui.onclick = (e) => {
  let b = (e.target as HTMLElement).closest('button')
  if (b) act(b.dataset.id!)
}
ui.oninput = (e) => {
  let a = e.target as HTMLInputElement
  if (a.dataset.vol) {
    opt[a.dataset.vol as 'volume'] = +a.value
    snd.mix()
    save()
  }
}
let fingers = new Map<number, P>(),
  moved = false,
  origin: P = [0, 0]
canvas.onpointerdown = (e) => {
  if (home || dialog) return
  canvas.setPointerCapture(e.pointerId)
  origin = [e.clientX, e.clientY]
  fingers.set(e.pointerId, origin)
  moved = fingers.size > 1
}
canvas.onpointermove = (e) => {
  let p = fingers.get(e.pointerId)
  if (!p) return
  let q: P = [e.clientX, e.clientY]
  if (dist(q, origin) > 6) moved = true
  if (fingers.size === 2) {
    let other = [...fingers.values()].find((a) => a !== p)!
    view.zoom(dist(q, other) / Math.max(1, dist(p, other)))
  } else if (moved) view.pan(q[0] - p[0], q[1] - p[1])
  fingers.set(e.pointerId, q)
}
canvas.onpointercancel = () => fingers.clear()
canvas.onpointerup = (e) => {
  if (!fingers.delete(e.pointerId) || moved || home || dialog) return
  let x = e.clientX,
    y = e.clientY
  if (skill >= 0) {
    if (skill !== 2) aim = view.ground(x, y)
  } else {
    clear()
    sel = view.select(x, y)
  }
  draw()
}
canvas.onwheel = (e) => {
  e.preventDefault()
  view.zoom(e.deltaY < 0 ? 1.15 : 0.87)
}
document.onvisibilitychange = () => {
  if (document.hidden && !home && !dialog && ['fight', 'prep'].includes(g.state)) open('pause')
  snd.stop(document.hidden || dialog === 'pause' || back === 'pause')
  last = performance.now()
}
let last = performance.now(),
  lag = 0,
  frames = 0
function frame(now: number) {
  let dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (!document.hidden) {
    let active = !home && !dialog && ['fight', 'prep'].includes(g.state)
    if (active) {
      lag += dt * rate
      while (lag >= 1 / 60) {
        let prev = g.state
        g.step(1 / 60)
        lag -= 1 / 60
        if (g.state !== prev) {
          clear()
          draw()
          if (g.state === 'prep')
            toast(
              '第 ' +
                g.wave +
                ' 波 · ' +
                (low(g.wave) ? '退潮，注意浅滩捷径' : '涨潮，敌军绕北线') +
                ' · 补给 +' +
                (90 + 3 * (g.wave - 1)),
            )
          break
        }
      }
    }
    if (frames++ % 5 === 0) {
      hud()
      snd.wind(home ? 0 : g.units.some((u) => u.boss) ? 2 : 1)
    }
    view.render(g, home, sel, preview, aim, skill, home ? dt : active ? dt * rate : 0)
  }
  requestAnimationFrame(frame)
}
draw()
requestAnimationFrame(frame)
