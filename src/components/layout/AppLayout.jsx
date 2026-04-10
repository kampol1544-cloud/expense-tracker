import { Outlet } from 'react-router-dom'
import { BottomNav } from './BottomNav'

export function AppLayout() {
  return (
    <div className="flex flex-col min-h-dvh bg-background">
      {/* Page content — padded to avoid bottom nav overlap */}
      <main className="flex-1 pb-20 pt-safe">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}
