import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { INITIAL_SEED } from '@/mock/seedData'

const STATUS_HEX = {
  kritis: 0xb91c1c,
  waspada: 0xb45309,
  aman: 0x0f766e,
  surplus: 0x0f766e,
}

const ELECTRIC_BLUE = 0x002cf3

/**
 * Spatial coordinates anchoring the 4 Semarang Puskesmas complexes
 * in relative compass geometry (West Ngaliyan, South Banyumanik,
 * East-Central Gayamsari, North-East Tlogosari).
 */
const FACILITY_COORDS = {
  2: { x: 2.0, z: -1.1 }, // Tlogosari (NE)
  3: { x: -0.25, z: 1.85 }, // Banyumanik (S)
  4: { x: 0.8, z: -0.15 }, // Gayamsari (E-Center)
  5: { x: -2.0, z: 0.35 }, // Ngaliyan (W)
}

function detectWebGLSupport() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  try {
    const testCanvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (testCanvas.getContext('webgl2') ||
          testCanvas.getContext('webgl') ||
          testCanvas.getContext('experimental-webgl')),
    )
  } catch {
    return false
  }
}

function disposeObjectTree(root) {
  const geometries = new Set()
  const materials = new Set()
  root.traverse((obj) => {
    if (obj.geometry) geometries.add(obj.geometry)
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((mat) => mat && materials.add(mat))
      } else {
        materials.add(obj.material)
      }
    }
  })
  geometries.forEach((geo) => geo.dispose())
  materials.forEach((mat) => mat.dispose())
}

function buildLightRoadway(start, end, roadMat, laneMat, worldGroup) {
  const dx = end.x - start.x
  const dz = end.z - start.z
  const length = Math.hypot(dx, dz)
  if (length < 0.1) return
  const angle = Math.atan2(dx, dz)

  const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.01, length), roadMat)
  roadMesh.position.set((start.x + end.x) / 2, 0.005, (start.z + end.z) / 2)
  roadMesh.rotation.y = angle
  roadMesh.receiveShadow = true
  worldGroup.add(roadMesh)

  const laneMesh = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.012, length * 0.92), laneMat)
  laneMesh.position.set((start.x + end.x) / 2, 0.007, (start.z + end.z) / 2)
  laneMesh.rotation.y = angle
  worldGroup.add(laneMesh)
}

export default function SemarangNetwork3D({
  facilities = [],
  selectedNodeId,
  onSelectNode,
  fallback = null,
}) {
  const containerRef = useRef(null)
  const selectedIdRef = useRef(selectedNodeId)
  const onSelectRef = useRef(onSelectNode)
  const [webglUnavailable, setWebglUnavailable] = useState(() => !detectWebGLSupport())
  const [isCanvasReady, setIsCanvasReady] = useState(false)

  useEffect(() => {
    selectedIdRef.current = selectedNodeId
  }, [selectedNodeId])

  useEffect(() => {
    onSelectRef.current = onSelectNode
  }, [onSelectNode])

  useEffect(() => {
    if (webglUnavailable) return undefined
    const container = containerRef.current
    if (!container) return undefined

    let renderer = null
    let scene = null
    let rafId = null
    let fallbackRafId = null
    let readyRafId = null
    let resizeObserver = null
    let intersectionObserver = null
    let isDisposed = false

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'default',
      })
    } catch {
      fallbackRafId = window.requestAnimationFrame(() => {
        if (!isDisposed) {
          setWebglUnavailable(true)
        }
      })
      return () => {
        isDisposed = true
        if (fallbackRafId !== null) {
          window.cancelAnimationFrame(fallbackRafId)
        }
      }
    }

    const canvas = renderer.domElement
    canvas.style.position = 'absolute'
    canvas.style.inset = '0'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.style.display = 'block'
    canvas.style.touchAction = 'pan-y'
    canvas.setAttribute('role', 'img')
    canvas.setAttribute(
      'aria-label',
      'Model studio 3D empat simpul Puskesmas Semarang dan jalur distribusi aktif',
    )

    renderer.setClearColor(0x000000, 0)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    container.innerHTML = ''
    container.appendChild(canvas)

    scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0xfdfefe, 0.024)

    const camera = new THREE.PerspectiveCamera(38, 1.6, 0.1, 45)
    camera.position.set(0.15, 4.9, 6.3)

    // Luminous Light Studio Lighting: Soft Skylight + Architectural Key + Cool Fill
    const ambient = new THREE.AmbientLight(0xffffff, 0.72)
    scene.add(ambient)

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe4e9fa, 1.15)
    scene.add(hemiLight)

    const sunLight = new THREE.DirectionalLight(0xffffff, 1.38)
    sunLight.position.set(5.5, 9.5, 5.2)
    sunLight.castShadow = true
    sunLight.shadow.mapSize.set(512, 512)
    sunLight.shadow.camera.near = 1
    sunLight.shadow.camera.far = 22
    sunLight.shadow.camera.left = -4.8
    sunLight.shadow.camera.right = 4.8
    sunLight.shadow.camera.top = 4.8
    sunLight.shadow.camera.bottom = -4.8
    sunLight.shadow.bias = -0.0005
    scene.add(sunLight)

    const skyFill = new THREE.DirectionalLight(0xc7d7fe, 0.72)
    skyFill.position.set(-5.2, 4.6, -4.4)
    scene.add(skyFill)

    const civicRim = new THREE.DirectionalLight(0x002cf3, 0.28)
    civicRim.position.set(0.4, 3.0, -5.8)
    scene.add(civicRim)

    const worldGroup = new THREE.Group()
    scene.add(worldGroup)

    // Seamless Ground Shadow Catcher Plane (Melts Directly Into #FDFEFE Canvas)
    const shadowCatcher = new THREE.Mesh(
      new THREE.CircleGeometry(7.2, 64),
      new THREE.ShadowMaterial({ opacity: 0.12 }),
    )
    shadowCatcher.rotation.x = -Math.PI / 2
    shadowCatcher.position.y = 0
    shadowCatcher.receiveShadow = true
    worldGroup.add(shadowCatcher)

    const contourRadii = [
      { inner: 1.48, outer: 1.5, color: 0xa6b3d5, opacity: 0.34 },
      { inner: 2.48, outer: 2.502, color: 0x002cf3, opacity: 0.14 },
      { inner: 3.45, outer: 3.475, color: 0xa6b3d5, opacity: 0.24 },
    ]
    contourRadii.forEach(({ inner, outer, color, opacity }) => {
      const cGeo = new THREE.RingGeometry(inner, outer, 64)
      const cMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
      })
      const cMesh = new THREE.Mesh(cGeo, cMat)
      cMesh.rotation.x = -Math.PI / 2
      cMesh.position.y = 0.004
      worldGroup.add(cMesh)
    })

    const grid = new THREE.GridHelper(7.4, 14, 0xd7e0f7, 0xedf1fc)
    grid.position.y = 0.003
    if (Array.isArray(grid.material)) {
      grid.material.forEach((m) => {
        m.transparent = true
        m.opacity = 0.55
      })
    } else {
      grid.material.transparent = true
      grid.material.opacity = 0.55
    }
    worldGroup.add(grid)

    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xe8edf9,
      roughness: 0.85,
      metalness: 0.04,
    })
    const laneMat = new THREE.MeshBasicMaterial({
      color: ELECTRIC_BLUE,
      transparent: true,
      opacity: 0.26,
    })

    const hub = { x: -0.06, z: 0.22 }
    Object.values(FACILITY_COORDS).forEach((coord) => {
      buildLightRoadway(hub, coord, roadMat, laneMat, worldGroup)
    })
    buildLightRoadway(FACILITY_COORDS[4], FACILITY_COORDS[2], roadMat, laneMat, worldGroup)
    buildLightRoadway(FACILITY_COORDS[5], FACILITY_COORDS[3], roadMat, laneMat, worldGroup)

    // Shared Architectural Materials for Modern White-and-Glass Pavilions
    const glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xe0edff,
      roughness: 0.12,
      metalness: 0.08,
      transparent: true,
      opacity: 0.64,
      clearcoat: 0.88,
      clearcoatRoughness: 0.12,
    })
    const coreMaterial = new THREE.MeshStandardMaterial({
      color: 0x35449f,
      roughness: 0.46,
      metalness: 0.16,
      emissive: 0x002cf3,
      emissiveIntensity: 0.12,
    })
    const terraceMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7ff,
      roughness: 0.66,
      metalness: 0.05,
    })
    const stepMat = new THREE.MeshStandardMaterial({
      color: 0xe4e9fa,
      roughness: 0.72,
      metalness: 0.04,
    })
    const mullionMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.3,
      metalness: 0.12,
    })
    const parapetMat = new THREE.MeshStandardMaterial({
      color: 0x06076a,
      roughness: 0.48,
      metalness: 0.22,
    })

    const nodeEntries = []
    const hitMeshes = []
    const posById = {}

    facilities.forEach((fac, idx) => {
      const coord = FACILITY_COORDS[fac.id] || {
        x: Math.cos((idx * Math.PI) / 2) * 1.85,
        z: Math.sin((idx * Math.PI) / 2) * 1.65,
      }
      posById[fac.id] = coord

      const nodeGroup = new THREE.Group()
      nodeGroup.position.set(coord.x, 0, coord.z)
      worldGroup.add(nodeGroup)

      const statusColor = STATUS_HEX[fac.overallStatus] ?? STATUS_HEX.aman
      const doiHeight = Math.max(0.56, Math.min(1.34, 0.52 + (fac.lowestDoi || 4) * 0.017))
      const podiumBaseY = 0.13

      const terrace = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.072, 1.1), terraceMat)
      terrace.position.y = 0.036
      terrace.receiveShadow = true
      terrace.castShadow = true
      nodeGroup.add(terrace)

      const stepSlab = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.052, 0.9), stepMat)
      stepSlab.position.y = 0.1
      stepSlab.receiveShadow = true
      stepSlab.castShadow = true
      nodeGroup.add(stepSlab)

      // Civic Blue Active Selection Halo Ring + Status Aura Disc
      const ringGeo = new THREE.RingGeometry(0.68, 0.74, 48)
      const ringMat = new THREE.MeshBasicMaterial({
        color: ELECTRIC_BLUE,
        transparent: true,
        opacity: fac.id === selectedIdRef.current ? 0.86 : 0.16,
        side: THREE.DoubleSide,
      })
      const activeRing = new THREE.Mesh(ringGeo, ringMat)
      activeRing.rotation.x = -Math.PI / 2
      activeRing.position.y = 0.012
      nodeGroup.add(activeRing)

      const haloFillGeo = new THREE.RingGeometry(0.54, 0.68, 48)
      const haloFillMat = new THREE.MeshBasicMaterial({
        color: statusColor,
        transparent: true,
        opacity: fac.id === selectedIdRef.current ? 0.2 : 0.06,
        side: THREE.DoubleSide,
      })
      const haloFill = new THREE.Mesh(haloFillGeo, haloFillMat)
      haloFill.rotation.x = -Math.PI / 2
      haloFill.position.y = 0.01
      nodeGroup.add(haloFill)

      const buildingGroup = new THREE.Group()
      nodeGroup.add(buildingGroup)

      const coreMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, Math.max(0.32, doiHeight - 0.04), 0.38),
        coreMaterial,
      )
      coreMesh.position.set(-0.1, podiumBaseY + (doiHeight - 0.04) / 2, -0.02)
      buildingGroup.add(coreMesh)

      const glassTower = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, doiHeight, 0.54),
        glassMaterial,
      )
      glassTower.position.set(-0.1, podiumBaseY + doiHeight / 2, -0.02)
      glassTower.castShadow = true
      glassTower.receiveShadow = true
      buildingGroup.add(glassTower)

      const floorLevels = Math.max(2, Math.round(doiHeight * 3.1))
      for (let lvl = 1; lvl < floorLevels; lvl += 1) {
        const yLevel = podiumBaseY + (doiHeight * lvl) / floorLevels
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.665, 0.022, 0.565), mullionMat)
        mullion.position.set(-0.1, yLevel, -0.02)
        buildingGroup.add(mullion)
      }

      const wingHeight = doiHeight * 0.54
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.4, wingHeight, 0.44), terraceMat)
      wing.position.set(0.24, podiumBaseY + wingHeight / 2, 0.08)
      wing.castShadow = true
      wing.receiveShadow = true
      buildingGroup.add(wing)

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.026, 0.24), stepMat)
      canopy.position.set(0.08, podiumBaseY + 0.22, 0.28)
      canopy.castShadow = true
      buildingGroup.add(canopy)

      const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.052, 0.58), parapetMat)
      parapet.position.set(-0.1, podiumBaseY + doiHeight + 0.026, -0.02)
      parapet.castShadow = true
      buildingGroup.add(parapet)

      const emissiveStripMat = new THREE.MeshStandardMaterial({
        color: statusColor,
        roughness: 0.26,
        metalness: 0.1,
        emissive: statusColor,
        emissiveIntensity: fac.id === selectedIdRef.current ? 0.55 : 0.22,
      })

      const corniceStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.695, 0.036, 0.595),
        emissiveStripMat,
      )
      corniceStrip.position.set(-0.1, podiumBaseY + doiHeight - 0.018, -0.02)
      buildingGroup.add(corniceStrip)

      const verticalBlade = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, doiHeight * 0.8, 0.032),
        emissiveStripMat,
      )
      verticalBlade.position.set(0.225, podiumBaseY + doiHeight * 0.44, 0.255)
      buildingGroup.add(verticalBlade)

      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.32, 1.65, 1.32),
        new THREE.MeshBasicMaterial({ visible: false }),
      )
      hitMesh.position.y = 0.78
      hitMesh.userData = { facilityId: fac.id }
      nodeGroup.add(hitMesh)
      hitMeshes.push(hitMesh)

      nodeEntries.push({
        id: fac.id,
        coord,
        buildingGroup,
        activeRing,
        ringMat,
        haloFill,
        haloFillMat,
        emissiveStripMat,
      })
    })

    // Curved Transfer Trajectories + Luminous Blue/Teal Pulses from INITIAL_SEED
    const arcRunners = []
    const runnerCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff })

    INITIAL_SEED.redistributionRequests.forEach((req, idx) => {
      const from = posById[req.donor_facility_id]
      const to = posById[req.receiver_facility_id]
      if (!from || !to) return

      const start = new THREE.Vector3(from.x, 0.46, from.z)
      const end = new THREE.Vector3(to.x, 0.46, to.z)
      const q1 = new THREE.Vector3()
        .lerpVectors(start, end, 0.28)
        .add(new THREE.Vector3(0, 0.84 + idx * 0.14, 0))
      const apex = new THREE.Vector3()
        .lerpVectors(start, end, 0.5)
        .add(new THREE.Vector3(0, 1.22 + idx * 0.18, 0))
      const q3 = new THREE.Vector3()
        .lerpVectors(start, end, 0.72)
        .add(new THREE.Vector3(0, 0.84 + idx * 0.14, 0))

      const curve = new THREE.CatmullRomCurve3([start, q1, apex, q3, end])
      const tubeGeo = new THREE.TubeGeometry(curve, 44, 0.018, 8, false)
      const arcColor = req.status === 'completed' ? 0x0f766e : ELECTRIC_BLUE
      const tubeMat = new THREE.MeshBasicMaterial({
        color: arcColor,
        transparent: true,
        opacity: 0.46,
      })
      worldGroup.add(new THREE.Mesh(tubeGeo, tubeMat))

      const haloMat = new THREE.MeshBasicMaterial({
        color: arcColor,
        transparent: true,
        opacity: 0.42,
      })
      const coreGeo = new THREE.SphereGeometry(0.036, 12, 12)
      const haloGeo = new THREE.SphereGeometry(0.072, 12, 12)

      for (let p = 0; p < 3; p += 1) {
        const pulseGroup = new THREE.Group()
        pulseGroup.add(new THREE.Mesh(coreGeo, runnerCoreMat))
        pulseGroup.add(new THREE.Mesh(haloGeo, haloMat))
        worldGroup.add(pulseGroup)

        arcRunners.push({
          curve,
          pulseGroup,
          speed: req.status === 'completed' ? 0.18 : 0.26,
          offset: idx * 0.37 + p * 0.333,
        })
      }
    })

    // Responsive Camera Aspect & Safe Sizing via ResizeObserver
    let width = container.clientWidth || 320
    let height = container.clientHeight || 280
    let isMobileLayout = window.innerWidth < 768

    function applySize(nextW, nextH) {
      if (isDisposed || nextW <= 0 || nextH <= 0) return
      width = nextW
      height = nextH
      isMobileLayout = window.innerWidth < 768
      const maxDpr = isMobileLayout ? 1.5 : 1.75
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr)
      renderer.setPixelRatio(dpr)
      renderer.setSize(nextW, nextH, false)

      camera.fov = nextW < 480 ? 45 : 38
      camera.aspect = nextW / nextH
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
    }

    applySize(width, height)

    resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const cr = entry.contentRect
        if (cr.width > 0 && cr.height > 0) {
          applySize(cr.width, cr.height)
        }
      }
    })
    resizeObserver.observe(container)

    // Pointer hover parallax (desktop) + tap selection raycasting (desktop & mobile)
    const raycaster = new THREE.Raycaster()
    const pointerNdc = new THREE.Vector2()
    const hoverTarget = { x: 0, y: 0 }
    let pointerDownPos = null

    function updateRayPointer(clientX, clientY) {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return false
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1
      return true
    }

    function handlePointerMove(event) {
      if (event.pointerType !== 'mouse') return
      if (!updateRayPointer(event.clientX, event.clientY)) return
      hoverTarget.x = pointerNdc.x * 0.42
      hoverTarget.y = pointerNdc.y * 0.22

      raycaster.setFromCamera(pointerNdc, camera)
      const hits = raycaster.intersectObjects(hitMeshes, false)
      canvas.style.cursor = hits.length > 0 ? 'pointer' : 'default'
    }

    function handlePointerLeave() {
      hoverTarget.x = 0
      hoverTarget.y = 0
      canvas.style.cursor = 'default'
    }

    function handlePointerDown(event) {
      pointerDownPos = { x: event.clientX, y: event.clientY }
    }

    function handlePointerUp(event) {
      if (!pointerDownPos) return
      const dx = event.clientX - pointerDownPos.x
      const dy = event.clientY - pointerDownPos.y
      pointerDownPos = null
      if (Math.hypot(dx, dy) > 8) return
      if (!updateRayPointer(event.clientX, event.clientY)) return

      raycaster.setFromCamera(pointerNdc, camera)
      const hits = raycaster.intersectObjects(hitMeshes, false)
      const hitId = hits[0]?.object?.userData?.facilityId
      if (hitId && typeof onSelectRef.current === 'function') {
        onSelectRef.current(hitId)
      }
    }

    canvas.addEventListener('pointermove', handlePointerMove)
    canvas.addEventListener('pointerleave', handlePointerLeave)
    canvas.addEventListener('pointerdown', handlePointerDown)
    canvas.addEventListener('pointerup', handlePointerUp)

    let isInView = true
    let isDocHidden = document.hidden
    let lastTime = performance.now()
    let elapsed = 0
    const currentLookAt = new THREE.Vector3(0, 0.36, 0)
    const desiredLookAt = new THREE.Vector3(0, 0.36, 0)
    const currentCamPos = new THREE.Vector3(0.15, 4.9, 6.3)
    const desiredCamPos = new THREE.Vector3(0.15, 4.9, 6.3)

    function renderFrame(dt) {
      elapsed += dt
      const damp = 1 - Math.exp(-8.5 * dt)
      const activeId = selectedIdRef.current
      const activeCoord = posById[activeId] || { x: 0, z: 0 }

      const distFactor = width < 480 ? 1.24 : isMobileLayout ? 1.08 : 1.0
      const autoDriftX = isMobileLayout
        ? Math.sin(elapsed * 0.42) * 0.3
        : Math.sin(elapsed * 0.25) * 0.15

      desiredLookAt.set(activeCoord.x * 0.22, 0.36, activeCoord.z * 0.22)
      desiredCamPos.set(
        activeCoord.x * 0.24 + (isMobileLayout ? autoDriftX : hoverTarget.x + autoDriftX),
        (4.9 + (isMobileLayout ? 0.22 : -hoverTarget.y * 0.5)) * distFactor,
        (6.2 + activeCoord.z * 0.22) * distFactor,
      )

      currentLookAt.lerp(desiredLookAt, damp)
      currentCamPos.lerp(desiredCamPos, damp)
      camera.position.copy(currentCamPos)
      camera.lookAt(currentLookAt)

      const haloPulse = 1 + Math.sin(elapsed * 2.4) * 0.06

      nodeEntries.forEach((node) => {
        const isSelected = node.id === activeId
        const targetLift = isSelected ? 0.08 : 0
        node.buildingGroup.position.y = THREE.MathUtils.lerp(
          node.buildingGroup.position.y,
          targetLift,
          damp,
        )

        const targetRingScale = isSelected ? 1.12 * haloPulse : 0.94
        const nextScale = THREE.MathUtils.lerp(node.activeRing.scale.x, targetRingScale, damp)
        node.activeRing.scale.set(nextScale, nextScale, 1)
        node.haloFill.scale.set(nextScale, nextScale, 1)

        node.ringMat.opacity = THREE.MathUtils.lerp(
          node.ringMat.opacity,
          isSelected ? 0.86 : 0.14,
          damp,
        )
        node.haloFillMat.opacity = THREE.MathUtils.lerp(
          node.haloFillMat.opacity,
          isSelected ? 0.2 : 0.06,
          damp,
        )
        node.emissiveStripMat.emissiveIntensity = THREE.MathUtils.lerp(
          node.emissiveStripMat.emissiveIntensity,
          isSelected ? 0.6 : 0.22,
          damp,
        )
      })

      arcRunners.forEach((item) => {
        const t = (elapsed * item.speed + item.offset) % 1
        item.curve.getPointAt(t, item.pulseGroup.position)
      })

      renderer.render(scene, camera)
    }

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
    }

    function tick(now) {
      if (isDisposed || !isInView || isDocHidden) {
        rafId = null
        return
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now
      renderFrame(dt)
      rafId = requestAnimationFrame(tick)
    }

    function syncLoop() {
      if (isDisposed) return
      if (isInView && !isDocHidden) {
        if (rafId === null) {
          lastTime = performance.now()
          rafId = requestAnimationFrame(tick)
        }
      } else {
        stopLoop()
      }
    }

    // Immediate first draw so the studio stage never paints blank, then fade canvas in smoothly
    renderFrame(0.016)
    readyRafId = window.requestAnimationFrame(() => {
      if (!isDisposed) setIsCanvasReady(true)
    })
    syncLoop()

    intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        isInView = entry.isIntersecting
        syncLoop()
      },
      { threshold: 0.05 },
    )
    intersectionObserver.observe(container)

    function handleVisibilityChange() {
      isDocHidden = document.hidden
      syncLoop()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      isDisposed = true
      stopLoop()
      if (fallbackRafId !== null) window.cancelAnimationFrame(fallbackRafId)
      if (readyRafId !== null) window.cancelAnimationFrame(readyRafId)
      resizeObserver?.disconnect()
      intersectionObserver?.disconnect()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      canvas.removeEventListener('pointermove', handlePointerMove)
      canvas.removeEventListener('pointerleave', handlePointerLeave)
      canvas.removeEventListener('pointerdown', handlePointerDown)
      canvas.removeEventListener('pointerup', handlePointerUp)
      if (scene) disposeObjectTree(scene)
      renderer?.dispose()
      if (canvas.parentNode === container) {
        container.removeChild(canvas)
      }
    }
  }, [facilities, webglUnavailable])

  if (webglUnavailable) {
    return fallback
  }

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 overflow-hidden transition-opacity duration-300 ease-out ${
        isCanvasReady ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ touchAction: 'pan-y' }}
    />
  )
}
