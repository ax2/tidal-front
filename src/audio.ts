import type { Meta, EventFX } from './game.ts'
export function audio(s: Meta['settings']) {
  let ac: AudioContext,
    master: GainNode,
    amb: GainNode,
    fx: GainNode,
    filter: BiquadFilterNode,
    noise: AudioBuffer
  let last: Record<string, number> = {},
    voices = 0
  function mix() {
    if (!ac) return
    master.gain.value = s.volume / 100
    amb.gain.value = s.amb * 0.002
    fx.gain.value = s.sfx * 0.0025
  }
  function init() {
    if (ac) {
      if (ac.state === 'suspended') ac.resume()
      return
    }
    if (!window.AudioContext) return
    ac = new AudioContext()
    master = ac.createGain()
    master.connect(ac.destination)
    amb = ac.createGain()
    amb.connect(master)
    fx = ac.createGain()
    fx.connect(master)
    noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate)
    let data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    let surf = ac.createBufferSource()
    surf.buffer = noise
    surf.loop = true
    filter = ac.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 550
    surf.connect(filter)
    filter.connect(amb)
    surf.start()
    mix()
    ac.resume()
  }
  function sound({ kind, k }: Partial<EventFX>) {
    if (!ac || ac.state !== 'running' || !s.sfx) return
    const now = ac.currentTime,
      key = kind + k!
    if (voices > 22 || now - (last[key] ?? -1) < (kind === 'hit' ? 0.13 : 0.062)) return
    last[key] = now
    let [hz, end, dur, vol, rasp] =
      kind === 'beam'
        ? [
            [1250, 110, 0.08, 0.23, 1],
            [],
            [2680, 590, 0.21, 0.1, 0],
            [3200, 280, 0.17, 0.21, 1],
            [870, 40, 0.38, 0.32, 0],
          ][k!] || []
        : (
            {
              hit: [1700, 500, 0.045, 0.08, 1],
              lob: [190, 52, 0.16, 0.38, 0],
              boom: [530, 52, 0.43, 0.61, 1],
              kill: [950, 93, 0.16, 0.31, 1],
              bossdown: [1300, 48, 1.3, 0.92, 1],
              bomb: [1800, 54, 0.86, 0.85, 1],
              build: [220, 890, 0.21, 0.27, 0],
              up: [310, 1590, 0.35, 0.22, 0],
              sell: [980, 270, 0.18, 0.21, 0],
              leak: [660, 190, 0.6, 0.29, 0],
              strike: [2100, 180, 0.7, 0.21, 0],
              pulse: [5700, 330, 0.73, 0.42, 1],
              heal: [270, 1100, 0.47, 0.18, 0],
              boss: [125, 38, 1.3, 0.5, 0],
              emp: [1100, 80, 0.44, 0.35, 0],
              win: [400, 1830, 0.9, 0.2, 0],
              lose: [280, 37, 1, 0.34, 0],
              ice: [5800, 760, 0.31, 0.33, 1],
              break: [3600, 440, 0.25, 0.24, 1],
              tag: [1240, 1160, 0.09, 0.08, 0],
              ui: [840, 455, 0.067, 0.15, 0],
            } as Record<string, number[]>
          )[kind!] || []
    if (!hz) return
    let env = ac.createGain(),
      src: AudioBufferSourceNode | OscillatorNode,
      freq: AudioParam
    if (rasp) {
      let n = ac.createBufferSource()
      n.buffer = noise
      let f = ac.createBiquadFilter()
      f.type = 'lowpass'
      f.Q.value = 2
      n.connect(f)
      f.connect(env)
      freq = f.frequency
      src = n
    } else {
      let o = ac.createOscillator()
      o.type = 'triangle'
      o.connect(env)
      freq = o.frequency
      src = o
    }
    freq.setValueAtTime(hz * (0.94 + Math.random() * 0.12), now)
    freq.exponentialRampToValueAtTime(end, now + dur)
    env.connect(fx)
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(vol, now + 0.008)
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    voices++
    src.onended = () => {
      voices--
      src.disconnect()
      env.disconnect()
    }
    src.start()
    src.stop(now + dur + 0.01)
  }
  return {
    init,
    sound,
    mix,
    stop: (off: boolean) => {
      if (ac) off ? ac.suspend() : ac.resume()
    },
    wind: (level: number) => {
      if (ac && ac.state === 'running')
        filter.frequency.value =
          410 +
          level * 245 +
          175 * Math.sin(ac.currentTime * 0.95) +
          83 * Math.sin(ac.currentTime * 0.38)
    },
  }
}
