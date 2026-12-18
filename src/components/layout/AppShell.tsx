import { Suspense, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useLocation } from 'react-router-dom'
import { TopBar } from './TopBar'
import { BottomNav } from './BottomNav'
import { StatusNotice } from '@/components/common/StatusNotice'
import { PwaUpdateNotice } from '@/components/common/PwaUpdateNotice'

interface AppShellProps {
  children: ReactNode
  hideNav?: boolean
}

const pageVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
}

const pageTransition = {
  duration: 0.28,
  ease: [0.4, 0, 0.2, 1],
}

export function AppShell({ children, hideNav = false }: AppShellProps) {
  const location = useLocation()

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      {!hideNav && <TopBar />}

      <main
        className="finly-main flex min-w-0 flex-col relative w-full px-margin pb-28 bg-surface min-h-screen"
        style={{ paddingTop: hideNav ? 'env(safe-area-inset-top, 0px)' : 'calc(64px + env(safe-area-inset-top, 0px))' }}
      >
        <PwaUpdateNotice />
        <motion.div
          key={location.pathname}
          variants={pageVariants}
          initial="initial"
          animate="animate"
          transition={pageTransition}
          className="flex flex-col w-full pb-4"
        >
          <Suspense fallback={<p role="status">Cargando…</p>}>{children}</Suspense>
        </motion.div>
      </main>

      {!hideNav && <BottomNav />}
      <StatusNotice />
    </div>
  )
}
