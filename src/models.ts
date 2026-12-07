import * as T from 'three'
import { colors, air } from './config.ts'
export const navy = 0x193150,
  steel = 0x405978,
  white = 0xf0f6e9,
  orange = 0xff5926,
  cyan = 0x50fdff,
  dark = 0x112139
const mats = new Map<string, T.Material>(),
  geo = new Map<string, T.BufferGeometry>()
export function mat(c: any, basic = false) {
  const id = c + ':' + basic
  if (!mats.has(id))
    mats.set(
      id,
      basic
        ? new T.MeshBasicMaterial({ color: c })
        : new T.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.72 }),
    )
  return mats.get(id)!
}
export function group(g: T.Object3D, x = 0, y = 0, z = 0) {
  let o = new T.Group()
  o.position.set(x, y, z)
  g.add(o)
  return o
}
export function mesh(
  g: T.Object3D,
  geom: T.BufferGeometry,
  c: any,
  x: number,
  y: number,
  z: number,
  basic = false,
) {
  let m = new T.Mesh(geom, c.isMaterial ? c : mat(c, basic))
  m.position.set(x, y, z)
  g.add(m)
  m.castShadow = !basic
  m.receiveShadow = true
  return m
}
function shape(key: string, fn: () => T.BufferGeometry) {
  if (!geo.has(key)) geo.set(key, fn())
  return geo.get(key)!
}
export function box(
  g: T.Object3D,
  c: any,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  basic = false,
) {
  let m = mesh(
    g,
    shape('b', () => new T.BoxGeometry()),
    c,
    x,
    y,
    z,
    basic,
  )
  m.scale.set(w, h, d)
  return m
}
export function cyl(
  g: T.Object3D,
  c: any,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  top = 1,
  n = 10,
  basic = false,
) {
  let m = mesh(
    g,
    shape('c' + n + ':' + top, () => new T.CylinderGeometry(top, 1, 1, n)),
    c,
    x,
    y,
    z,
    basic,
  )
  m.scale.set(r, h, r)
  return m
}
export function rock(
  g: T.Object3D,
  c: any,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  d: number,
) {
  let m = mesh(
    g,
    shape('r', () => new T.DodecahedronGeometry(1)),
    c,
    x,
    y,
    z,
  )
  m.scale.set(r, h, d)
  return m
}
export function ring(g: T.Object3D, c: any, x: number, y: number, z: number, r: number, w = 0.035) {
  let m = mesh(
    g,
    shape('r' + w, () => new T.RingGeometry(1 - w, 1, 48)),
    c,
    x,
    y,
    z,
    true,
  )
  m.rotation.x = -Math.PI / 2
  m.scale.setScalar(r)
  return m
}
// Batch rigid components by vertex colour. All models share the same lit and luminous materials.
const lit = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }),
  glow = new T.MeshBasicMaterial({ vertexColors: true })
export function bake(g: T.Group) {
  g.updateWorldMatrix(true, true)
  let inverse = g.matrixWorld.clone().invert()
  for (let basic of [false, true]) {
    let pos: number[] = [],
      col: number[] = [],
      remove: T.Mesh[] = [],
      v = new T.Vector3()
    g.traverse((m: any) => {
      if (
        !m.isMesh ||
        !m.material.color ||
        m.material.vertexColors ||
        !!m.material.isMeshBasicMaterial !== basic
      )
        return
      let a = m.geometry.attributes.position,
        idx = m.geometry.index,
        c = m.material.color,
        M = inverse.clone().multiply(m.matrixWorld)
      for (let i = 0; i < (idx ? idx.count : a.count); i++) {
        v.fromBufferAttribute(a, idx ? idx.getX(i) : i).applyMatrix4(M)
        pos.push(v.x, v.y, v.z)
        col.push(c.r, c.g, c.b)
      }
      remove.push(m)
    })
    remove.forEach((m) => m.removeFromParent())
    if (pos.length) {
      let geom = new T.BufferGeometry()
      geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      geom.setAttribute('color', new T.Float32BufferAttribute(col, 3))
      geom.computeVertexNormals()
      let m = new T.Mesh(geom, basic ? glow : lit)
      m.castShadow = !basic
      m.receiveShadow = true
      g.add(m)
    }
  }
  for (let o of [...g.children]) if (o instanceof T.Group) o.removeFromParent()
  return g
}
const cache = new Map<string, T.Group>()
function model(id: string, make: () => T.Group) {
  if (!cache.has(id)) cache.set(id, make())
  return cache.get(id)!.clone()
}
export function tower(k: number, l: number, b: number) {
  return model('t' + [k, l, b].join(), () => {
    let g = new T.Group(),
      s = group(g),
      c = colors[k]
    cyl(s, navy, 0, 0.14, 0, 0.81, 0.28, 0.9, 8)
    cyl(s, steel, 0, 0.32, 0, 0.69, 0.24, 0.84, 8)
    cyl(s, c, 0, 0.47, 0, 0.55, 0.095, 1, 16, true)
    cyl(s, dark, 0, 0.59, 0, 0.58, 0.18)
    for (let i = 0; i < 4; i++) {
      let f = group(s)
      f.rotation.y = (i * Math.PI) / 2 + 0.785
      box(f, white, 0, 0.3, 0.59, 0.36, 0.34, 0.31).rotation.x = -0.22
      box(f, orange, 0, 0.32, 0.76, 0.19, 0.14, 0.04)
    }
    if (l >= 2)
      for (let i of [-1, 1]) {
        box(s, steel, i * 0.61, 0.58, 0, 0.19, 0.52, 0.62)
        box(s, c, i * 0.61, 0.84, 0, 0.14, 0.04, 0.38, true)
      }
    bake(s)
    let a = group(g, 0, 0.65),
      head = group(a)
    cyl(head, steel, 0, 0.13, 0, 0.54, 0.33, 0.95, 8)
    if (k === 0 || k === 1 || k === 4) {
      box(head, navy, 0, 0.41, 0, 1.05, 0.59, 0.92)
      box(head, white, 0, 0.74, -0.04, 0.92, 0.15, 0.84)
      box(head, orange, 0, 0.826, -0.04, 0.18, 0.025, 0.84)
      for (let i of [-1, 1]) {
        box(head, l >= 3 ? orange : white, i * 0.55, 0.47, -0.04, 0.2, 0.56, 0.94)
        for (let j = 0; j < 3; j++)
          box(head, dark, i * 0.66, 0.49, 0.18 - j * 0.19, 0.035, 0.27, 0.105).rotation.x = 0.3
        if (l >= 4) {
          box(head, steel, i * 0.76, 0.52, -0.09, 0.26, 0.83, 0.68)
          box(head, c, i * 0.76, 0.95, -0.09, 0.16, 0.05, 0.54, true)
        }
      }
      let n = l >= 5 && b === 1 ? 3 : l >= 3 || b === 1 ? 2 : 1
      for (let j = 0; j < n; j++) {
        let tube = group(head, (j - (n - 1) / 2) * 0.33, 0.48, 0.29)
        tube.rotation.x = Math.PI / 2 - (k === 1 ? 0.72 : 0.13)
        let r = (k === 1 ? 0.29 : k === 4 ? 0.175 : 0.145) * (n > 1 ? 0.76 : 1),
          d = k === 4 ? 1.85 : k === 1 ? 0.86 : 1.07
        cyl(tube, dark, 0, d / 2, 0, r, d)
        cyl(tube, steel, 0, 0.25, 0, r * 1.4, 0.42)
        cyl(tube, b === 0 ? orange : white, 0, d - 0.16, 0, r * 1.38, 0.29)
        cyl(tube, navy, 0, d, 0, r * 1.17, 0.09)
        cyl(tube, c, 0, d + 0.05, 0, r * 0.72, 0.02, 1, 10, true)
        if (k === 4) for (let i of [-1, 1]) box(tube, c, i * r, d * 0.5, 0, 0.05, d * 0.78, 0.06, true)
      }
      if (l >= 2) {
        box(head, dark, 0.25, 0.94, -0.15, 0.28, 0.22, 0.32)
        box(head, c, 0.25, 0.95, 0.025, 0.22, 0.1, 0.03, true)
      }
      if (l === 5) {
        cyl(head, steel, -0.38, 1.12, -0.33, 0.042, 0.92)
        cyl(head, c, -0.38, 1.59, -0.33, 0.06, 0.1, 1, 8, true)
      }
    } else if (k === 5) {
      cyl(head, white, 0, 0.52, 0, 0.19, 0.92, 0.72)
      let dish = group(head, 0, 1.08, 0)
      dish.rotation.x = 1.08
      cyl(dish, steel, 0, 0, 0, 0.27, 0.36, 2.8, 14)
      cyl(dish, white, 0, 0.18, 0, 0.76, 0.055, 1, 14)
      cyl(dish, c, 0, 0.24, 0, 0.47, 0.05, 1, 14, true)
      cyl(dish, navy, 0, 0.44, 0, 0.052, 0.49)
      rock(dish, orange, 0, 0.7, 0, 0.12, 0.12, 0.12)
      if (l >= 3) for (let i of [-1, 1]) box(head, c, 0.66 * i, 0.56, 0, 0.09, l * 0.25, 0.09, true)
    } else {
      cyl(head, dark, 0, 0.61, 0, 0.24, 1)
      for (let j = 0; j < l + 2; j++)
        cyl(head, j % 2 ? white : c, 0, 0.31 + j * 0.14, 0, 0.45 - j * 0.022, 0.079, 1, 12, !(j % 2))
      let h = 1.04 + l * 0.11
      if (k === 2) {
        cyl(head, c, 0, h, 0, 0.32, 0.73, 0, 5, true)
        cyl(head, 0x21bce5, 0, h - 0.49, 0, 0.08, 0.32, 4, 5)
      } else rock(head, c, 0, h, 0, 0.4, 0.4, 0.4)
      for (let j = 0; j < (b === 1 ? 5 : 3); j++) {
        let p = group(head)
        p.rotation.y = (j * 6.283) / (b === 1 ? 5 : 3)
        box(p, white, 0, 0.54, 0.49, 0.21, 0.76, 0.21).rotation.x = 0.29
        box(p, c, 0, 0.98, 0.6, 0.15, 0.27, 0.16, true)
      }
    }
    if (l >= 4) ring(head, c, 0, 0.02, 0, b === 1 ? 0.81 : 0.65, 0.06)
    bake(head)
    return g
  })
}
export function creature(k: number) {
  return model('e' + k, () => {
    let g = new T.Group(),
      a = group(g),
      c = [
        0xe45326, 0xff812c, 0x718bac, 0x3565ce, 0x2ab781, 0x833eaa, 0xe75092, 0xff9245, 0xff6699,
        0xf65427, 0x5633a9, 0x244766, 0x367ae7,
      ][k]
    rock(a, navy, 0, 0.37, 0, 0.47, 0.34, 0.54)
    if (air(k)) {
      for (let i of [-1, 1]) {
        let wing = group(a, i * 0.53, 0.4, 0)
        wing.rotation.y = -i * 0.38
        rock(wing, c, 0, 0, 0, k === 10 ? 0.92 : 0.54, 0.13, 0.4)
        box(wing, orange, 0, 0.05, 0.17, 0.44, 0.11, 0.1)
        if (k !== 10) cyl(wing, navy, i * 0.18, 0.05, 0, 0.25, 0.12)
        ring(wing, cyan, i * 0.18, 0.14, 0, 0.22, 0.19)
      }
      box(a, steel, 0, 0.39, -0.7, 0.12, 0.11, 1)
      box(a, cyan, 0, 0.4, -1.2, 0.14, 0.12, 0.25, true)
    } else if (k === 7) {
      box(a, c, 0, 0.26, 0, 0.85, 0.29, 1.47)
      box(a, white, 0, 0.44, 0.17, 0.76, 0.12, 0.98)
      for (let i of [-1, 1]) cyl(a, navy, 0.45 * i, 0.28, -0.5, 0.15, 0.65).rotation.x = 1.57
    } else if (k === 6 || k === 8) {
      rock(a, c, 0, 0.7, 0, 0.52, 0.51, 0.5)
      for (let j = -2; j <= 2; j++) box(a, c, j * 0.17, 0.24, -0.24, 0.07, 0.49, 0.08).rotation.x = 0.45
    } else {
      for (let i of [-1, 1])
        for (let j = -1; j <= 1; j++) {
          box(a, steel, i * 0.44, 0.26, j * 0.29, 0.39, 0.16, 0.14).rotation.z = -i * 0.54
          box(a, dark, i * 0.57, 0.12, j * 0.29, 0.16, 0.24, 0.18)
        }
      if ([1, 9, 11].includes(k))
        for (let i of [-1, 1]) {
          rock(a, c, i * 0.58, 0.36, 0.52, 0.26, 0.22, 0.34)
          rock(a, white, i * 0.48, 0.4, 0.7, 0.12, 0.13, 0.22)
        }
    }
    rock(a, c, 0, 0.56, -0.08, 0.49, k === 9 ? 0.67 : 0.31, 0.5)
    if ([2, 9, 11].includes(k))
      for (let j = -1; j <= 1; j++) {
        box(a, steel, j * 0.28, 0.79, -0.1, 0.23, 0.15, 0.7)
        box(a, orange, j * 0.28, 0.89, -0.1, 0.12, 0.05, 0.4, true)
      }
    if (k === 11)
      for (let i of [-1, 1])
        for (let j = -1; j <= 1; j++) cyl(a, orange, i * 0.34, 0.98, j * 0.28, 0.14, 0.56, 0, 5)
    if (k === 4) {
      box(a, white, 0, 0.88, 0, 0.45, 0.05, 0.15)
      box(a, white, 0, 0.88, 0, 0.15, 0.06, 0.45)
    }
    box(a, dark, 0, 0.5, 0.4, 0.64, 0.24, 0.21)
    box(a, 0xff3823, 0, 0.51, 0.52, 0.49, 0.098, 0.045, true)
    bake(a)
    let rotor = group(g, 0, 0.78, 0)
    if (air(k) || k === 3 || k === 6) {
      ring(rotor, cyan, 0, 0, 0, 0.53, 0.07)
      box(rotor, white, 0, 0, 0.51, 0.18, 0.07, 0.12)
    }
    let scale =
      k === 11 ? 2.18 : k === 10 || k === 9 ? 1.8 : k === 8 ? 0.42 : k === 1 ? 0.64 : k === 2 ? 1 : 0.8
    g.scale.setScalar(scale)
    return g
  })
}
