import type { Metadata } from 'next'
import { MotionProvider } from '@/components/site/motion-provider'
import { FocusApp } from '@/components/focus/focus-app'

export const metadata: Metadata = {
  title: 'Focus — disappear',
  description: 'Таймер фокуса с задачами и историей сессий: энергия собирается в сосуд, пока ты работаешь.',
}

export default function FocusPage() {
  return (
    <MotionProvider>
      <FocusApp />
    </MotionProvider>
  )
}
