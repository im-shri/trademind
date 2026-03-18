'use client'
import { useEffect, useState } from 'react'
import { auth, db } from '@/lib/firebase'
import { useRouter } from 'next/navigation'
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore'
import { signOut } from 'firebase/auth'

export default function Dashboard() {
  const [user, setUser] = useState<any>(null)
  const [trades, setTrades] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (u) => {
      if (!u) { router.push('/login'); return }
      setUser(u)
      const q = query(collection(db, 'trades'), where('userId', '==', u.uid))
      const snap = await getDocs(q)
      setTrades(snap.docs.map(d => ({ id: d.id, ...d.data() })))
      setLoading(false)
    })
    return () => unsubscribe()
  }, [])

  const todayStr = new Date().toISOString().split('T')[0]
  const todayTrades = trades.filter(t => t.date === todayStr)
  const todayPnl = todayTrades.reduce((s: number, t: any) => s + (t.pnl || 0), 0)
  const wins = trades.filter(t => t.result === 'Win')
  const losses = trades.filter(t => t.result === 'Loss')
  const winRate = trades.length > 0 ? Math.round((wins.length / trades.length) * 100) : 0
  const grossWin = wins.reduce((s: number, t: any) => s + Math.abs(t.pnl || 0), 0)
  const grossLoss = losses.reduce((s: number, t: any) => s + Math.abs(t.pnl || 0), 0)
  const pf = grossLoss > 0 ? (grossWin / grossLoss).toFixed(2) : grossWin > 0 ? '∞' : '0.00'
  const dailyLimit = 100
  const todayLoss = Math.abs(Math.min(0, todayPnl))
  const dailyPct = Math.min(100, (todayLoss / dailyLimit) * 100)

  const recentLosses = []
  for (let i = todayTrades.length - 1; i >= 0; i--) {
    if (todayTrades[i].result === 'Loss') recentLosses.push(todayTrades[i])
    else break
  }
  const revengeAlert = recentLosses.length >= 2

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#0a0a0a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: '#00d084', fontFamily: 'sans-serif', fontSize: '16px' }}>Loading TradeMind...</div>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a0a', fontFamily: 'sans-serif', display: 'flex' }}>
      {/* Sidebar */}
      <div style={{ width: '220px', background: '#111', borderRight: '1px solid #222', padding: '24px 0', display: 'flex', flexDirection: 'column', position: 'fixed', height: '100vh' }}>
        <div style={{ padding: '0 20px 28px', borderBottom: '1px solid #222', marginBottom: '20px' }}>
          <div style={{ fontSize: '20px', fontWeight: '800', color: '#f0f0f0' }}>Trade<span style={{ color: '#00d084' }}>Mind</span></div>
          <div style={{ fontSize: '11px', color: '#444', marginTop: '2px', letterSpacing: '1px' }}>ICT JOURNAL</div>
        </div>
        {[
          { label: 'Dashboard', path: '/dashboard', active: true },
          { label: 'Trade Log', path: '/trades' },
          { label: 'Discipline', path: '/discipline' },
          { label: 'Calendar', path: '/calendar' },
          { label: 'Account', path: '/account' },
        ].map(item => (
          <div key={item.path} onClick={() => router.push(item.path)} style={{
            padding: '10px 20px', cursor: 'pointer', fontSize: '13px', fontWeight: '500',
            color: item.active ? '#00d084' : '#888',
            borderLeft: item.active ? '2px solid #00d084' : '2px solid transparent',
            background: item.active ? 'rgba(0,208,132,0.05)' : 'transparent',
          }}>{item.label}</div>
        ))}
        <div style={{ marginTop: 'auto', padding: '20px', borderTop: '1px solid #222' }}>
          <div style={{ fontSize: '13px', color: '#888', marginBottom: '4px' }}>{user?.displayName || 'Trader'}</div>
          <div style={{ fontSize: '11px', color: '#444', marginBottom: '12px' }}>{user?.email}</div>
          <button onClick={() => signOut(auth).then(() => router.push('/login'))} style={{
            background: 'transparent', border: '1px solid #333', borderRadius: '6px',
            color: '#666', fontSize: '12px', padding: '6px 12px', cursor: 'pointer', width: '100%'
          }}>Sign Out</button>
        </div>
      </div>

      {/* Main */}
      <div style={{ marginLeft: '220px', padding: '32px', flex: 1, maxWidth: '1000px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px' }}>
          <div>
            <div style={{ fontSize: '28px', fontWeight: '800', color: '#f0f0f0', letterSpacing: '-1px' }}>Dashboard</div>
            <div style={{ fontSize: '13px', color: '#666', marginTop: '4px', fontFamily: 'monospace' }}>{new Date().toDateString()}</div>
          </div>
          <button onClick={() => router.push('/trades/new')} style={{
            background: '#00d084', color: '#000', border: 'none', borderRadius: '8px',
            padding: '10px 18px', fontSize: '13px', fontWeight: '700', cursor: 'pointer'
          }}>+ Log Trade</button>
        </div>

        {/* Revenge Alert */}
        {revengeAlert && (
          <div style={{ background: 'rgba(255,0,0,0.08)', border: '1px solid rgba(255,0,0,0.3)', borderRadius: '10px', padding: '16px', marginBottom: '20px' }}>
            <div style={{ color: '#ff4444', fontWeight: '700', marginBottom: '4px' }}>⚠ STOP — REVENGE TRADE DETECTED</div>
            <div style={{ color: '#888', fontSize: '13px' }}>You have 2 losses in a row. Close MT5 now. Walk away. Come back tomorrow.</div>
          </div>
        )}

        {/* Daily loss alert */}
        {dailyPct >= 100 && (
          <div style={{ background: 'rgba(255,77,77,0.1)', border: '1px solid rgba(255,77,77,0.3)', borderRadius: '10px', padding: '14px', marginBottom: '16px', color: '#ff4d4d', fontSize: '13px' }}>
            Daily loss limit reached. Close MT5. Done for today.
          </div>
        )}
        {todayPnl >= 75 && (
          <div style={{ background: 'rgba(0,208,132,0.1)', border: '1px solid rgba(0,208,132,0.2)', borderRadius: '10px', padding: '14px', marginBottom: '16px', color: '#00d084', fontSize: '13px' }}>
            Daily profit target hit! Consider logging off and protecting your gains.
          </div>
        )}

        {/* Metrics */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '12px', marginBottom: '24px' }}>
          {[
            { label: 'TODAY P&L', value: `${todayPnl >= 0 ? '+' : ''}$${Math.abs(todayPnl).toFixed(2)}`, color: todayPnl > 0 ? '#00d084' : todayPnl < 0 ? '#ff4d4d' : '#f0f0f0' },
            { label: 'WIN RATE', value: `${winRate}%`, color: winRate >= 50 ? '#00d084' : winRate > 0 ? '#f5a623' : '#ff4d4d' },
            { label: 'PROFIT FACTOR', value: pf, color: parseFloat(pf as string) >= 1 ? '#00d084' : '#ff4d4d' },
            { label: 'TOTAL TRADES', value: trades.length.toString(), color: '#f0f0f0' },
          ].map(m => (
            <div key={m.label} style={{ background: '#181818', border: '1px solid #222', borderRadius: '12px', padding: '20px' }}>
              <div style={{ fontSize: '10px', color: '#444', letterSpacing: '1px', marginBottom: '8px', fontFamily: 'monospace' }}>{m.label}</div>
              <div style={{ fontSize: '26px', fontWeight: '800', color: m.color }}>{m.value}</div>
            </div>
          ))}
        </div>

        {/* Daily Loss Bar */}
        <div style={{ background: '#111', border: '1px solid #222', borderRadius: '12px', padding: '20px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span style={{ fontSize: '12px', color: '#666', fontFamily: 'monospace', letterSpacing: '1px' }}>DAILY LOSS LIMIT</span>
            <span style={{ fontSize: '13px', fontFamily: 'monospace', color: '#888' }}>${todayLoss.toFixed(2)} / ${dailyLimit}</span>
          </div>
          <div style={{ background: '#1a1a1a', borderRadius: '4px', height: '10px', overflow: 'hidden' }}>
            <div style={{ width: `${dailyPct}%`, height: '100%', background: dailyPct >= 100 ? '#ff4d4d' : dailyPct >= 70 ? '#f5a623' : '#00d084', borderRadius: '4px', transition: 'width 0.5s' }} />
          </div>
          <div style={{ fontSize: '11px', color: '#444', marginTop: '6px', fontFamily: 'monospace' }}>${Math.max(0, dailyLimit - todayLoss).toFixed(2)} remaining</div>
        </div>

        {/* Recent Trades */}
        <div style={{ background: '#111', border: '1px solid #222', borderRadius: '12px', padding: '20px' }}>
          <div style={{ fontSize: '12px', color: '#666', letterSpacing: '1px', fontFamily: 'monospace', marginBottom: '16px' }}>RECENT TRADES</div>
          {trades.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#444', fontFamily: 'monospace', fontSize: '13px' }}>
              No trades yet. Click "+ Log Trade" to start.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>{['DATE', 'PAIR', 'RESULT', 'P&L', 'EMOTION', 'CHECKLIST'].map(h => (
                  <th key={h} style={{ fontSize: '10px', color: '#444', textAlign: 'left', padding: '8px 12px', borderBottom: '1px solid #222', fontFamily: 'monospace', letterSpacing: '1px' }}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {trades.slice(0, 5).map(t => (
                  <tr key={t.id} style={{ borderLeft: `2px solid ${t.result === 'Win' ? '#00d084' : t.result === 'Loss' ? '#ff4d4d' : '#333'}` }}>
                    <td style={{ padding: '12px', fontSize: '12px', color: '#666', fontFamily: 'monospace' }}>{t.date}</td>
                    <td style={{ padding: '12px', fontSize: '13px', color: '#f0f0f0' }}>{t.pair}</td>
                    <td style={{ padding: '12px' }}><span style={{ background: t.result === 'Win' ? 'rgba(0,208,132,0.1)' : 'rgba(255,77,77,0.1)', color: t.result === 'Win' ? '#00d084' : '#ff4d4d', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontFamily: 'monospace' }}>{t.result}</span></td>
                    <td style={{ padding: '12px', fontFamily: 'monospace', fontSize: '13px', fontWeight: '500', color: t.pnl >= 0 ? '#00d084' : '#ff4d4d' }}>{t.pnl >= 0 ? '+' : ''}${Math.abs(t.pnl).toFixed(2)}</td>
                    <td style={{ padding: '12px', fontSize: '12px', color: '#666' }}>{t.emotionBefore || '—'}</td>
                    <td style={{ padding: '12px' }}><span style={{ background: t.checklistScore === 7 ? 'rgba(0,208,132,0.1)' : 'rgba(245,166,35,0.1)', color: t.checklistScore === 7 ? '#00d084' : '#f5a623', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontFamily: 'monospace' }}>{t.checklistScore || 0}/7</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}