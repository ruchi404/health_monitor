import React, { useState } from 'react'
import { Outlet, NavLink, useLocation } from 'react-router-dom'
import { Activity, Server, Bell, BarChart2, Zap, Menu, X, Wifi, WifiOff } from 'lucide-react'
import { useWebSocket } from '../hooks/useWebSocket'
import clsx from 'clsx'

const NAV = [
  { to: '/dashboard', icon: Activity,  label: 'Dashboard' },
  { to: '/endpoints', icon: Server,    label: 'Endpoints' },
  { to: '/alerts',    icon: Bell,      label: 'Alerts' },
  { to: '/analytics', icon: BarChart2, label: 'Analytics' },
]

export default function Layout() {
  const [open, setOpen] = useState(false)
  const [liveEvents, setLiveEvents] = useState([])
  const [wsConnected, setWsConnected] = useState(false)

  const { connected } = useWebSocket((msg) => {
    setWsConnected(true)
    if (msg.type === 'metric_update') {
      setLiveEvents(prev => [msg, ...prev].slice(0, 5))
    }
  })

  return (
    <div className="flex h-screen overflow-hidden grid-bg noise">
      {/* Sidebar */}
      <aside className={clsx(
        'fixed inset-y-0 left-0 z-50 w-64 flex flex-col',
        'bg-bg-secondary border-r border-bg-border',
        'transition-transform duration-300 lg:translate-x-0 lg:relative lg:z-auto',
        open ? 'translate-x-0' : '-translate-x-full'
      )}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-6 py-5 border-b border-bg-border">
          <div className="w-8 h-8 rounded-lg bg-accent-green/20 flex items-center justify-center">
            <Zap size={16} className="text-accent-green" />
          </div>
          <div>
            <p className="font-display font-700 text-sm text-white tracking-wide">API MONITOR</p>
            <p className="text-[10px] text-gray-500 font-mono">ML-Powered</p>
          </div>
        </div>

        {/* WS Status */}
        <div className="px-6 py-3 border-b border-bg-border">
          <div className={clsx(
            'flex items-center gap-2 text-[11px] font-mono px-3 py-1.5 rounded-md',
            connected ? 'bg-accent-green/10 text-accent-green' : 'bg-gray-800 text-gray-500'
          )}>
            {connected ? <Wifi size={11} /> : <WifiOff size={11} />}
            {connected ? 'Live — WebSocket Connected' : 'Connecting…'}
          </div>
        </div>

        {/* Nav links */}
        <nav className="flex-1 px-4 py-4 space-y-1">
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} onClick={() => setOpen(false)}
              className={({ isActive }) => clsx(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150',
                isActive
                  ? 'bg-accent-green/10 text-accent-green border border-accent-green/20'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              )}
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Live feed */}
        <div className="px-4 pb-4">
          <p className="text-[10px] text-gray-600 font-mono uppercase tracking-widest mb-2 px-1">Live Feed</p>
          <div className="space-y-1">
            {liveEvents.length === 0 && (
              <p className="text-[11px] text-gray-600 px-1 italic">Waiting for events…</p>
            )}
            {liveEvents.map((ev, i) => (
              <div key={i} className={clsx(
                'flex items-center gap-2 px-2 py-1.5 rounded text-[10px] font-mono',
                ev.anomaly?.is_anomaly ? 'bg-red-500/10 text-red-400' : 'bg-white/5 text-gray-400'
              )}>
                <span className={clsx(
                  'w-1.5 h-1.5 rounded-full flex-shrink-0',
                  ev.metric?.is_success ? 'bg-accent-green' : 'bg-accent-red'
                )} />
                <span className="truncate">{ev.endpoint?.name}</span>
                <span className="ml-auto text-gray-600">{Math.round(ev.metric?.response_time_ms)}ms</span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-bg-border">
          <p className="text-[10px] text-gray-600 font-mono">Built by Paryul Jain</p>
          <p className="text-[10px] text-gray-700 font-mono">Isolation Forest · FastAPI · React</p>
        </div>
      </aside>

      {/* Mobile overlay */}
      {open && <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="flex items-center gap-4 px-6 py-4 border-b border-bg-border bg-bg-secondary/80 backdrop-blur-sm">
          <button className="lg:hidden text-gray-400 hover:text-white" onClick={() => setOpen(true)}>
            <Menu size={20} />
          </button>
          <h1 className="font-display font-semibold text-white text-base tracking-tight flex-1">
            AI-Powered API Health Monitor
          </h1>
          <div className="flex items-center gap-2 text-[11px] font-mono text-gray-500">
            <span className={clsx('w-2 h-2 rounded-full', connected ? 'bg-accent-green status-dot-healthy' : 'bg-gray-600')} />
            {connected ? 'Real-time' : 'Offline'}
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
