import * as THREE from 'three'
import { useMemo } from 'react'
import { MeshReflectorMaterial } from '@react-three/drei'

/*
 * Studio
 * ------
 * Two pieces, used in different places by App.jsx:
 *
 *   <HexCeiling/>       — emissive hex grid panel above the car. Rendered
 *                          BOTH inside <Environment> (so it appears in the
 *                          car's clearcoat reflections) and outside (so the
 *                          MeshReflectorMaterial floor mirrors it).
 *   <ReflectiveFloor/>  — drei's MeshReflectorMaterial for actual real-time
 *                          floor reflections. Configured to actually reflect
 *                          (the previous attempt had mirror=0 which disables
 *                          reflection entirely).
 *
 * Both are exported so App.jsx can compose them appropriately.
 */

// ---- Hex pattern texture ---------------------------------------------------

/**
 * Build a hex grid texture once at module load. Drawn on a 2D canvas, then
 * promoted to a Three.js texture. Used by both HexCeiling instances (the env
 * map one and the visible scene one) so we don't pay the canvas cost twice.
 */
const HEX_TEX = (() => {
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  // Pure black — the hex outlines are the only emissive bits
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, size, size)

  const drawHex = (cx, cy, r, lineWidth) => {
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6
      const x = cx + r * Math.cos(a)
      const y = cy + r * Math.sin(a)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = lineWidth
    ctx.strokeStyle = '#ffffff'
    ctx.stroke()
  }

  // Tighter cells, thicker outlines — reads better in reflections
  const hexR = size * 0.085
  const stepX = hexR * Math.sqrt(3)
  const stepY = hexR * 1.5
  const lineW = hexR * 0.22
  for (let row = -2; row <= 10; row++) {
    for (let col = -2; col <= 10; col++) {
      const x = col * stepX + (row % 2 ? stepX / 2 : 0)
      const y = row * stepY
      drawHex(x, y, hexR * 0.95, lineW)
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
})()

/**
 * The hex ceiling panel. Render this both inside <Environment> (so the car
 * body's clearcoat reflects the pattern) and outside (so the floor's
 * MeshReflectorMaterial mirrors it).
 *
 * The `intensity` prop multiplies brightness — we use a higher value inside
 * Environment because env-map sampling tends to attenuate.
 */
export function HexCeiling({ intensity = 1, position = [0, 6, 0] }) {
  // Per-instance material so we can scale the emissive intensity
  // independently for the env-map vs visible-scene copies.
  const material = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      map: HEX_TEX,
      toneMapped: false,
      transparent: true,
      side: THREE.DoubleSide,
      color: new THREE.Color(intensity, intensity, intensity),
    })
  }, [intensity])

  return (
    <mesh rotation={[Math.PI / 2, 0, 0]} position={position} material={material}>
      <planeGeometry args={[24, 16]} />
    </mesh>
  )
}

// ---- Reflective floor -------------------------------------------------------

/**
 * Solid slate-gray floor. Previously used a radial gradient texture, but its
 * brighter center read differently at different camera angles which made the
 * floor look inconsistent across rotation. A uniform color + reflection +
 * screen-space Vignette gives a more reliable "slate showroom" feel.
 *
 * The atmospheric vignette around the car comes from <Vignette> in
 * <Effects/> (App.jsx), not from the floor's base color, so even though the
 * floor is uniform here the perceived darkening at the edges is preserved.
 */
export function ReflectiveFloor() {
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, -1.16, 0]}
      receiveShadow
    >
      <planeGeometry args={[40, 40]} />
      <MeshReflectorMaterial
        // Crisp reflection sampling
        resolution={2048}
        // Slight blur — keeps reflection readable but a bit softer than mirror
        blur={[100, 30]}
        mixBlur={0.6}
        // Reflection strength — kept high so we still get the cool reflection
        mirror={0.85}
        mixStrength={2}
        // Depth fade so reflections beneath the car don't extend forever
        depthScale={0.9}
        minDepthThreshold={0.3}
        maxDepthThreshold={1.4}
        // Higher roughness + lower metalness so env-map "hot spots" don't
        // light up the floor like a search lamp at certain angles
        roughness={0.45}
        metalness={0.35}
        // Cool slate gray — matches the look you preferred in screenshot 3
        color="#252830"
      />
    </mesh>
  )
}
