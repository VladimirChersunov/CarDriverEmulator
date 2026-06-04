import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import './App.css'

function App() {
  const sceneHostRef = useRef(null)
  const [sceneStatus, setSceneStatus] = useState('Loading Corvette C7 model...')

  useEffect(() => {
    document.title = 'CarDriverEmulator'

    const host = sceneHostRef.current

    if (!host) {
      return undefined
    }

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x09111f)
    scene.fog = new THREE.Fog(0x09111f, 18, 140)

    const laneWidth = 3.2
    const roadWidth = laneWidth * 4
    const shoulderWidth = 0.85
    const asphaltWidth = roadWidth + shoulderWidth * 2
    const roadHalfWidth = roadWidth / 2
    const driveLimit = roadHalfWidth - 1.3
    const segmentLength = 56
    const segmentCount = 7
    const modelFrontZ = -1
    const modelRearZ = 1

    const cameraTarget = new THREE.Vector3(0, 0.7, 0)
    const carForward = new THREE.Vector3()
    const cameraDirection = new THREE.Vector3()
    const cameraOrbit = new THREE.Spherical(9.5, 1.18, 0.78)
    const pointerState = {
      active: false,
      pointerId: null,
      lastX: 0,
      orbitAngle: 0.78,
    }
    const keyState = {
      ArrowUp: false,
      ArrowDown: false,
      ArrowLeft: false,
      ArrowRight: false,
    }
    const vehicleState = {
      speed: 0,
      steering: 0,
      heading: 0,
      position: new THREE.Vector3(0, 0, 0),
    }
    const hornState = {
      audioContext: null,
      masterGain: null,
      oscillators: [],
      active: false,
    }
    const engineState = {
      initialized: false,
      masterGain: null,
      lowpassFilter: null,
      oscillators: [],
    }
    const lightingState = {
      parkingLights: false,
      headlights: false,
    }

    const camera = new THREE.PerspectiveCamera(
      42,
      host.clientWidth / host.clientHeight,
      0.1,
      100,
    )
    camera.position.set(6.4, 3, 7.4)
    camera.lookAt(0, 1, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(host.clientWidth, host.clientHeight)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    host.appendChild(renderer.domElement)

    const ambientLight = new THREE.AmbientLight(0xd7ecff, 1.3)
    scene.add(ambientLight)

    const keyLight = new THREE.DirectionalLight(0xfff2cf, 2.2)
    keyLight.position.set(6, 8, 5)
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(0x3bb8ff, 1.4)
    rimLight.position.set(-6, 4, -8)
    scene.add(rimLight)

    const viewerFillLight = new THREE.SpotLight(0xf8f1de, 0.9, 38, 0.55, 0.5, 1)
    viewerFillLight.position.set(0, 5.5, 8)
    viewerFillLight.target.position.set(0, 0.6, 0)
    scene.add(viewerFillLight)
    scene.add(viewerFillLight.target)

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 360),
      new THREE.MeshStandardMaterial({
        color: 0x111d2d,
        metalness: 0.06,
        roughness: 0.96,
      }),
    )
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -1.32
    scene.add(ground)

    const roadMaterial = new THREE.MeshStandardMaterial({
      color: 0x1c222c,
      roughness: 0.9,
      metalness: 0.08,
    })
    const shoulderMaterial = new THREE.MeshStandardMaterial({
      color: 0x2a3039,
      roughness: 1,
    })
    const laneDashMaterial = new THREE.MeshStandardMaterial({
      color: 0xf1f3f6,
      emissive: 0x30363f,
    })
    const centerLineMaterial = new THREE.MeshStandardMaterial({
      color: 0xf6c769,
      emissive: 0x6b4300,
    })
    const curbMaterial = new THREE.MeshStandardMaterial({
      color: 0x9ba3ad,
      roughness: 0.72,
    })
    const fenceMaterial = new THREE.MeshStandardMaterial({
      color: 0x5b6674,
      metalness: 0.36,
      roughness: 0.48,
    })

    const roadGeometry = new THREE.BoxGeometry(asphaltWidth, 0.18, segmentLength)
    const shoulderGeometry = new THREE.BoxGeometry(0.8, 0.12, segmentLength)
    const dashGeometry = new THREE.BoxGeometry(0.16, 0.02, 3.2)
    const edgeLineGeometry = new THREE.BoxGeometry(0.12, 0.02, segmentLength)
    const centerLineGeometry = new THREE.BoxGeometry(0.14, 0.02, segmentLength)
    const curbGeometry = new THREE.BoxGeometry(0.42, 0.26, segmentLength)
    const fenceRailGeometry = new THREE.BoxGeometry(0.1, 0.12, segmentLength)
    const fencePostGeometry = new THREE.BoxGeometry(0.16, 1.2, 0.16)

    const roadSegments = []

    for (let index = 0; index < segmentCount; index += 1) {
      const segment = new THREE.Group()

      const road = new THREE.Mesh(roadGeometry, roadMaterial)
      road.position.y = -1.04
      segment.add(road)

      const leftShoulder = new THREE.Mesh(shoulderGeometry, shoulderMaterial)
      leftShoulder.position.set(-(asphaltWidth / 2) + 0.35, -0.97, 0)
      segment.add(leftShoulder)

      const rightShoulder = new THREE.Mesh(shoulderGeometry, shoulderMaterial)
      rightShoulder.position.set((asphaltWidth / 2) - 0.35, -0.97, 0)
      segment.add(rightShoulder)

      const leftEdgeLine = new THREE.Mesh(edgeLineGeometry, laneDashMaterial)
      leftEdgeLine.position.set(-roadHalfWidth, -0.94, 0)
      segment.add(leftEdgeLine)

      const rightEdgeLine = new THREE.Mesh(edgeLineGeometry, laneDashMaterial)
      rightEdgeLine.position.set(roadHalfWidth, -0.94, 0)
      segment.add(rightEdgeLine)

      const centerLineLeft = new THREE.Mesh(centerLineGeometry, centerLineMaterial)
      centerLineLeft.position.set(-0.18, -0.94, 0)
      segment.add(centerLineLeft)

      const centerLineRight = new THREE.Mesh(centerLineGeometry, centerLineMaterial)
      centerLineRight.position.set(0.18, -0.94, 0)
      segment.add(centerLineRight)

      for (let laneIndex = 0; laneIndex < 2; laneIndex += 1) {
        const dividerX = laneIndex === 0 ? -laneWidth : laneWidth

        for (let dashIndex = 0; dashIndex < 8; dashIndex += 1) {
          const dash = new THREE.Mesh(dashGeometry, laneDashMaterial)
          dash.position.set(dividerX, -0.94, -23 + dashIndex * 6.4)
          segment.add(dash)
        }
      }

      const leftCurb = new THREE.Mesh(curbGeometry, curbMaterial)
      leftCurb.position.set(-(asphaltWidth / 2) - 0.3, -0.82, 0)
      segment.add(leftCurb)

      const rightCurb = new THREE.Mesh(curbGeometry, curbMaterial)
      rightCurb.position.set((asphaltWidth / 2) + 0.3, -0.82, 0)
      segment.add(rightCurb)

      const leftFenceRailTop = new THREE.Mesh(fenceRailGeometry, fenceMaterial)
      leftFenceRailTop.position.set(-(asphaltWidth / 2) - 0.7, 0.32, 0)
      segment.add(leftFenceRailTop)

      const leftFenceRailBottom = new THREE.Mesh(fenceRailGeometry, fenceMaterial)
      leftFenceRailBottom.position.set(-(asphaltWidth / 2) - 0.7, -0.18, 0)
      segment.add(leftFenceRailBottom)

      const rightFenceRailTop = new THREE.Mesh(fenceRailGeometry, fenceMaterial)
      rightFenceRailTop.position.set((asphaltWidth / 2) + 0.7, 0.32, 0)
      segment.add(rightFenceRailTop)

      const rightFenceRailBottom = new THREE.Mesh(fenceRailGeometry, fenceMaterial)
      rightFenceRailBottom.position.set((asphaltWidth / 2) + 0.7, -0.18, 0)
      segment.add(rightFenceRailBottom)

      for (let postIndex = 0; postIndex < 8; postIndex += 1) {
        const postZ = -24.5 + postIndex * 7

        const leftPost = new THREE.Mesh(fencePostGeometry, fenceMaterial)
        leftPost.position.set(-(asphaltWidth / 2) - 0.7, -0.18, postZ)
        segment.add(leftPost)

        const rightPost = new THREE.Mesh(fencePostGeometry, fenceMaterial)
        rightPost.position.set((asphaltWidth / 2) + 0.7, -0.18, postZ)
        segment.add(rightPost)
      }

      scene.add(segment)
      roadSegments.push(segment)
    }

    const carRig = new THREE.Group()
    scene.add(carRig)
    const wheelNodes = []
    let wheelSpin = 0

    const headlightLeftTarget = new THREE.Object3D()
    headlightLeftTarget.position.set(-0.78, 0.18, 16 * modelFrontZ)
    carRig.add(headlightLeftTarget)

    const headlightRightTarget = new THREE.Object3D()
    headlightRightTarget.position.set(0.78, 0.18, 16 * modelFrontZ)
    carRig.add(headlightRightTarget)

    const headlightLeft = new THREE.SpotLight(0xfff4cf, 0, 54, 0.5, 0.24, 0.9)
    headlightLeft.position.set(-0.78, 0.22, 2.3 * modelFrontZ)
    headlightLeft.target = headlightLeftTarget
    carRig.add(headlightLeft)

    const headlightRight = new THREE.SpotLight(0xfff4cf, 0, 54, 0.5, 0.24, 0.9)
    headlightRight.position.set(0.78, 0.22, 2.3 * modelFrontZ)
    headlightRight.target = headlightRightTarget
    carRig.add(headlightRight)

    const frontMarkerLeft = new THREE.PointLight(0xffd68c, 0, 6, 2)
    frontMarkerLeft.position.set(-0.88, 0.18, 2.22 * modelFrontZ)
    carRig.add(frontMarkerLeft)

    const frontMarkerRight = new THREE.PointLight(0xffd68c, 0, 6, 2)
    frontMarkerRight.position.set(0.88, 0.18, 2.22 * modelFrontZ)
    carRig.add(frontMarkerRight)

    const rearMarkerLeft = new THREE.PointLight(0xff2d2d, 0, 6, 2)
    rearMarkerLeft.position.set(-0.76, 0.26, 2.12 * modelRearZ)
    carRig.add(rearMarkerLeft)

    const rearMarkerRight = new THREE.PointLight(0xff2d2d, 0, 6, 2)
    rearMarkerRight.position.set(0.76, 0.26, 2.12 * modelRearZ)
    carRig.add(rearMarkerRight)

    const loader = new GLTFLoader()
    let loadedCar = null

    loader.load(
      '/models/car/scene.gltf',
      (gltf) => {
        loadedCar = gltf.scene
        loadedCar.rotation.y = Math.PI

        const bounds = new THREE.Box3().setFromObject(loadedCar)
        const size = bounds.getSize(new THREE.Vector3())
        const maxDimension = Math.max(size.x, size.y, size.z)
        const scaleFactor = 4.8 / maxDimension

        loadedCar.scale.setScalar(scaleFactor)

        bounds.setFromObject(loadedCar)
        const center = bounds.getCenter(new THREE.Vector3())
        const min = bounds.min.clone()

        loadedCar.position.x -= center.x
        loadedCar.position.z -= center.z
        loadedCar.position.y += -0.98 - min.y

        loadedCar.traverse((child) => {
          if (/^Tire\s[A-Z]{2}$/i.test(child.name)) {
            wheelNodes.push(child)
          }

          if (child.isMesh) {
            child.castShadow = true
            child.receiveShadow = true
          }
        })

        carRig.add(loadedCar)
        setSceneStatus('Use arrow keys to drive. Drag mouse to orbit. Wheel to zoom.')
      },
      undefined,
      () => {
        setSceneStatus('Model failed to load. Check public/models/car assets.')
      },
    )

    carRig.position.y = 0.04

    const clock = new THREE.Clock()
    let frameId = 0

    const handleResize = () => {
      const { clientWidth, clientHeight } = host
      camera.aspect = clientWidth / clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(clientWidth, clientHeight)
    }

    const updateRoadSegments = () => {
      const centerIndex = Math.round(vehicleState.position.z / segmentLength)
      const segmentOffset = Math.floor(segmentCount / 2)

      roadSegments.forEach((segment, index) => {
        segment.position.z = (centerIndex + index - segmentOffset) * segmentLength
      })
    }

    const updateVehicleLights = () => {
      const parkingIntensity = lightingState.parkingLights || lightingState.headlights ? 0.8 : 0
      const rearIntensity = lightingState.parkingLights || lightingState.headlights ? 1.2 : 0
      const headlightIntensity = lightingState.headlights ? 34 : 0

      frontMarkerLeft.intensity = parkingIntensity
      frontMarkerRight.intensity = parkingIntensity
      rearMarkerLeft.intensity = rearIntensity
      rearMarkerRight.intensity = rearIntensity
      headlightLeft.intensity = headlightIntensity
      headlightRight.intensity = headlightIntensity
    }

    const updateCamera = () => {
      cameraTarget.set(
        vehicleState.position.x,
        0.65,
        vehicleState.position.z,
      )

      cameraOrbit.theta = vehicleState.heading + pointerState.orbitAngle

      const offset = new THREE.Vector3().setFromSpherical(cameraOrbit)
      camera.position.copy(cameraTarget).add(offset)
      camera.lookAt(cameraTarget)

      viewerFillLight.position.copy(camera.position)
      viewerFillLight.position.y += 1.1
      viewerFillLight.target.position.copy(cameraTarget)
    }

    const handlePointerDown = (event) => {
      pointerState.active = true
      pointerState.pointerId = event.pointerId
      pointerState.lastX = event.clientX
      host.setPointerCapture(event.pointerId)
    }

    const handlePointerMove = (event) => {
      if (!pointerState.active) {
        return
      }

      const deltaX = event.clientX - pointerState.lastX
      pointerState.lastX = event.clientX
      pointerState.orbitAngle -= deltaX * 0.008
    }

    const handlePointerUp = (event) => {
      if (pointerState.pointerId !== event.pointerId) {
        return
      }

      pointerState.active = false
      pointerState.pointerId = null

      if (host.hasPointerCapture(event.pointerId)) {
        host.releasePointerCapture(event.pointerId)
      }
    }

    const handleWheel = (event) => {
      event.preventDefault()
      cameraOrbit.radius = THREE.MathUtils.clamp(
        cameraOrbit.radius + event.deltaY * 0.01,
        4.2,
        18,
      )
    }

    const ensureAudioContext = async () => {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext

      if (!AudioContextClass) {
        setSceneStatus('This browser does not support Web Audio.')
        return null
      }

      if (!hornState.audioContext) {
        hornState.audioContext = new AudioContextClass()
      }

      if (hornState.audioContext.state === 'suspended') {
        await hornState.audioContext.resume()
      }

      return hornState.audioContext
    }

    const ensureEngineAudio = async () => {
      if (engineState.initialized) {
        return hornState.audioContext
      }

      const audioContext = await ensureAudioContext()

      if (!audioContext) {
        return null
      }

      engineState.masterGain = audioContext.createGain()
      engineState.masterGain.gain.value = 0.065

      engineState.lowpassFilter = audioContext.createBiquadFilter()
      engineState.lowpassFilter.type = 'lowpass'
      engineState.lowpassFilter.frequency.value = 480
      engineState.lowpassFilter.Q.value = 0.8

      const rumbleOscillator = audioContext.createOscillator()
      rumbleOscillator.type = 'triangle'
      rumbleOscillator.frequency.value = 42

      const toneOscillator = audioContext.createOscillator()
      toneOscillator.type = 'sawtooth'
      toneOscillator.frequency.value = 84

      const harmonicOscillator = audioContext.createOscillator()
      harmonicOscillator.type = 'square'
      harmonicOscillator.frequency.value = 126

      const rumbleGain = audioContext.createGain()
      rumbleGain.gain.value = 0.075

      const toneGain = audioContext.createGain()
      toneGain.gain.value = 0.04

      const harmonicGain = audioContext.createGain()
      harmonicGain.gain.value = 0.016

      rumbleOscillator.connect(rumbleGain)
      toneOscillator.connect(toneGain)
      harmonicOscillator.connect(harmonicGain)
      rumbleGain.connect(engineState.lowpassFilter)
      toneGain.connect(engineState.lowpassFilter)
      harmonicGain.connect(engineState.lowpassFilter)
      engineState.lowpassFilter.connect(engineState.masterGain)
      engineState.masterGain.connect(audioContext.destination)

      const now = audioContext.currentTime
      rumbleOscillator.start(now)
      toneOscillator.start(now)
      harmonicOscillator.start(now)

      engineState.oscillators = [rumbleOscillator, toneOscillator, harmonicOscillator]
      engineState.initialized = true

      return audioContext
    }

    const stopEngineAudio = () => {
      if (!engineState.initialized || !hornState.audioContext) {
        return
      }

      const now = hornState.audioContext.currentTime
      engineState.masterGain.gain.cancelScheduledValues(now)
      engineState.masterGain.gain.setValueAtTime(engineState.masterGain.gain.value, now)
      engineState.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.12)

      engineState.oscillators.forEach((oscillator) => {
        oscillator.stop(now + 0.14)
      })

      engineState.oscillators = []
      engineState.initialized = false
    }

    const stopHorn = () => {
      if (!hornState.active || !hornState.audioContext || !hornState.masterGain) {
        return
      }

      const now = hornState.audioContext.currentTime
      hornState.masterGain.gain.cancelScheduledValues(now)
      hornState.masterGain.gain.setValueAtTime(hornState.masterGain.gain.value, now)
      hornState.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.08)

      hornState.oscillators.forEach((oscillator) => {
        oscillator.stop(now + 0.1)
      })

      hornState.oscillators = []
      hornState.active = false
    }

    const startHorn = async () => {
      if (hornState.active) {
        return
      }

      const audioContext = await ensureAudioContext()

      if (!audioContext) {
        setSceneStatus('This browser does not support horn audio.')
        return
      }

      if (!hornState.masterGain) {
        hornState.masterGain = audioContext.createGain()
        hornState.masterGain.gain.value = 0.0001
        hornState.masterGain.connect(audioContext.destination)
      }

      const baseOscillator = audioContext.createOscillator()
      baseOscillator.type = 'square'
      baseOscillator.frequency.value = 392

      const overtoneOscillator = audioContext.createOscillator()
      overtoneOscillator.type = 'sawtooth'
      overtoneOscillator.frequency.value = 466

      const baseGain = audioContext.createGain()
      baseGain.gain.value = 0.08

      const overtoneGain = audioContext.createGain()
      overtoneGain.gain.value = 0.04

      baseOscillator.connect(baseGain)
      overtoneOscillator.connect(overtoneGain)
      baseGain.connect(hornState.masterGain)
      overtoneGain.connect(hornState.masterGain)

      const now = audioContext.currentTime
      hornState.masterGain.gain.cancelScheduledValues(now)
      hornState.masterGain.gain.setValueAtTime(0.0001, now)
      hornState.masterGain.gain.linearRampToValueAtTime(0.24, now + 0.03)

      baseOscillator.start(now)
      overtoneOscillator.start(now)

      hornState.oscillators = [baseOscillator, overtoneOscillator]
      hornState.active = true
    }

    const handleKeyDown = (event) => {
      if (event.repeat) {
        return
      }

      if (event.key in keyState) {
        keyState[event.key] = true
      }

      if (event.key in keyState || event.code === 'Digit1') {
        ensureEngineAudio()
      }

      if (event.code === 'KeyE') {
        lightingState.parkingLights = !lightingState.parkingLights
        updateVehicleLights()
      }

      if (event.code === 'KeyR') {
        lightingState.headlights = !lightingState.headlights

        if (lightingState.headlights) {
          lightingState.parkingLights = true
        }

        updateVehicleLights()
      }

      if (event.code === 'Digit1') {
        startHorn()
      }
    }

    const handleKeyUp = (event) => {
      if (event.key in keyState) {
        keyState[event.key] = false
      }

      if (event.code === 'Digit1') {
        stopHorn()
      }
    }

    const handleWindowBlur = () => {
      Object.keys(keyState).forEach((key) => {
        keyState[key] = false
      })

      stopHorn()
    }

    const animate = () => {
      const delta = Math.min(clock.getDelta(), 0.05)

      const accelerationInput = (keyState.ArrowDown ? 1 : 0) - (keyState.ArrowUp ? 1 : 0)
      const steeringInput = (keyState.ArrowRight ? 1 : 0) - (keyState.ArrowLeft ? 1 : 0)

      const acceleration = accelerationInput * 24
      vehicleState.speed += acceleration * delta

      if (accelerationInput === 0) {
        const coastDrag = Math.pow(0.996, delta * 60)
        vehicleState.speed *= coastDrag

        if (Math.abs(vehicleState.speed) < 0.03) {
          vehicleState.speed = 0
        }
      }

      vehicleState.speed = THREE.MathUtils.clamp(vehicleState.speed, -12, 24)

      const steeringTarget = steeringInput * 0.9
      vehicleState.steering = THREE.MathUtils.lerp(
        vehicleState.steering,
        steeringTarget,
        delta * 10,
      )

      vehicleState.heading += vehicleState.steering * vehicleState.speed * 0.032 * delta

      const forwardVector = new THREE.Vector3(
        Math.sin(vehicleState.heading),
        0,
        Math.cos(vehicleState.heading),
      )

      vehicleState.position.addScaledVector(forwardVector, vehicleState.speed * delta)
      vehicleState.position.x = THREE.MathUtils.clamp(
        vehicleState.position.x,
        -driveLimit,
        driveLimit,
      )

      if (Math.abs(vehicleState.position.x) >= driveLimit - 0.01) {
        vehicleState.speed *= 0.992
      }

      carRig.position.x = vehicleState.position.x
      carRig.position.z = vehicleState.position.z
      carRig.position.y = 0.04 + Math.abs(vehicleState.speed) * 0.002
      carRig.rotation.y = THREE.MathUtils.lerp(
        carRig.rotation.y,
        vehicleState.heading,
        delta * 10,
      )

      wheelSpin -= vehicleState.speed * delta * 1.8
      wheelNodes.forEach((wheelNode) => {
        wheelNode.rotation.x = wheelSpin
      })

      if (engineState.initialized && hornState.audioContext) {
        const now = hornState.audioContext.currentTime
        const normalizedSpeed = Math.min(Math.abs(vehicleState.speed) / 24, 1)
        const loadFactor = Math.min(Math.abs(accelerationInput) * 0.22 + normalizedSpeed, 1)
        const rumbleFrequency = THREE.MathUtils.lerp(40, 84, loadFactor)
        const toneFrequency = THREE.MathUtils.lerp(78, 172, loadFactor)
        const harmonicFrequency = THREE.MathUtils.lerp(118, 258, loadFactor)
        const engineVolume = THREE.MathUtils.lerp(0.06, 0.19, loadFactor)
        const filterFrequency = THREE.MathUtils.lerp(420, 1650, loadFactor)

        engineState.oscillators[0]?.frequency.setTargetAtTime(rumbleFrequency, now, 0.08)
        engineState.oscillators[1]?.frequency.setTargetAtTime(toneFrequency, now, 0.08)
        engineState.oscillators[2]?.frequency.setTargetAtTime(harmonicFrequency, now, 0.08)
        engineState.masterGain.gain.setTargetAtTime(engineVolume, now, 0.12)
        engineState.lowpassFilter.frequency.setTargetAtTime(filterFrequency, now, 0.12)
      }

      updateRoadSegments()
      updateCamera()

      carForward.set(0, 0, modelFrontZ).applyAxisAngle(new THREE.Vector3(0, 1, 0), carRig.rotation.y)
      cameraDirection.subVectors(camera.position, carRig.position).normalize()

      const facingViewer = Math.max(carForward.dot(cameraDirection), 0)
      viewerFillLight.intensity = THREE.MathUtils.lerp(0.95, 3.2, facingViewer)

      renderer.render(scene, camera)
      frameId = window.requestAnimationFrame(animate)
    }

    updateRoadSegments()
    updateVehicleLights()
    updateCamera()
    window.addEventListener('resize', handleResize)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleWindowBlur)
    host.addEventListener('pointerdown', handlePointerDown)
    host.addEventListener('pointermove', handlePointerMove)
    host.addEventListener('pointerup', handlePointerUp)
    host.addEventListener('pointerleave', handlePointerUp)
    host.addEventListener('wheel', handleWheel, { passive: false })
    animate()

    return () => {
      window.cancelAnimationFrame(frameId)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleWindowBlur)
      host.removeEventListener('pointerdown', handlePointerDown)
      host.removeEventListener('pointermove', handlePointerMove)
      host.removeEventListener('pointerup', handlePointerUp)
      host.removeEventListener('pointerleave', handlePointerUp)
      host.removeEventListener('wheel', handleWheel)
      stopHorn()
      stopEngineAudio()

      if (hornState.audioContext) {
        hornState.audioContext.close()
      }

      host.removeChild(renderer.domElement)

      ground.geometry.dispose()
      ground.material.dispose()

      roadSegments.forEach((segment) => {
        scene.remove(segment)
      })

      roadGeometry.dispose()
      shoulderGeometry.dispose()
      dashGeometry.dispose()
      edgeLineGeometry.dispose()
      centerLineGeometry.dispose()
      curbGeometry.dispose()
      fenceRailGeometry.dispose()
      fencePostGeometry.dispose()

      roadMaterial.dispose()
      shoulderMaterial.dispose()
      laneDashMaterial.dispose()
      centerLineMaterial.dispose()
      curbMaterial.dispose()
      fenceMaterial.dispose()
      viewerFillLight.dispose()
      scene.remove(viewerFillLight.target)

      if (loadedCar) {
        loadedCar.traverse((child) => {
          if (!child.isMesh) {
            return
          }

          child.geometry?.dispose()

          const materials = Array.isArray(child.material)
            ? child.material
            : [child.material]

          materials.forEach((material) => {
            if (!material) {
              return
            }

            Object.values(material).forEach((value) => {
              if (value?.isTexture) {
                value.dispose()
              }
            })

            material.dispose()
          })
        })
      }

      renderer.dispose()
    }
  }, [])

  return (
    <main className="game-shell">
      <header className="game-header">
        <div className="brand-block">
          <p className="eyebrow">Car Driver Emulator</p>
          <h1>CarDriverEmulator</h1>
        </div>
        <div className="header-hint">
          <span>Down forward / Up reverse</span>
          <span>Left/Right steer</span>
          <span>E parking lights / R headlights</span>
          <span>Press 1 to honk</span>
          <span>Drag mouse to orbit</span>
          <span>Wheel to zoom</span>
        </div>
      </header>

      <div className="scene-panel" ref={sceneHostRef} aria-label="Three.js preview" />

      <section className="overlay-hud">
        <div className="feature-list">
          <div>
            <span>Status</span>
            <strong>{sceneStatus}</strong>
            <p>Бесконечная дорога обновляется в обе стороны по мере движения.</p>
          </div>
          <div>
            <span>Road</span>
            <strong>4 lanes, curbs and fence</strong>
            <p>Две встречные полосы и две полосы текущего направления собраны в один поток.</p>
          </div>
          <div>
            <span>Controls</span>
            <strong>Down forward, Up reverse, Right/Left steer, E/R lights, 1 horn</strong>
            <p>Ограждение и ограничение по оси X не дают машине съехать с дороги.</p>
          </div>
        </div>

        <p className="credit-note hud-credit">
          Model credit: based on
          {' '}
          <a href="https://sketchfab.com/3d-models/chevrolet-corvette-c7-2b509d1bce104224b147c81757f6f43a" target="_blank" rel="noreferrer">
            Chevrolet Corvette (C7)
          </a>
          {' '}
          by
          {' '}
          <a href="https://sketchfab.com/Bexxie" target="_blank" rel="noreferrer">
            Martin Trafas
          </a>
          , CC-BY-4.0.
        </p>
      </section>
    </main>
  )
}

export default App
