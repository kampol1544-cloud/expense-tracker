import { NavLink } from 'react-router-dom'
import { LayoutDashboard, ShoppingCart, Briefcase, BarChart2, MoreHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { to: '/',          label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/household', label: 'Household', Icon: ShoppingCart },
  { to: '/business',  label: 'Business',  Icon: Briefcase },
  { to: '/reports',   label: 'Reports',   Icon: BarChart2 },
  { to: '/more',      label: 'More',      Icon: MoreHorizontal },
]

export function BottomNav() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t bg-background pb-safe">
      <div className="flex h-16 items-stretch">
        {NAV_ITEMS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-1 flex-col items-center justify-center gap-0.5 text-xs transition-colors',
                isActive
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={cn('h-5 w-5', isActive && 'stroke-[2.5]')} />
                <span className={cn('font-medium', isActive && 'font-semibold')}>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
