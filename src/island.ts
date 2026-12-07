import * as T from 'three'
import { pads, dist, at, lengths, type P } from './config.ts'
import {
  navy,
  orange,
  white,
  steel,
  cyan,
  dark,
  group,
  box,
  cyl,
  rock,
  ring,
  mesh,
  bake,
  tower,
} from './models.ts'
let seed = 1407
function rnd() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const shore = (x: number, z: number) =>
  Math.max(
    Math.abs(z + 0.35) - 7.9 + 0.45 * Math.sin(x * 1.4) + 0.33 * Math.cos(x * 2.2),
    Math.abs(x - 1) - 12.6 + 0.6 * Math.sin(z * 1.2),
    Math.hypot(x * 0.68, z) - 10 + 0.38 * Math.sin(z * 3 + x),
    3.3 - Math.hypot(x + 10, z - 3.8),
    2.5 - Math.hypot(x + 11, z + 1),
  )
function height(x: number, z: number) {
  let coast = shore(x, z),
    channel = 2.15 - Math.hypot((x + 3.3) * 0.78, z - 1.74)
  let h = Math.min(0.04, -coast * 0.72, 0.03 - Math.max(0, channel) * 0.39)
  if (x < -1.5 && x > -5.4 && z > 0 && z < 3.45) h = Math.min(h, -0.23 + 0.12 * Math.cos(x * 3))
  return Math.max(-3, h) + 0.026 * Math.sin(x * 3 + z) * Math.cos(z * 2)
}
export const floor = (p: P) => Math.max(-0.23, height(...p))
export const padY = (i: number) => ([1, 3, 4, 6, 13, 16].includes(i) ? 0.52 : 0.19)
export function island(scene: T.Scene) {
  let land = group(scene),
    details = group(scene),
    palms: T.Group[] = [],
    radars: T.Group[] = [],
    flags: T.Group[] = []
  let ground = new T.PlaneGeometry(44, 32, 160, 120).rotateX(-Math.PI / 2),
    attr = ground.attributes.position,
    cols = []
  for (let i = 0; i < attr.count; i++) {
    let x = attr.getX(i),
      z = attr.getZ(i),
      h = height(x, z)
    attr.setY(i, h)
    let c = new T.Color(h < -0.35 ? 0x70bdae : h < -0.06 ? 0xdbb378 : 0xffd58b).multiplyScalar(
      0.93 + rnd() * 0.09 + 0.045 * Math.sin(x * 2 + z),
    )
    cols.push(c.r, c.g, c.b)
  }
  ground.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  ground.computeVertexNormals()
  let beach = new T.Mesh(ground, new T.MeshStandardMaterial({ flatShading: true, vertexColors: true }))
  beach.receiveShadow = true
  scene.add(beach)
  let waterGeo = new T.PlaneGeometry(180, 150, 184, 152).rotateX(-Math.PI / 2),
    a = waterGeo.attributes.position
  for (let i = 0; i < a.count; i++) {
    let x = a.getX(i),
      z = a.getZ(i)
    a.setXYZ(
      i,
      Math.abs(x) < 65 ? x * 0.3 : Math.sign(x) * (19.5 + (Math.abs(x) - 65) * 2.82),
      0,
      Math.abs(z) < 55 ? z * 0.3 : Math.sign(z) * (16.5 + (Math.abs(z) - 55) * 2.925),
    )
  }
  waterGeo.setAttribute(
    'bed',
    new T.Float32BufferAttribute(
      Array.from({ length: a.count }, (_, i) => height(a.getX(i), a.getZ(i))),
      1,
    ),
  )
  let ocean = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, tide: { value: -0.1 }, detail: { value: 1 } },
    vertexShader: `
 attribute float bed; varying vec2 uvw; varying float depth;uniform float clock,tide;
 void main(){vec3 p=position;uvw=p.xz;p.y=tide+.06*sin(2.*p.x+clock*1.7+p.z)*cos(p.z*2.+clock)+.026*sin(5.*p.z+clock);depth=p.y-bed;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `
 varying vec2 uvw; varying float depth; uniform float clock,detail;
 void main(){vec2 p=uvw;float t=clock;float q=sin(p.x*3.3+t+p.y)*cos(p.y*9.+t*1.8)+.42*sin(15.*p.y+3.*sin(p.x*2.+t)+t*1.7);
 float d=depth+.08*q;vec3 c=mix(vec3(.20,.91,.84),vec3(.018,.42,.71),smoothstep(-.1,3.2,d+.27*sin(p.x*.6+p.y)));
 c+=.022*q+vec3(.05,.11,.12)*sin(p.y*.5+t*.2);
 float foam=1.-smoothstep(.03,.16,abs(d-.15-.09*sin(t*2.+p.y)));
 c=mix(c,vec3(.94,1.,1.),.91*foam+.68*step(1.31,q)*detail+.36*step(1.14,q));
 gl_FragColor=vec4(c,1.);}`,
  })
  let water = new T.Mesh(waterGeo, ocean)
  water.frustumCulled = false
  scene.add(water)
  function palm(x: number, z: number, s: number) {
    let trunk = group(land, x, 0, z)
    trunk.scale.setScalar(s)
    for (let j = 0; j < 7; j++) {
      cyl(
        trunk,
        j % 2 ? 0x915030 : 0xb87038,
        j * j * 0.009,
        0.19 + j * 0.32,
        0,
        0.17 - j * 0.009,
        0.38,
        0.85,
        7,
      ).rotation.z = -0.025 * j
    }
    let crown = group(scene, x + 0.39 * s, 2.26 * s, z)
    crown.scale.setScalar(s)
    palms.push(crown)
    for (let i = 0; i < 10; i++) {
      let f = group(crown)
      f.rotation.y = i * 2.4
      let h = i % 2 ? 0.47 : 0.19,
        c = [0x28a558, 0x87ce36, 0x00885f, 0x56bd36][i % 4]
      for (let j = 0; j < 5; j++) {
        let leaf = rock(
          f,
          c,
          0,
          h * j * 0.66 - j * j * 0.052,
          0.18 + j * 0.32,
          0.16 + Math.sin(j * 0.92) * 0.15,
          0.067,
          0.32,
        )
        leaf.rotation.x = -h + j * 0.29
      }
    }
    for (let j = -1; j <= 1; j++) rock(crown, 0x81442a, j * 0.16, -0.18, 0.14, 0.15, 0.18, 0.15)
    bake(crown)
  }
  function bush(x: number, z: number, s: number) {
    for (let j = 0; j < 7; j++) {
      let l = rock(
        land,
        [0x169557, 0x51b934, 0xa4ce35][j % 3],
        x + (rnd() - 0.5) * s,
        0.18 * s,
        z + (rnd() - 0.5) * s,
        0.14 * s,
        (0.24 + rnd() * 0.37) * s,
        0.15 * s,
      )
      l.rotation.z = rnd() * 2 - 1
      l.rotation.x = rnd() - 0.5
    }
  }
  for (let [x, z, s] of [
    [-10.2, -0.6, 1.17],
    [-8.4, -6.8, 0.83],
    [-4.7, -6.4, 1.3],
    [-2.4, -7.2, 0.9],
    [6.2, -6.6, 1.12],
    [8.7, -6.5, 0.72],
    [11.5, -2.3, 1.05],
    [-8.4, 5.6, 0.91],
    [-5.1, 6.3, 1.15],
    [3.1, 6.4, 0.88],
    [7.1, 6.5, 1.2],
    [11.2, 5.2, 0.78],
  ]) {
    cyl(land, 0x94c94d, x, 0.04, z, 1.15 * s, 0.15, 0.88, 9)
    palm(x, z, s)
    bush(x - 0.51, z + 0.15, 0.95)
    bush(x + 0.41, z + 0.26, 0.66)
  }
  for (let i = 0; i < 340; i++) {
    let x = rnd() * 34 - 17,
      z = rnd() * 22 - 11,
      h = shore(x, z)
    if (h > -0.24 && h < 2.6 && Math.abs(z - 4) > 0.94 && Math.abs(z + 6) > 0.9 && rnd() > 0.38) {
      let s = 0.2 + rnd() * 0.8
      rock(
        land,
        [0x526777, 0x97a3a0, 0x738487][i % 3],
        x,
        -0.32,
        z,
        s,
        s * (0.5 + rnd()),
        s * 0.86,
      ).rotation.y = x
    } else if (h < -0.5) {
      let s = 0.023 + rnd() * 0.064
      rock(details, i % 2 ? 0xd5a768 : 0xffedb9, x, 0.056, z, s, s * 0.54, s)
    }
  }
  // Cargo pier and outlying breakwaters
  for (let i = 0; i < 21; i++)
    box(land, i % 2 ? 0xbd7541 : 0xe59c50, -14.8 + i * 0.32, 0.115, 4.03, 0.29, 0.19, 1.56)
  for (let i = 0; i < 6; i++)
    for (let j of [-1, 1]) {
      cyl(land, navy, -14.8 + i * 1.24, 0, 4.03 + j * 0.79, 0.1, 0.96)
      cyl(land, white, -14.8 + i * 1.24, 0.49, 4.03 + j * 0.79, 0.1, 0.08)
    }
  for (let [x, z] of [
    [-9, -1.3],
    [-8.4, -1.4],
    [8.3, -3.9],
    [8.8, -3.7],
    [10.7, 4.7],
    [0.6, -6.8],
    [0.1, -6.9],
    [-6, 5.6],
  ]) {
    box(land, 0x93572b, x, 0.36, z, 0.57, 0.57, 0.57)
    box(land, 0xe79845, x, 0.38, z, 0.51, 0.54, 0.6)
    for (let i of [-1, 1]) box(land, navy, x + i * 0.18, 0.38, z, 0.064, 0.58, 0.63)
  }
  for (let [x, z] of [
    [-10, -4.7],
    [-8.5, 3],
    [8, 2],
    [10, -2],
    [2, 4.4],
    [-0.3, -2],
    [-5.6, 1],
  ]) {
    cyl(land, navy, x, 0.47, z, 0.077, 0.94)
    cyl(land, orange, x, 0.8, z, 0.13, 0.23)
    cyl(land, 0xfffa90, x, 1, z, 0.115, 0.19, 1, 8, true)
  }
  for (let [x, z] of [
    [-9.9, -7],
    [9.65, 1.55],
    [-8.8, 4.85],
  ]) {
    cyl(land, navy, x, 1, z, 0.048, 2)
    let f = group(scene, x, 1.82, z)
    flags.push(f)
    box(f, orange, 0.44, 0, 0, 0.88, 0.49, 0.05)
    box(f, white, 0.22, 0, 0, 0.11, 0.51, 0.06)
    bake(f)
  }
  // Access roads
  for (let j of [0, 1, 2]) {
    for (let d = 0; d < lengths[j]; d += 0.28) {
      let p = at(j, d),
        q = at(j, d + 0.2)
      if (height(...p) < -0.05 || (j === 2 && p[0] < -8.1)) continue
      let m = box(land, 0xeab673, p[0], 0.065, p[1], 1.13, 0.017, 0.42)
      m.rotation.y = Math.atan2(q[0] - p[0], q[1] - p[1])
    }
  }
  for (let i = 0; i < pads.length; i++) {
    let [x, z] = pads[i],
      h = padY(i)
    cyl(land, 0x987551, x, h / 2 - 0.21, z, 1.16, h + 0.42, 0.85, 8)
    cyl(land, steel, x, h, z, 0.96, 0.21, 0.94, 8)
    cyl(land, white, x, h + 0.1, z, 0.88, 0.1, 1, 8)
    cyl(land, navy, x, h + 0.16, z, 0.76, 0.065, 1, 8)
    for (let j of [-1, 1]) box(land, cyan, x + j * 0.795, h + 0.16, z, 0.11, 0.026, 0.32, true)
  }
  let base = group(land, 11, 0, 2.8)
  cyl(base, dark, 0, 0.18, 0, 1.63, 0.62, 0.93, 8)
  cyl(base, white, 0, 0.55, 0, 1.49, 0.22, 0.95, 8)
  box(base, steel, 0, 1, 0, 2.15, 1.03, 1.96)
  box(base, navy, 0, 1.42, 0, 2.28, 0.49, 2.04)
  box(base, cyan, 0, 1.41, 0, 2.31, 0.16, 2.09, true)
  box(base, white, 0, 1.81, 0, 2.41, 0.29, 2.14)
  box(base, orange, 0, 1.97, 0, 0.4, 0.04, 2.12)
  for (let i of [-1, 1]) for (let j of [-1, 1]) box(base, white, i * 1.07, 1, j * 0.94, 0.36, 1.39, 0.36)
  let dish = tower(5, 3, -1)
  scene.add(dish)
  dish.position.set(11, 1.98, 2.8)
  radars.push(dish.children[1] as T.Group)
  // Lighthouse
  let light = group(land, 10.5, 0, -6.3)
  for (let i = 0; i < 5; i++)
    cyl(light, i % 2 ? orange : white, 0, 0.39 + i * 0.73, 0, 0.88 - i * 0.088, 0.74, 0.89)
  cyl(light, navy, 0, 3.7, 0, 0.79, 0.18)
  cyl(light, 0xffed8b, 0, 4.12, 0, 0.48, 0.73, 1, 10, true)
  cyl(light, orange, 0, 4.75, 0, 0.78, 0.58, 0.06)
  for (let i = 0; i < 6; i++)
    cyl(light, navy, 0.5 * Math.sin(i * 1.047), 4.12, 0.5 * Math.cos(i * 1.047), 0.046, 0.83)
  bake(land)
  bake(details)
  return {
    ocean,
    details,
    animate(t: number, low: boolean, dt: number, q: number) {
      ocean.uniforms.clock.value = t
      ocean.uniforms.tide.value +=
        ((low ? -0.53 : -0.105) - ocean.uniforms.tide.value) * Math.min(1, dt * 2.6)
      ocean.uniforms.detail.value = q ? 1 : 0
      details.visible = q > 0
      palms.forEach((p, i) => (p.rotation.z = Math.sin(t * 1.65 + i) * 0.065))
      radars.forEach((r) => (r.rotation.y = t * 1.8))
      flags.forEach((f) => (f.rotation.y = Math.sin(t * 5) * 0.21))
    },
  }
}
