import { useState, useRef, useCallback } from 'react'
import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { Environment, Lightformer, ContactShadows, OrbitControls } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import { Suspense } from 'react'
import { Porsche911 } from './components/3D/Porsche911_Lambo_Style'
import { F1CarGeometry } from './components/3D/F1CarGeometry'
import { McLarenMCL40 } from './components/3D/McLarenMCL40'
import { HexCeiling, ReflectiveFloor } from './components/3D/Studio'
import { Hotspots } from './components/3D/Hotspots'
import { QRCodeComponent } from './components/UI/QRCode'
import { NavigationBar } from './components/UI/NavigationBar'
import { LoadingScreen } from './components/UI/LoadingScreen'
import { FocusPanel } from './components/UI/FocusPanel'
import { ModelSelector } from './components/UI/ModelSelector'
import { PasswordGate } from './components/Kiosk/PasswordGate'
import { IdleReset } from './components/Kiosk/IdleReset'
import { RotationPrompt } from './components/Mobile/RotationPrompt'
import './App.css'

// Post-processing — narrow bloom + screen vignette to give a sense of depth.
// Threshold raised + intensity dropped to prevent reflection blowouts at
// certain rotation angles. Vignette darkens the corners so the floor's
// "pool of light" base reads as atmospheric depth.
function Effects() {
  return (
    <EffectComposer>
      <Bloom
        luminanceThreshold={0.95}
        mipmapBlur
        luminanceSmoothing={0.3}
        intensity={0.5}
      />
      <Vignette
        eskil={false}
        offset={0.18}
        darkness={0.85}
      />
    </EffectComposer>
  )
}

function App() {
  const [isUnlocked, setIsUnlocked] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)
  const [focusHotspot, setFocusHotspot] = useState(null)
  const [isExitingFocus, setIsExitingFocus] = useState(false)
  const [selectedModel, setSelectedModel] = useState('mcl40')
  const [driver, setDriver] = useState('norris') // MCL40 livery: 'norris' | 'piastri'
  const [isQRModalOpen, setIsQRModalOpen] = useState(false)
  const controlsRef = useRef()

  // Reusable smooth camera animation with distance-based timing
  const animateCamera = (targetPos, targetLookAt, callback = null) => {
    if (!controlsRef.current) return
    
    const startPos = controlsRef.current.object.position.clone()
    const startTarget = controlsRef.current.target.clone()
    
    // Calculate distance to determine duration (same speed, variable time)
    const positionDistance = startPos.distanceTo(targetPos)
    const targetDistance = startTarget.distanceTo(targetLookAt)
    const maxDistance = Math.max(positionDistance, targetDistance)
    
    // Base speed: 10 units per second, minimum 800ms, maximum 3000ms
    const baseSpeed = 10
    const duration = Math.min(3000, Math.max(800, (maxDistance / baseSpeed) * 1000))
    
    const startTime = performance.now()
    
    const animate = () => {
      const elapsed = performance.now() - startTime
      const progress = Math.min(1, elapsed / duration)
      const easeProgress = 1 - Math.pow(1 - progress, 3) // Smooth easing
      
      if (progress < 1) {
        controlsRef.current.object.position.lerpVectors(startPos, targetPos, easeProgress)
        controlsRef.current.target.lerpVectors(startTarget, targetLookAt, easeProgress)
        controlsRef.current.update()
        requestAnimationFrame(animate)
      } else {
        controlsRef.current.object.position.copy(targetPos)
        controlsRef.current.target.copy(targetLookAt)
        controlsRef.current.update()
        if (callback) callback()
      }
    }
    animate()
  }

  const handleReset = () => {
    // If in focus mode, use the smooth close animation
    if (focusHotspot) {
      handleCloseFocus()
      return
    }
    
    // Otherwise just reset camera position
    if (controlsRef.current) {
      const currentPos = controlsRef.current.object.position.clone()
      const currentTarget = controlsRef.current.target.clone()
      
      // Calculate direction from target to camera and set distance to 15
      const direction = currentPos.clone().sub(currentTarget).normalize()
      const targetPos = currentTarget.clone().add(direction.multiplyScalar(15))
      const targetLookAt = new THREE.Vector3(0, 0, 0)
      
      animateCamera(targetPos, targetLookAt)
    }
  }

  const handleHotspotClick = (hotspot) => {
    setFocusHotspot(hotspot)
    
    // Smooth camera animation to focus on hotspot
    const hotspotPos = new THREE.Vector3(...hotspot.position)
    
    // Calculate camera offset based on hotspot type (closer for better zoom)
    let cameraOffset
    switch (hotspot.id) {
      case 'front-wing':
        cameraOffset = new THREE.Vector3(0, 1, 4)
        break
      case 'rear-wing':
        cameraOffset = new THREE.Vector3(0, 2, -4)
        break
      case 'cockpit':
        cameraOffset = new THREE.Vector3(-3, 2, 1)
        break
      case 'engine':
        cameraOffset = new THREE.Vector3(0, 2, -3)
        break
      case 'wheel-front-right':
        cameraOffset = new THREE.Vector3(3, 1, 2)
        break
      default:
        cameraOffset = new THREE.Vector3(0, 2, 4)
    }
    
    const targetPos = hotspotPos.clone().add(cameraOffset)
    const targetLookAt = hotspotPos.clone()
    animateCamera(targetPos, targetLookAt)
  }

  const handleCloseFocus = () => {
    // Start exit animation
    setIsExitingFocus(true)
    
    // Start camera animation immediately
    const currentPos = controlsRef.current?.object.position.clone()
    const currentTarget = controlsRef.current?.target.clone()
    
    if (currentPos && currentTarget) {
      const direction = currentPos.clone().sub(currentTarget).normalize()
      const targetPos = currentTarget.clone().add(direction.multiplyScalar(15))
      const targetLookAt = new THREE.Vector3(0, 0, 0)
      animateCamera(targetPos, targetLookAt)
    }
    
    // Remove focus panel after animation completes
    setTimeout(() => {
      setFocusHotspot(null)
      setIsExitingFocus(false)
    }, 600) // Match the CSS animation duration
  }

  const handleUnlock = () => {
    setIsUnlocked(true)
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen()
    }
  }

  // Stable identity so child components can put it in useEffect deps safely
  const handleLoadComplete = useCallback(() => {
    setIsLoaded(true)
  }, [])

  if (!isUnlocked) {
    return <PasswordGate onUnlock={handleUnlock} />
  }

  return (
    <div className="app">
      {/* LoadingScreen overlays the Canvas — it uses drei's useProgress to
          track real GLB+texture loads, then fades out when everything is in. */}
      {!isLoaded && <LoadingScreen onComplete={handleLoadComplete} />}
      <RotationPrompt />
      <Canvas 
        gl={{ logarithmicDepthBuffer: true, antialias: false }} 
        dpr={[1, 1.5]} 
        camera={{ position: [0, 0, 15], fov: 25 }}
        style={{ width: '100%', height: '100vh' }}
      >
        {/* Slightly gray background + matching fog gives a sense of space.
            The screen-space Vignette in <Effects/> darkens the corners back
            down so we still get the moody studio look. */}
        <color attach="background" args={['#1a1a1c']} />
        <fog attach="fog" args={['#1a1a1c', 10, 30]} />
        
        {/* Dynamic car model based on selection.
            For MCL40, the model + hotspots share a transform group so hotspot
            positions are MODEL-LOCAL (defined in MCL40's own coord space).
            ContactShadows lives inside the Suspense so it only bakes after the
            model loads. */}
        <Suspense fallback={null}>
          {selectedModel === 'mcl40' ? (
            <group
              rotation={[0, Math.PI / 1.5, 0]}
              scale={1.25}
              position={[0, -1.16, 0]}
            >
              <McLarenMCL40 driver={driver} />
              <Hotspots
                onHotspotClick={handleHotspotClick}
                focusMode={!!focusHotspot}
                hideHotspots={isQRModalOpen}
              />
            </group>
          ) : selectedModel === 'f1-geometry' ? (
            <F1CarGeometry
              rotation={[0, Math.PI / 1.5, 0]}
              scale={1.25}
              position={[0, -0.58, 0]}
            />
          ) : (
            <Porsche911
              rotation={[0, Math.PI / 1.5, 0]}
              scale={0.015}
            />
          )}

          {/* Contact shadows — sits above the MeshReflectorMaterial floor.
              Tightened up so the car reads as planted, not floating: smaller
              scale concentrates the shadow under the car, lower far gives
              sharper edges, full opacity so it's not washed out by the slate
              gray floor below. Re-keyed on model/driver so it re-bakes. */}
          <ContactShadows
            key={`shadow-${selectedModel}-${driver}`}
            resolution={2048}
            frames={1}
            position={[0, -1.149, 0]}
            scale={9}
            blur={0.8}
            opacity={1}
            far={3}
            color="#000000"
          />
        </Suspense>
        
        {/* Diffuse hemispheric base — sky/ground tinted */}
        <hemisphereLight
          color="#e8f0ff"
          groundColor="#1a1a1a"
          intensity={1.0}
        />

        {/* Overhead key from above */}
        <directionalLight
          position={[0, 20, 0]}
          intensity={0.6}
          target-position={[0, -1.16, 0]}
        />

        {/* Angled side keys */}
        <directionalLight
          position={[15, 15, 10]}
          intensity={0.4}
          target-position={[0, -1.16, 0]}
        />
        <directionalLight
          position={[-15, 15, 10]}
          intensity={0.4}
          target-position={[0, -1.16, 0]}
        />

        {/* Front fill — lifts the dark/carbon-fiber portions of the livery
            that read flat without something reflecting back at the camera */}
        <directionalLight
          position={[0, 4, 12]}
          intensity={0.7}
          color="#fff5e8"
          target-position={[0, 0, 0]}
        />

        {/* Subtle rim light from behind to define silhouette */}
        <directionalLight
          position={[0, 6, -10]}
          intensity={0.5}
          color="#cce0ff"
          target-position={[0, 0, 0]}
        />

        {/* Soft ambient fill */}
        <ambientLight intensity={0.35} />
        
        {/* Visible hex-pattern ceiling — the floor (below) reflects this,
            so as the car auto-rotates the hex pattern sweeps across the
            polished floor like a detail-bay reference photo. */}
        <HexCeiling intensity={1} position={[0, 6, 0]} />

        {/* Reflective floor */}
        <ReflectiveFloor />
        

        
        {/* Environment generates the cubemap that the car's clearcoat
            samples for reflections. Hex pattern inside it means the hex
            sweeps across the body as the car rotates.

            Symmetric, lower-intensity side fills only — no front fill, since
            its low position was creating that bloomed hot spot when its
            reflection landed on the polished floor. */}
        <Environment resolution={1024}>
          {/* Hex pattern visible in car body reflections */}
          <HexCeiling intensity={2} position={[0, 6, 0]} />
          {/* Symmetric side fills — reflection stays consistent as car rotates */}
          <Lightformer intensity={1.2} rotation-y={Math.PI / 2} position={[-12, 3, 0]} scale={[20, 5, 1]} />
          <Lightformer intensity={1.2} rotation-y={-Math.PI / 2} position={[12, 3, 0]} scale={[20, 5, 1]} />
          {/* High overhead bar for top highlights on the body */}
          <Lightformer intensity={1.5} rotation-x={Math.PI / 2} position={[0, 8, 0]} scale={[14, 6, 1]} />
        </Environment>
        
        {/* Post-processing effects */}
        <Effects />
        
        {/* Controls like lambo */}
        <OrbitControls 
          ref={controlsRef}
          enablePan={false} 
          enableZoom={true}
          minDistance={6}
          maxDistance={25}
          minPolarAngle={Math.PI / 2.2} 
          maxPolarAngle={Math.PI / 2.2}
          autoRotate={true}
          autoRotateSpeed={focusHotspot ? 0.1 : 0.5}
          target={[0, 0, 0]}
        />
        
        {/* Hotspots for non-MCL40 models stay in world coords */}
        {selectedModel !== 'mcl40' && (
          <Hotspots
            onHotspotClick={handleHotspotClick}
            focusMode={!!focusHotspot}
            hideHotspots={isQRModalOpen}
          />
        )}
      </Canvas>
      
      {/* Left-side click area to exit focus mode */}
      {focusHotspot && (
        <div 
          className="focus-exit-area"
          onClick={handleCloseFocus}
          style={{
            position: 'fixed',
            left: 0,
            top: 0,
            width: '50%',
            height: '100vh',
            zIndex: 10,
            cursor: 'pointer',
            background: 'transparent'
          }}
        />
      )}

      {/* Focus Panel */}
      {focusHotspot && (
        <FocusPanel 
          hotspot={focusHotspot} 
          onClose={handleCloseFocus}
          isExiting={isExitingFocus}
        />
      )}
      
      {/* Model Selector */}
      <ModelSelector
        selectedModel={selectedModel}
        onModelChange={setSelectedModel}
        driver={driver}
        onDriverChange={setDriver}
      />

      {/* UI Overlay */}
      <div className="ui-overlay">
        <header className="header">
          <div className="logo-container">
            <h1 className="title">McLaren F1 Experience</h1>
            <p className="subtitle">Powered by Green Consulting</p>
          </div>
        </header>
        
        <NavigationBar onReset={handleReset} />
        {!focusHotspot && <QRCodeComponent selectedModel={selectedModel} onModalChange={setIsQRModalOpen} />}
      </div>
      
      <IdleReset onReset={handleReset} timeout={60000} />
    </div>
  )
}

export default App