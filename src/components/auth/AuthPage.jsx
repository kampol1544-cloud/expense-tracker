import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Eye, EyeOff, Loader2, LogIn, UserPlus } from 'lucide-react'

export function AuthPage() {
  const [mode,     setMode]     = useState('login')   // 'login' | 'register'
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [showPw,   setShowPw]   = useState(false)
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState('')
  const [info,     setInfo]     = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setInfo('')

    if (!email.trim() || !password) return
    if (password.length < 6) {
      setError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
      return
    }

    setLoading(true)

    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({
        email:    email.trim().toLowerCase(),
        password,
      })
      if (error) setError(errorTH(error.message))
    } else {
      const { data, error } = await supabase.auth.signUp({
        email:    email.trim().toLowerCase(),
        password,
      })
      if (error) {
        setError(errorTH(error.message))
      } else if (!data.session) {
        // Supabase "Confirm email" is still ON — session not created yet
        setError('กรุณาไปที่ Supabase Dashboard → Authentication → Providers → Email → ปิด "Confirm email" แล้วลองใหม่')
      } else {
        // session created immediately — AuthContext will pick it up automatically
        setInfo('สมัครสำเร็จ! กำลังเข้าสู่ระบบ...')
      }
    }

    setLoading(false)
  }

  function switchMode() {
    setMode(m => m === 'login' ? 'register' : 'login')
    setError('')
    setInfo('')
  }

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary shadow-lg mb-4">
            <span className="text-3xl">💰</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Expense Tracker</h1>
          <p className="text-sm text-gray-500 mt-1">บันทึกรายจ่ายครัวเรือน & ธุรกิจ</p>
        </div>

        <Card className="shadow-xl border-0">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">
              {mode === 'login' ? 'เข้าสู่ระบบ' : 'สมัครใช้งาน'}
            </CardTitle>
            <CardDescription>
              {mode === 'login'
                ? 'ใส่ email และรหัสผ่านเพื่อเข้าใช้งาน'
                : 'สร้างบัญชีใหม่ด้วย email และรหัสผ่าน'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">

              {/* Email */}
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  autoFocus
                  autoComplete="email"
                  inputMode="email"
                  required
                  className="h-12 text-base"
                />
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <Label htmlFor="password">รหัสผ่าน</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPw ? 'text' : 'password'}
                    placeholder={mode === 'register' ? 'อย่างน้อย 6 ตัวอักษร' : '••••••••'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    className="h-12 text-base pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Error / Info */}
              {error && (
                <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{error}</p>
              )}
              {info && (
                <p className="text-sm text-green-600 bg-green-50 rounded-xl px-3 py-2">{info}</p>
              )}

              {/* Submit */}
              <Button
                type="submit"
                className="w-full h-12 text-base font-semibold"
                disabled={loading || !email.trim() || !password}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : mode === 'login' ? (
                  <><LogIn className="h-4 w-4 mr-1" /> เข้าสู่ระบบ</>
                ) : (
                  <><UserPlus className="h-4 w-4 mr-1" /> สมัครใช้งาน</>
                )}
              </Button>
            </form>

            {/* Toggle login/register */}
            <div className="mt-4 text-center text-sm text-muted-foreground">
              {mode === 'login' ? (
                <>ยังไม่มีบัญชี?{' '}
                  <button onClick={switchMode} className="text-primary font-semibold underline underline-offset-2">
                    สมัครใช้งาน
                  </button>
                </>
              ) : (
                <>มีบัญชีแล้ว?{' '}
                  <button onClick={switchMode} className="text-primary font-semibold underline underline-offset-2">
                    เข้าสู่ระบบ
                  </button>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        <p className="text-xs text-center text-gray-400 mt-6">
          ข้อมูลของแต่ละบัญชีแยกจากกัน
        </p>
      </div>
    </div>
  )
}

/* แปล error message เป็นไทย */
function errorTH(msg) {
  if (!msg) return 'เกิดข้อผิดพลาด'
  if (msg.includes('Invalid login credentials'))  return 'Email หรือรหัสผ่านไม่ถูกต้อง'
  if (msg.includes('Email not confirmed'))         return 'กรุณายืนยัน email ก่อน'
  if (msg.includes('User already registered'))     return 'Email นี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบ'
  if (msg.includes('Password should be'))          return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'
  if (msg.includes('rate limit'))                  return 'ลองใหม่อีกครั้งในอีกสักครู่'
  return msg
}
