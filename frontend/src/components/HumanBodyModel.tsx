import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

const MODEL_PATH = '/models/malebody.fbx'

export default function HumanBodyModel() {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(29, 1, 0.1, 2000)
    camera.position.set(0, 92, 296)

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1
    renderer.setClearColor(0x000000, 0)
    mount.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.enablePan = false
    controls.enableZoom = false
    controls.minPolarAngle = Math.PI / 2
    controls.maxPolarAngle = Math.PI / 2
    controls.autoRotate = true
    controls.autoRotateSpeed = 2.8
    controls.target.set(0, 72, 0)

    const loader = new FBXLoader()
    let disposed = false
    let modelRoot: THREE.Group | null = null

    const createStyledMaterial = (mesh: THREE.Mesh) => {
      const styledMaterial = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#f5f6f7'),
      })

      if (mesh instanceof THREE.SkinnedMesh) {
        ;(styledMaterial as THREE.MeshBasicMaterial & { skinning: boolean }).skinning = true
      }

      return styledMaterial
    }

    const resize = () => {
      const width = mount.clientWidth || 200
      const height = mount.clientHeight || 260
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
    }

    loader.load(
      MODEL_PATH,
      object => {
        if (disposed) return

        object.traverse(child => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = false
            child.receiveShadow = false
            const originalMaterials = Array.isArray(child.material) ? child.material : [child.material]
            originalMaterials.forEach(material => material.dispose())
            child.material = createStyledMaterial(child)
          }
        })

        const box = new THREE.Box3().setFromObject(object)
        const center = box.getCenter(new THREE.Vector3())
        const size = box.getSize(new THREE.Vector3())
        const maxAxis = Math.max(size.x, size.y, size.z, 1)
        const scale = 148 / maxAxis

        object.scale.setScalar(scale)
        object.position.set(-center.x * scale, -box.min.y * scale - 1, -center.z * scale)

        modelRoot = object
        scene.add(object)
        setStatus('ready')
      },
      undefined,
      error => {
        console.error('Failed to load body model', error)
        if (!disposed) setStatus('error')
      }
    )

    resize()
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(mount)

    let frameId = 0
    const renderLoop = () => {
      frameId = window.requestAnimationFrame(renderLoop)
      controls.update()
      renderer.render(scene, camera)
    }
    renderLoop()

    return () => {
      disposed = true
      resizeObserver.disconnect()
      window.cancelAnimationFrame(frameId)
      controls.dispose()
      renderer.dispose()
      scene.traverse(child => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose()
          const materials = Array.isArray(child.material) ? child.material : [child.material]
          materials.forEach(material => material.dispose())
        }
      })
      mount.removeChild(renderer.domElement)
    }
  }, [])

  return (
    <div className="health-body-model-shell">
      <div ref={mountRef} className="health-body-model-canvas" />
      {status === 'loading' && <div className="health-body-model-status">Loading body model…</div>}
      {status === 'error' && <div className="health-body-model-status">Body model unavailable</div>}
    </div>
  )
}
