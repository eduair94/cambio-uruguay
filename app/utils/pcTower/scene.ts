// La torre en 3D de `/armar-pc-uruguay`: un gabinete abierto con cada pieza en su lugar. Todo son
// cajas y cilindros armados acá (ningún modelo bajado de la red) y se dibuja sólo cuando algo cambia.
//
// three.js entra únicamente por este archivo, y a este archivo sólo lo importa
// `components/pc/Tower.client.vue`: no pesa en el servidor ni en las demás páginas.
//
// Unidades: 1 = 10 cm. `x` va de la chapa de atrás (−) al frente (+); el costado abierto mira a `z`+.
import {
  ACESFilmicToneMapping,
  Box3,
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  EdgesGeometry,
  Group,
  CatmullRomCurve3,
  LineBasicMaterial,
  LineSegments,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Raycaster,
  Scene,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { PcRole } from '../pcBuilder'
import type { PcTowerPiece, PcTowerPieces } from '../pcTower'

export interface PcTowerOptions {
  /** El color del sitio, para lo elegido y los lugares vacíos. */
  accent: string
  dark: boolean
  /** Sin animaciones: cada cambio se dibuja de una. */
  still: boolean
  onPick: (role: PcRole) => void
  /** Dónde quedó en pantalla la pieza elegida, en píxeles del lienzo. */
  onAnchor: (at: { x: number; y: number } | null) => void
}
export interface PcTowerScene {
  set(pieces: PcTowerPieces): void
  select(role: PcRole | null): void
  /** Separa las piezas del gabinete para ver qué hay detrás de cada una. */
  spread(on: boolean): void
  turn(direction: -1 | 1): void
  restyle(options: Pick<PcTowerOptions, 'accent' | 'dark'>): void
  resize(): void
  destroy(): void
}

type Vec = readonly [number, number, number]

/** Cuánto sale cada pieza hacia afuera al separarlas. */
const SPREAD: Readonly<Record<PcRole, Vec>> = {
  case: [0, 0, 0],
  motherboard: [0, 0, 0.35],
  cpu: [0, 0, 1.15],
  cooler: [0, 0.1, 2.1],
  ram: [0.25, 0.2, 1.6],
  storage: [0.15, 0, 1.3],
  gpu: [0, -0.15, 2.2],
  psu: [0, -0.1, 1.7],
}
const START_YAW = 0.5
const YAW: readonly [number, number] = [-0.4, 1]
const PITCH: readonly [number, number] = [-0.12, 0.75]

export function createPcTower(host: HTMLElement, options: PcTowerOptions): PcTowerScene {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const canvas = renderer.domElement
  host.append(canvas)

  const scene = new Scene()
  const camera = new PerspectiveCamera(30, 1, 0.1, 60)
  const pmrem = new PMREMGenerator(renderer)
  const room = pmrem.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = room.texture
  pmrem.dispose()

  const sun = new DirectionalLight(0xffffff, 2.2)
  sun.position.set(3.5, 6, 7)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.radius = 5
  sun.shadow.normalBias = 0.02
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 18 })
  scene.add(sun)
  // Una luz adentro, como la tira de un gabinete: sin ella lo negro sobre negro no se distingue.
  const inside = new PointLight(0xffffff, 5.5, 7, 1.6)
  inside.position.set(0.9, 1.2, 2.6)
  scene.add(inside)
  const floor = new Mesh(
    new PlaneGeometry(6, 3.6),
    new MeshBasicMaterial({ map: softSpot(), transparent: true, depthWrite: false })
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, -2.44, 0.85)
  scene.add(floor)

  const kit = createKit(options.accent)
  const groups = new Map<PcRole, { group: Group; seen: string; at: Vector3; to: Vector3 }>()
  const frame = new LineSegments(new BoxGeometry(), new LineBasicMaterial())
  frame.visible = false
  scene.add(frame)

  let accent = new Color(options.accent)
  let { dark } = options
  let selected: PcRole | null = null
  let open = false
  let yaw = START_YAW
  let pitch = 0.2
  let yawTo = yaw
  let pieces: PcTowerPieces | null = null

  // ── Dibujar sólo cuando hace falta ───────────────────────────────────────
  let queued = 0
  let last = 0
  const draw = (now: number) => {
    queued = 0
    const step = options.still ? 1 : 1 - Math.exp(-Math.min(0.05, (now - last) / 1000 || 0.016) * 7)
    last = now
    let moving = false
    for (const { group, to } of groups.values()) {
      if (group.position.distanceTo(to) < 0.004) group.position.copy(to)
      else {
        group.position.lerp(to, step)
        moving = true
      }
    }
    if (Math.abs(yawTo - yaw) > 0.002) {
      yaw += (yawTo - yaw) * step
      moving = true
    }
    place()
    outline()
    renderer.render(scene, camera)
    anchor()
    if (moving) invalidate()
  }
  function invalidate() {
    if (!queued) {
      queued = requestAnimationFrame(draw)
      if (performance.now() - last > 100) last = performance.now()
    }
  }

  function place() {
    const wide = camera.aspect > 1.15
    // En un lienzo angosto manda el ancho del gabinete.
    const distance = (wide ? 10.2 : 11.6 / Math.min(1, camera.aspect * 0.98)) * (open ? 1.2 : 1)
    const target = new Vector3(open ? 0.15 : 0, -0.12, open ? 1 : 0.6)
    camera.position.set(
      target.x + distance * Math.sin(yaw) * Math.cos(pitch),
      target.y + distance * Math.sin(pitch),
      target.z + distance * Math.cos(yaw) * Math.cos(pitch)
    )
    camera.lookAt(target)
  }

  const box = new Box3()
  function outline() {
    const entry = selected && groups.get(selected)
    frame.visible = !!entry
    if (!entry) return
    box.setFromObject(entry.group).expandByScalar(0.05)
    const size = box.getSize(new Vector3())
    box.getCenter(frame.position)
    frame.scale.copy(size)
  }
  function anchor() {
    if (!frame.visible) return options.onAnchor(null)
    const point = new Vector3(frame.position.x, box.max.y, box.max.z).project(camera)
    options.onAnchor({
      x: ((point.x + 1) / 2) * canvas.clientWidth,
      y: ((1 - point.y) / 2) * canvas.clientHeight,
    })
  }

  // ── Las piezas ───────────────────────────────────────────────────────────
  function set(next: PcTowerPieces) {
    const first = !pieces
    pieces = next
    let late = 0
    for (const [role, piece] of Object.entries(next) as [PcRole, PcTowerPiece][]) {
      const seen = JSON.stringify([piece, role === 'cooler' && next.cpu.state])
      const before = groups.get(role)
      if (before?.seen === seen) continue
      if (before) {
        scene.remove(before.group)
        discard(before.group)
        groups.delete(role)
      }
      const group = kit.build(role, piece, next)
      if (!group) continue
      group.userData.role = role
      const to = new Vector3(...(open ? SPREAD[role] : ([0, 0, 0] as const)))
      if (!options.still && role !== 'case' && piece.state === 'placed')
        group.position.copy(to).add(new Vector3(0, 0, first ? 2 + late++ * 0.7 : 2.4))
      else group.position.copy(to)
      scene.add(group)
      groups.set(role, { group, seen, at: group.position, to })
    }
    invalidate()
  }

  // ── Girar y elegir ───────────────────────────────────────────────────────
  const clamp = (value: number, [low, high]: readonly [number, number]) =>
    Math.min(high, Math.max(low, value))
  let drag: { x: number; y: number; moved: boolean } | null = null
  const down = (event: PointerEvent) => {
    drag = { x: event.clientX, y: event.clientY, moved: false }
  }
  const move = (event: PointerEvent) => {
    if (!drag) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 5) return
    if (!drag.moved) canvas.setPointerCapture(event.pointerId)
    yaw = yawTo = clamp(yaw - dx * 0.008, YAW)
    // Con el dedo, el gesto vertical es de la página.
    if (event.pointerType === 'mouse') pitch = clamp(pitch + dy * 0.006, PITCH)
    drag = { x: event.clientX, y: event.clientY, moved: true }
    invalidate()
  }
  const up = (event: PointerEvent) => {
    const clicked = drag && !drag.moved
    drag = null
    if (!clicked || event.type !== 'pointerup') return
    const rect = canvas.getBoundingClientRect()
    const ray = new Raycaster()
    ray.setFromCamera(
      new Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((event.clientY - rect.top) / rect.height) * 2
      ),
      camera
    )
    const hits = ray.intersectObjects(
      [...groups.values()].map(({ group }) => group),
      true
    )
    const roles = hits.map(hit => roleOf(hit.object)).filter(role => role !== null)
    // La chapa del gabinete no tapa lo que se ve a través de ella.
    const role = roles.find(item => item !== 'case') ?? roles[0]
    if (role) options.onPick(role)
  }
  canvas.style.touchAction = 'pan-y'
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)

  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    invalidate()
  }
  function restyle(next: Pick<PcTowerOptions, 'accent' | 'dark'>) {
    accent = new Color(next.accent)
    ;({ dark } = next)
    ;(frame.material as LineBasicMaterial).color.copy(accent)
    floor.material.opacity = dark ? 0.7 : 0.32
    scene.environmentIntensity = dark ? 0.95 : 1.1
    kit.recolor(accent)
    invalidate()
  }
  const edges = new EdgesGeometry(frame.geometry)
  frame.geometry.dispose()
  frame.geometry = edges as unknown as BoxGeometry
  restyle(options)
  resize()

  return {
    set,
    select(role) {
      selected = role
      invalidate()
    },
    spread(on) {
      open = on
      for (const [role, entry] of groups)
        entry.to.set(...(on ? SPREAD[role] : ([0, 0, 0] as const)))
      invalidate()
    },
    turn(direction) {
      yawTo = clamp(yawTo + direction * 0.35, YAW)
      invalidate()
    },
    restyle,
    resize,
    destroy() {
      cancelAnimationFrame(queued)
      queued = -1
      for (const { group } of groups.values()) discard(group)
      kit.dispose()
      frame.geometry.dispose()
      ;(frame.material as Material).dispose()
      floor.geometry.dispose()
      floor.material.map?.dispose()
      floor.material.dispose()
      room.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}

/** La sombra de apoyo: una mancha que se desvanece, sin el borde duro de una sombra proyectada. */
function softSpot(): CanvasTexture {
  const board = document.createElement('canvas')
  board.width = board.height = 256
  const pen = board.getContext('2d')!
  const fade = pen.createRadialGradient(128, 128, 20, 128, 128, 128)
  fade.addColorStop(0, 'rgba(0,0,0,1)')
  fade.addColorStop(0.6, 'rgba(0,0,0,0.55)')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  pen.fillStyle = fade
  pen.fillRect(0, 0, 256, 256)
  return new CanvasTexture(board)
}

function roleOf(object: Object3D | null): PcRole | null {
  for (let node = object; node; node = node.parent)
    if (node.userData.role) return node.userData.role as PcRole
  return null
}
/** Suelta lo propio de una pieza; los materiales del juego son compartidos y los suelta `kit`. */
function discard(group: Group) {
  group.traverse(node => {
    if (!(node instanceof Mesh || node instanceof LineSegments)) return
    node.geometry.dispose()
    const material = node.material as MeshStandardMaterial
    if (!material.userData.own) return
    material.map?.dispose()
    material.dispose()
  })
}

// ── El juego de piezas ─────────────────────────────────────────────────────

/** El procesador: lo demás de la mother se acomoda alrededor. */
const SOCKET = { x: -0.72, y: 1.05 }

function createKit(accentColor: string) {
  const paint = (color: number, metalness: number, roughness: number) =>
    new MeshStandardMaterial({ color, metalness, roughness })
  const mat = {
    shell: paint(0x3a404a, 0.5, 0.45),
    tray: paint(0x2a2e36, 0.35, 0.6),
    pcb: paint(0x123a2e, 0.15, 0.5),
    black: paint(0x1b1e24, 0.3, 0.42),
    slot: paint(0x2a2d33, 0.1, 0.6),
    blade: paint(0x4a505b, 0.1, 0.4),
    steel: paint(0xc3c9d1, 1, 0.3),
    dim: paint(0x767e89, 0.9, 0.42),
    gold: paint(0xd6a647, 1, 0.35),
    copper: paint(0xc9793f, 1, 0.3),
    cable: paint(0x0d0f12, 0, 0.8),
    glow: new MeshBasicMaterial({ color: accentColor }),
    ghost: new MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  }
  const ghostLine = new LineBasicMaterial({ color: accentColor, transparent: true, opacity: 0.9 })

  const add = (parent: Group, geometry: BoxGeometry, material: Material, at: Vec) => {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(...at)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const box = (parent: Group, size: Vec, material: Material, at: Vec, radius = 0) =>
    add(
      parent,
      radius ? new RoundedBoxGeometry(...size, 3, radius) : new BoxGeometry(...size),
      material,
      at
    )

  /** Un ventilador que mira a `z`+. */
  function fan(radius: number, at: Vec, blades = 9): Group {
    const group = new Group()
    const well = new Mesh(new CircleGeometry(radius, 40), mat.cable)
    const ring = new Mesh(new TorusGeometry(radius, radius * 0.07, 10, 48), mat.slot)
    ring.position.z = 0.03
    const hub = new Mesh(new CylinderGeometry(radius * 0.3, radius * 0.3, 0.07, 28), mat.black)
    hub.rotation.x = Math.PI / 2
    hub.position.z = 0.04
    group.add(well, ring, hub)
    for (let i = 0; i < blades; i++) {
      const arm = new Group()
      const blade = new Mesh(new BoxGeometry(radius * 0.66, radius * 0.36, 0.012), mat.blade)
      blade.position.x = radius * 0.6
      blade.rotation.set(0.5, 0, 0.35)
      arm.add(blade)
      arm.position.z = 0.03
      arm.rotation.z = (i / blades) * Math.PI * 2
      group.add(arm)
    }
    group.position.set(...at)
    return group
  }

  /** El modelo impreso sobre la pieza. */
  function print(
    parent: Group,
    text: string,
    size: readonly [number, number],
    at: Vec,
    look: { ink: string; paper?: string; rotate?: Vec }
  ) {
    if (!text) return
    const [width, height] = size
    const board = document.createElement('canvas')
    board.height = 128
    board.width = Math.round((128 * width) / height)
    const pen = board.getContext('2d')!
    if (look.paper) {
      pen.fillStyle = look.paper
      pen.fillRect(0, 0, board.width, board.height)
    }
    pen.fillStyle = look.ink
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    let px = 84
    do pen.font = `700 ${px}px system-ui, sans-serif`
    while (pen.measureText(text).width > board.width * 0.9 && (px -= 4) > 20)
    pen.fillText(text, board.width / 2, board.height / 2 + px * 0.04)
    const map = new CanvasTexture(board)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 8
    const material = new MeshStandardMaterial({ map, transparent: true, roughness: 0.6 })
    material.userData.own = true
    const label = new Mesh(new PlaneGeometry(width, height), material)
    label.position.set(...at)
    if (look.rotate) label.rotation.set(...look.rotate)
    parent.add(label)
  }

  const cable = (parent: Group, points: Vec[], radius: number) => {
    const curve = new CatmullRomCurve3(points.map(point => new Vector3(...point)))
    const tube = new Mesh(new TubeGeometry(curve, 40, radius, 8), mat.cable)
    tube.castShadow = true
    parent.add(tube)
  }

  const shapes: Record<PcRole, (group: Group, piece: PcTowerPiece, all: PcTowerPieces) => void> = {
    case(group) {
      box(group, [4.3, 4.6, 0.06], mat.tray, [0, 0, -0.2])
      // Pasacables y bandeja de la fuente.
      for (const y of [1.2, 0.1]) box(group, [0.16, 0.8, 0.03], mat.cable, [0.92, y, -0.16], 0.01)
      box(group, [4.3, 0.07, 2.1], mat.shell, [0, 2.3, 0.85], 0.03)
      box(group, [4.3, 0.07, 2.1], mat.shell, [0, -2.3, 0.85], 0.03)
      box(group, [0.05, 4.6, 2.1], mat.shell, [-2.13, 0, 0.85])
      box(group, [0.12, 4.66, 2.14], mat.shell, [2.16, 0, 0.85], 0.05)
      for (const y of [1.45, 0.1]) {
        const front = fan(0.6, [2.08, y, 0.85])
        front.rotation.y = -Math.PI / 2
        const outside = fan(0.6, [2.23, y, 0.85])
        outside.rotation.y = Math.PI / 2
        group.add(front, outside)
      }
      const back = fan(0.52, [-2.09, 1.45, 0.8])
      back.rotation.y = Math.PI / 2
      group.add(back)
      box(group, [0.02, 0.05, 0.9], mat.glow, [2.23, 2.08, 0.85])
      for (const x of [-1.6, 1.6])
        for (const z of [0.1, 1.6]) box(group, [0.5, 0.1, 0.25], mat.black, [x, -2.38, z], 0.03)
    },
    motherboard(group, piece) {
      box(group, [2.44, 2.7, 0.05], mat.pcb, [-0.78, 0.72, -0.1])
      // Pistas, disipadores de la alimentación, zócalo, ranuras y chipset.
      for (let i = 0; i < 7; i++)
        box(group, [1.5 - i * 0.12, 0.012, 0.004], mat.gold, [-0.55, 0.02 - i * 0.05, -0.072])
      box(group, [0.34, 1, 0.26], mat.dim, [-1.52, 1.12, 0.05], 0.04)
      box(group, [1, 0.28, 0.24], mat.dim, [-0.75, 1.88, 0.04], 0.04)
      box(group, [0.34, 1.35, 0.42], mat.black, [-1.84, 1.2, 0.13], 0.03)
      box(group, [0.62, 0.62, 0.07], mat.slot, [SOCKET.x, SOCKET.y, -0.04], 0.02)
      box(group, [0.5, 0.5, 0.02], mat.gold, [SOCKET.x, SOCKET.y, -0.005])
      for (let i = 0; i < 4; i++)
        box(group, [0.07, 1.4, 0.1], mat.slot, [-0.08 + i * 0.13, 1.1, -0.03], 0.01)
      box(group, [1.05, 0.09, 0.12], mat.steel, [-1.1, 0.12, -0.02], 0.02)
      box(group, [1.05, 0.09, 0.12], mat.slot, [-1.1, -0.42, -0.02], 0.02)
      box(group, [0.55, 0.5, 0.1], mat.dim, [0.08, -0.32, -0.03], 0.04)
      box(group, [0.12, 0.55, 0.14], mat.black, [0.39, 0.55, 0], 0.01)
      print(group, piece.text, [0.94, 0.2], [-0.75, 1.88, 0.162], { ink: '#0f1216' })
    },
    cpu(group, piece) {
      box(group, [0.46, 0.46, 0.03], mat.pcb, [SOCKET.x, SOCKET.y, 0.02])
      box(group, [0.4, 0.4, 0.05], mat.steel, [SOCKET.x, SOCKET.y, 0.05], 0.02)
      print(group, piece.text, [0.37, 0.12], [SOCKET.x, SOCKET.y, 0.078], { ink: '#23262b' })
    },
    cooler(group, piece) {
      const { x, y } = SOCKET
      if (piece.shape === 'chico') {
        const sink = new Mesh(new CylinderGeometry(0.44, 0.4, 0.34, 40), mat.steel)
        sink.rotation.x = Math.PI / 2
        sink.position.set(x, y, 0.27)
        sink.castShadow = true
        group.add(sink, fan(0.44, [x, y, 0.47], 7))
        return
      }
      if (piece.shape === 'liquida') {
        const pump = new Mesh(new CylinderGeometry(0.33, 0.33, 0.3, 40), mat.black)
        pump.rotation.x = Math.PI / 2
        pump.position.set(x, y, 0.24)
        const halo = new Mesh(new TorusGeometry(0.27, 0.018, 8, 48), mat.glow)
        halo.position.set(x, y, 0.4)
        group.add(pump, halo)
        box(group, [2.9, 0.26, 1.2], mat.black, [0.1, 2.1, 0.85], 0.03)
        for (const at of [-0.86, 0.1, 1.06]) {
          const top = fan(0.44, [at, 1.96, 0.85])
          top.rotation.x = Math.PI / 2
          group.add(top)
        }
        for (const offset of [-0.09, 0.09])
          cable(
            group,
            [
              [x + 0.28, y + offset, 0.28],
              [x + 1.1, y + 0.1 + offset, 0.7],
              [1.5, 1.6 + offset, 0.85],
              [1.35, 2.02, 0.85 + offset],
            ],
            0.055
          )
        return
      }
      const towers = piece.shape === 'doble' ? [-0.3, 0.38] : [0]
      for (const at of towers) {
        for (let i = 0; i < 16; i++)
          box(group, [0.4, 1.16, 0.014], mat.steel, [x + at, y, 0.34 + i * 0.07])
        box(group, [0.42, 1.18, 0.03], mat.black, [x + at, y, 1.44], 0.01)
        for (const pipe of [-0.36, -0.12, 0.12, 0.36]) {
          const tube = new Mesh(new CylinderGeometry(0.035, 0.035, 1.36, 14), mat.copper)
          tube.rotation.x = Math.PI / 2
          tube.position.set(x + at, y + pipe, 0.8)
          group.add(tube)
        }
      }
      box(group, [0.5, 0.5, 0.12], mat.copper, [x, y, 0.14], 0.02)
      const blow = x + towers.at(-1)! + 0.34
      box(group, [0.22, 1.14, 1.14], mat.black, [blow, y, 0.86], 0.05)
      const front = fan(0.5, [blow + 0.12, y, 0.86])
      front.rotation.y = Math.PI / 2
      group.add(front)
    },
    ram(group, piece) {
      const slots = piece.count === 2 ? [1, 3] : [1]
      for (const index of slots) {
        const x = -0.08 + index * 0.13
        box(group, [0.045, 1.32, 0.36], mat.black, [x, 1.1, 0.18], 0.015)
        box(group, [0.05, 1.32, 0.05], mat.glow, [x, 1.1, 0.38], 0.012)
        print(group, piece.text, [1.1, 0.2], [x + 0.026, 1.1, 0.2], {
          ink: '#e8ebef',
          rotate: [Math.PI / 2, Math.PI / 2, 0],
        })
      }
    },
    gpu(group, piece) {
      const length = piece.shape === 'corta' ? 1.75 : 2.75
      const x = -1.98 + length / 2
      box(group, [length, 0.42, 1.18], mat.black, [x, -0.02, 0.66], 0.07)
      box(group, [length - 0.04, 0.03, 1.12], mat.dim, [x, 0.215, 0.66], 0.01)
      box(group, [length * 0.5, 0.035, 0.012], mat.glow, [x - length * 0.18, -0.17, 1.254])
      box(group, [0.03, 0.62, 1.2], mat.steel, [-2.02, -0.02, 0.62])
      box(group, [0.9, 0.05, 0.12], mat.gold, [-1.1, 0.1, 0.02])
      box(group, [0.36, 0.14, 0.14], mat.slot, [x + length * 0.32, 0.12, 1.2], 0.01)
      print(
        group,
        piece.text,
        [Math.min(1.5, length * 0.7), 0.24],
        [x - length * 0.1, 0.03, 1.256],
        {
          ink: '#f4f6f8',
        }
      )
      const fans = piece.shape === 'corta' ? [0] : [-0.88, 0, 0.88]
      for (const at of fans) {
        const under = fan(0.4, [x + at, -0.24, 0.66])
        under.rotation.x = Math.PI / 2
        group.add(under)
      }
    },
    storage(group, piece) {
      if (piece.shape === 'm2') {
        box(group, [0.84, 0.23, 0.03], mat.black, [-0.95, 0.42, -0.02])
        box(group, [0.86, 0.25, 0.05], mat.dim, [-0.95, 0.42, 0.02], 0.01)
        print(group, piece.text, [0.78, 0.17], [-0.95, 0.42, 0.047], {
          ink: '#0f1216',
          paper: '#e9edf2',
        })
        return
      }
      box(group, [0.72, 1.02, 0.16], mat.dim, [1.42, -1.28, 0], 0.03)
      print(group, piece.text, [0.6, 0.24], [1.42, -1.2, 0.083], {
        ink: '#0f1216',
        paper: '#e9edf2',
      })
    },
    psu(group, piece, all) {
      box(group, [1.5, 0.86, 1.5], mat.black, [-1.34, -1.82, 0.62], 0.05)
      box(group, [1.1, 0.5, 0.01], mat.shell, [-1.34, -1.82, 1.37])
      print(group, piece.text, [1, 0.32], [-1.34, -1.82, 1.38], { ink: '#f4f6f8' })
      const top = fan(0.56, [-1.34, -1.38, 0.62])
      top.rotation.x = -Math.PI / 2
      group.add(top)
      if (all.motherboard.state === 'placed')
        cable(
          group,
          [
            [-0.6, -1.7, 0.3],
            [0.3, -1.75, 0.2],
            [0.95, -0.7, 0.02],
            [0.9, 0.45, 0.05],
            [0.42, 0.55, 0.12],
          ],
          0.075
        )
      if (all.gpu.state === 'placed') {
        const end = all.gpu.shape === 'corta' ? -0.55 : 0.28
        cable(
          group,
          [
            [-0.6, -1.85, 0.8],
            [0.6, -1.7, 1],
            [end + 0.75, -0.6, 1.3],
            [end + 0.35, 0.2, 1.34],
            [end, 0.14, 1.24],
          ],
          0.05
        )
      }
    },
  }

  return {
    /** Null: no hay nada que dibujar en ese lugar. */
    build(role: PcRole, piece: PcTowerPiece, all: PcTowerPieces): Group | null {
      const bundled = role === 'cooler' && piece.state === 'unneeded' && all.cpu.state === 'placed'
      if (piece.state === 'unneeded' && !bundled) return null
      const group = new Group()
      shapes[role](group, piece, all)
      if (piece.state === 'missing') haunt(group, mat.ghost, ghostLine)
      return group
    },
    recolor(accent: Color) {
      for (const material of [mat.glow, mat.ghost, ghostLine]) material.color.copy(accent)
    },
    dispose() {
      for (const material of [...Object.values(mat), ghostLine]) material.dispose()
    },
  }
}

/** Una pieza que falta: su lugar, en transparente y con el contorno de sus cuerpos. */
function haunt(group: Group, ghost: Material, line: LineBasicMaterial) {
  const meshes: Mesh[] = []
  group.traverse(node => {
    if (node instanceof Mesh) meshes.push(node)
  })
  for (const mesh of meshes) {
    const material = mesh.material as MeshStandardMaterial
    // Lo impreso, los cables y las aspas no se dibujan: con su contorno sólo ensucian.
    if (material.userData.own || !(mesh.geometry instanceof BoxGeometry) || mesh.parent !== group) {
      if (material.userData.own) {
        material.map?.dispose()
        material.dispose()
      }
      mesh.geometry.dispose()
      mesh.removeFromParent()
      continue
    }
    mesh.material = ghost
    mesh.castShadow = mesh.receiveShadow = false
    mesh.geometry.computeBoundingBox()
    const size = mesh.geometry.boundingBox!.getSize(new Vector3())
    // Los cantos redondeados no tienen aristas: el contorno es el de su caja.
    const body = new BoxGeometry(size.x, size.y, size.z)
    mesh.add(new LineSegments(new EdgesGeometry(body), line))
    body.dispose()
  }
}
