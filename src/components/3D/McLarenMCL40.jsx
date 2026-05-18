import * as THREE from 'three'
import { useEffect, useLayoutEffect, useRef, forwardRef } from 'react'
import { useGLTF, useTexture } from '@react-three/drei'

/*
 * McLarenMCL40
 * ------------
 * Loads /MCL40.glb (geometry only) and re-applies our 2K PBR textures by
 * matching mesh material names to entries in PART_DEFS.
 *
 * The `driver` prop ('norris' | 'piastri') swaps the body's BaseColor texture
 * without rebuilding any other materials.
 */

// Per-part config: which texture set, whether body, and material tuning.
// Order matters for the substring fallback matcher (specific → general).
const PART_DEFS = [
  {
    key: 'helmet_glass',
    matchers: ['helmet_glass', 'helmetglass', 'visor', 'glass'],
    base: '/textures/mcl40/Helmet_Glass',
    materialOpts: () => ({
      // Tinted transparent visor — minimal transmission so we don't tank perf
      transparent: true,
      opacity: 0.55,
      transmission: 0.4,
      roughness: 0.05,
      metalness: 0,
      ior: 1.45,
      thickness: 0.2,
      envMapIntensity: 1.5,
      depthWrite: false,
    }),
  },
  {
    key: 'helmet_body',
    matchers: ['helmet_body', 'helmetbody', 'helmet'],
    base: '/textures/mcl40/Helmet_Body',
    materialOpts: () => ({
      metalness: 0.1,
      roughness: 0.4,
      envMapIntensity: 1.0,
    }),
  },
  {
    key: 'st_wheel',
    matchers: ['st_wheel', 'stwheel', 'steering'],
    base: '/textures/mcl40/St_Wheel',
    materialOpts: () => ({
      metalness: 0.6,
      roughness: 0.4,
      envMapIntensity: 1.0,
    }),
  },
  {
    key: 'driver',
    matchers: ['driver', 'pilot', 'suit'],
    base: '/textures/mcl40/Driver',
    materialOpts: () => ({
      metalness: 0,
      roughness: 0.7,
      envMapIntensity: 0.6,
    }),
  },
  {
    key: 'wheels',
    matchers: ['wheels', 'wheel', 'tire', 'tyre', 'rim'],
    base: '/textures/mcl40/Wheels',
    materialOpts: () => ({
      // Rims are metallic-ish, tires are rubber. The metallic map drives the split.
      metalness: 0.9,
      roughness: 0.5,
      envMapIntensity: 1.4,
    }),
  },
  {
    key: 'bottom',
    matchers: ['bottom', 'underside', 'floor'],
    base: '/textures/mcl40/Bottom',
    materialOpts: () => ({
      metalness: 0.4,
      roughness: 0.6,
      envMapIntensity: 0.8,
    }),
  },
  {
    key: 'body',
    matchers: ['body', 'shell', 'chassis'],
    base: '/textures/mcl40/Body',
    isBody: true,
    materialOpts: () => ({
      // Paint is dielectric. The dark/carbon-fiber portions of the McLaren
      // livery rely on environment reflection to read as anything other than
      // flat black, so envMapIntensity is pushed.
      metalness: 0,
      roughness: 0.32,
      envMapIntensity: 1.6,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    }),
  },
]
const PART_KEYS = PART_DEFS.map((p) => p.key)
const PART_KEY_SET = new Set(PART_KEYS)

// Texture URLs to preload via useTexture()
const TEXTURE_URLS = (() => {
  const urls = {}
  for (const p of PART_DEFS) {
    if (p.isBody) {
      urls[`${p.key}.baseColorNorris`] = `${p.base}_BaseColor_Norris.png`
      urls[`${p.key}.baseColorPiastri`] = `${p.base}_BaseColor_Piastri.png`
    } else {
      urls[`${p.key}.baseColor`] = `${p.base}_BaseColor.png`
    }
    urls[`${p.key}.normal`] = `${p.base}_Normal.png`
    urls[`${p.key}.ao`] = `${p.base}_AO.png`
  }
  return urls
})()

// Resolve a mesh primitive's identity (material name preferred, then node name)
// to a PART_KEY.
function resolvePartKey(materialName, nodeName) {
  if (materialName) {
    const slug = materialName.toLowerCase()
    if (PART_KEY_SET.has(slug)) return slug
  }
  if (nodeName) {
    const n = nodeName.toLowerCase()
    for (const p of PART_DEFS) {
      if (p.matchers.some((m) => n.includes(m))) return p.key
    }
  }
  if (materialName) {
    const m = materialName.toLowerCase()
    for (const p of PART_DEFS) {
      if (p.matchers.some((s) => m.includes(s))) return p.key
    }
  }
  return null
}

export const McLarenMCL40 = forwardRef(function McLarenMCL40(
  { driver = 'norris', ...props },
  ref,
) {
  const { scene, nodes } = useGLTF('/MCL40.glb')
  const tex = useTexture(TEXTURE_URLS)

  // Track body materials so we can swap their baseColor map on driver change
  // without rebuilding the rest of the scene.
  const bodyMaterialsRef = useRef([])

  // Configure each loaded texture (color space, flipY for glTF UVs, anisotropy)
  useLayoutEffect(() => {
    for (const [key, t] of Object.entries(tex)) {
      t.colorSpace = key.includes('baseColor')
        ? THREE.SRGBColorSpace
        : THREE.NoColorSpace
      t.flipY = false
      t.anisotropy = 8
      t.needsUpdate = true
    }
  }, [tex])

  // Build materials and assign to meshes — runs once when scene/textures are
  // ready. NOTE: driver is intentionally NOT a dep here; we swap the body
  // baseColor in a separate effect below.
  useLayoutEffect(() => {
    bodyMaterialsRef.current = []
    const cache = {}
    let assigned = 0
    const unmatched = []

    const buildMaterial = (partKey) => {
      if (cache[partKey]) return cache[partKey]
      const def = PART_DEFS.find((p) => p.key === partKey)

      const baseMap = def.isBody
        ? tex['body.baseColorNorris'] // initial; effect below swaps when driver changes
        : tex[`${partKey}.baseColor`]

      const m = new THREE.MeshPhysicalMaterial({
        map: baseMap,
        normalMap: tex[`${partKey}.normal`],
        aoMap: tex[`${partKey}.ao`],
        ...def.materialOpts(),
      })

      // aoMap requires a second UV channel
      m.aoMapIntensity = 0.7

      cache[partKey] = m
      if (def.isBody) bodyMaterialsRef.current.push(m)
      return m
    }

    Object.values(nodes).forEach((node) => {
      if (!node.isMesh) return
      const key = resolvePartKey(node.material?.name, node.name)
      if (key) {
        node.material = buildMaterial(key)
        // glTF stores AO UVs on TEXCOORD_1 by spec, but if there's only TEXCOORD_0
        // we duplicate it so aoMap renders correctly.
        const geo = node.geometry
        if (!geo.attributes.uv2 && geo.attributes.uv) {
          geo.setAttribute('uv2', geo.attributes.uv)
        }
        node.castShadow = true
        node.receiveShadow = true
        assigned++
      } else {
        unmatched.push(node.name)
      }
    })

    if (typeof window !== 'undefined') {
      console.log(
        `[McLarenMCL40] ${assigned} meshes assigned across ${Object.keys(cache).length} materials`,
      )
      if (unmatched.length) {
        console.warn(
          `[McLarenMCL40] ${unmatched.length} unmatched: `,
          unmatched,
        )
      }
    }
  }, [scene, nodes, tex])

  // Driver swap — only updates the body's BaseColor map. Other materials
  // stay untouched, so this is cheap and doesn't trigger a re-render storm.
  useEffect(() => {
    const map =
      driver === 'piastri'
        ? tex['body.baseColorPiastri']
        : tex['body.baseColorNorris']
    bodyMaterialsRef.current.forEach((m) => {
      m.map = map
      m.needsUpdate = true
    })
  }, [driver, tex])

  return <primitive ref={ref} object={scene} {...props} />
})

useGLTF.preload('/MCL40.glb')
