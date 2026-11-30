'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'

type MotionContextValue = {
  motion: boolean
  toggleMotion: () => void
}

// Keep the preference in this app's session; a new visit starts with motion on.
const MOTION_KEY = 'disappear-focus.motion'

const MotionContext = createContext<MotionContextValue>({ motion: true, toggleMotion: () => {} })

// Motion is on from the first frame by explicit request; the header button is the single switch.
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [motion, setMotion] = useState(true)

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(MOTION_KEY) === '0') setMotion(false)
    } catch {}
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('motion-off', !motion)
    root.classList.toggle('motion-on', motion)
  }, [motion])

  const toggleMotion = useCallback(
    () =>
      setMotion((value) => {
        try {
          window.sessionStorage.setItem(MOTION_KEY, value ? '0' : '1')
        } catch {}
        return !value
      }),
    [],
  )

  return <MotionContext.Provider value={{ motion, toggleMotion }}>{children}</MotionContext.Provider>
}

export function useMotion() {
  return useContext(MotionContext)
}
