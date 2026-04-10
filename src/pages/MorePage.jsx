import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Tag, Users, Package, Settings, ChevronRight, LogOut } from 'lucide-react'

const MENU_ITEMS = [
  {
    to: '/categories',
    label: 'หมวดหมู่',
    description: 'จัดการหมวดหมู่รายจ่ายครัวเรือน',
    Icon: Tag,
    bg: 'bg-blue-100 text-blue-600',
  },
  {
    to: '/suppliers',
    label: 'Suppliers',
    description: 'รายชื่อ supplier สำหรับธุรกิจ',
    Icon: Users,
    bg: 'bg-violet-100 text-violet-600',
  },
  {
    to: '/raw-materials',
    label: 'วัตถุดิบ',
    description: 'ราคา default และประวัติการสั่งซื้อ',
    Icon: Package,
    bg: 'bg-emerald-100 text-emerald-600',
  },
  {
    to: '/settings',
    label: 'ตั้งค่า',
    description: 'งบประมาณ · ส่งออก Excel · ลบข้อมูล',
    Icon: Settings,
    bg: 'bg-gray-100 text-gray-600',
  },
]

export function MorePage() {
  const { user, signOut } = useAuth()

  return (
    <div className="pb-28 min-h-dvh bg-gray-50">
      <div className="bg-white border-b px-4 pt-5 pb-4">
        <h1 className="text-2xl font-bold">เพิ่มเติม</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{user?.email}</p>
      </div>

      <div className="px-4 py-4 space-y-2 max-w-lg mx-auto">
        {MENU_ITEMS.map(item => (
          <Link
            key={item.to + item.label}
            to={item.to}
            className="flex items-center gap-3 bg-white rounded-2xl shadow-sm p-4 hover:bg-gray-50 active:scale-[.98] transition-all"
          >
            <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${item.bg}`}>
              <item.Icon className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm">{item.label}</p>
              <p className="text-xs text-muted-foreground">{item.description}</p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          </Link>
        ))}

        <div className="pt-2">
          <Button
            variant="outline"
            className="w-full h-12 text-red-600 border-red-200 hover:bg-red-50 rounded-2xl"
            onClick={signOut}
          >
            <LogOut className="h-4 w-4 mr-2" />
            ออกจากระบบ
          </Button>
        </div>
      </div>
    </div>
  )
}
