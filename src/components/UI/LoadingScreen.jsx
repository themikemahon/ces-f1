import { useEffect, useRef, useState } from 'react'
import { useProgress } from '@react-three/drei'

/*
 * LoadingScreen
 * -------------
 * Hooks into drei's useProgress (which listens to THREE.DefaultLoadingManager)
 * to track real asset loading rather than counting on a timer. The Canvas
 * mounts behind this overlay so useGLTF/useTexture actually start loading,
 * and we wait until everything is done before signaling onComplete.
 *
 * Important: we stash `onComplete` in a ref. The parent passes an inline
 * function that's recreated every render — if we put it in a useEffect's
 * dep array, the cleanup function clears our setTimeout on every parent
 * render, which is what was leaving the loader stuck at 100%.
 */
export function LoadingScreen({ onComplete }) {
  const { progress, loaded, total } = useProgress()
  const [displayed, setDisplayed] = useState(0)
  const [fadingOut, setFadingOut] = useState(false)
  const completedRef = useRef(false)

  // Keep onComplete in a ref so our timer-bearing effects can have stable
  // deps. Without this, every parent render replaces onComplete and the
  // useEffect cleanup clears our setTimeout before it fires.
  const onCompleteRef = useRef(onComplete)
  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  // Smooth the displayed progress — useProgress's value can jump in chunks
  useEffect(() => {
    let raf
    const tick = () => {
      setDisplayed((cur) => {
        const target = progress
        if (Math.abs(target - cur) < 0.5) return target
        return cur + (target - cur) * 0.15
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [progress])

  // Detect "all done" and fire onComplete via the ref so the deps are stable.
  useEffect(() => {
    if (completedRef.current) return
    if (loaded > 0 && loaded === total && progress >= 99.9) {
      completedRef.current = true
      // Brief settle, fade, then unmount
      setTimeout(() => setFadingOut(true), 350)
      setTimeout(() => onCompleteRef.current?.(), 350 + 600)
    }
  }, [loaded, total, progress])

  // Safety net: 12 second hard fallback. Stable [] deps so the timer
  // never gets cleared by parent re-renders.
  useEffect(() => {
    const fallback = setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true
        setFadingOut(true)
        setTimeout(() => onCompleteRef.current?.(), 600)
      }
    }, 12000)
    return () => clearTimeout(fallback)
  }, [])

  return (
    <div className={`loading-screen ${fadingOut ? 'fade-out' : ''}`}>
      <div className="loading-content">
        <div>
          <h1 className="loading-title">McLaren F1</h1>
          <p className="loading-subtitle">Interactive Experience</p>
        </div>

        <div className="loading-bar">
          <div
            className="loading-progress"
            style={{ width: `${displayed}%` }}
          />
        </div>

        <p className="loading-text">
          Loading 3D Experience... {Math.round(displayed)}%
          {total > 0 && ` (${loaded}/${total} assets)`}
        </p>
      </div>
    </div>
  )
}
