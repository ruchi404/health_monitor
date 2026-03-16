import React, { useEffect, useState, useCallback } from 'react'
import { fetchOverview } from '../utils/api'
import { useWebSocket } from '../hooks/useWebSocket'
import { Activity, AlertTriangle, CheckCircle, XCircle, Zap, TrendingUp, Clock, Shield } from 'lucide-react'
import { AreaChart, Area, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDistanceToNow } from 'date-fns'
import clsx from 'clsx'

const SEVERITY_COLOR = { critical: 'text-red-400', warning: 'text-yellow-400', info: 'text-blue-400' }
const SEVERITY_BG    = { critical: 'bg-red-500/10 border-red-500/20', warning: 'bg-yellow-500/10 border-yellow-500/20', info: 'bg-blue-500/10 border-blue-500/20' }
const STATUS_COLOR   = { healthy: 'text-accent-green', degraded: 'text-yellow-400', down: 'text-red-400', unknown: 'text-gray-500' }
const STATUS_DOT     = { healthy: 'bg-accent-green status-dot-healthy', degraded: 'bg-yellow-400', down: 'bg-red-400 status-dot-down', unknown: 'bg-gray-500' }

function StatCard({ icon: Icon, label, value, sub, color = 'text-white', glow }) {
  return (
    <div className={clsx('card flex items-start gap-4 animate-slide-up', glow)}>
      <div className={clsx('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', `bg-${color}/10`)}>
        <Icon size={18} className={color} />
      </div>
      <div>
        <p className="text-2xl font-display font-bold text-white">{value}</p>
        <p className="text-xs text-gray-400 mt-0.5">{label}</p>
        {sub && <p className="text-[11px] text-gray-600 mt-0.5 font-mono">{sub}</p>}
      </div>
    </div>
  )
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-bg-card border border-bg-border rounded-lg px-3 py-2 text-xs font-mono">
      <p className="text-white">{Math.round(d.response_time_ms)} ms</p>
      {d.is_anomaly && <p className="text-red-400">⚠ Anomaly</p>}
    </div>
  )
}

export default function Dashboard() {
  const [overview, setOverview] = useState(null)
  const [liveSparkline, setLiveSparkline] = useState([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const data = await fetchOverview()
      setOverview(data)
      setLiveSparkline(data.sparkline || [])
    } catch {}
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  useWebSocket(useCallback((msg) => {
    if (msg.type !== 'metric_update') return
    setLiveSparkline(prev => [...prev, {
      response_time_ms: msg.metric.response_time_ms,
      is_anomaly: msg.anomaly.is_anomaly,
      recorded_at: msg.timestamp,
    }].slice(-80))
    load()
  }, [load]))

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <div className="flex items-center gap-3 text-gray-500">
        <div className="w-5 h-5 border-2 border-accent-green/30 border-t-accent-green rounded-full animate-spin" />
        <span className="font-mono text-sm">Loading dashboard…</span>
      </div>
    </div>
  )

  const s = overview?.summary || {}
  const chartData = liveSparkline.map((d, i) => ({ ...d, index: i }))

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">System Overview</h2>
          <p className="text-sm text-gray-500 mt-0.5">Real-time monitoring with Isolation Forest anomaly detection</p>
        </div>
        <button onClick={load} className="text-xs font-mono text-gray-500 hover:text-accent-green transition-colors px-3 py-1.5 rounded-lg border border-bg-border hover:border-accent-green/30">
          ↻ Refresh
        </button>
      </div>

      {/* Stat grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={CheckCircle} label="Healthy Endpoints" value={s.healthy ?? '—'} color="text-accent-green" glow="glow-green" sub={`of ${s.total_endpoints} total`} />
        <StatCard icon={AlertTriangle} label="Active Alerts" value={s.active_alerts ?? '—'} color="text-yellow-400" sub="unresolved" />
        <StatCard icon={Zap} label="Anomalies (1h)" value={s.anomalies_last_hour ?? '—'} color="text-red-400" glow={s.anomalies_last_hour > 0 ? 'glow-red' : ''} sub="ML detected" />
        <StatCard icon={Clock} label="Avg Response" value={s.avg_response_ms ? `${Math.round(s.avg_response_ms)}ms` : '—'} color="text-accent-blue" glow="glow-blue" sub={`${s.uptime_percent ?? 100}% uptime`} />
      </div>

      {/* Sparkline chart */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display font-semibold text-white text-sm">Response Time — Live Stream</h3>
            <p className="text-xs text-gray-500 mt-0.5 font-mono">Anomalies highlighted in red</p>
          </div>
          <span className="text-[10px] font-mono text-accent-green px-2 py-1 rounded bg-accent-green/10 border border-accent-green/20">
            LIVE
          </span>
        </div>
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="rtGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00ff9d" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#00ff9d" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="anomalyGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ff4d6d" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#ff4d6d" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="index" hide />
            <YAxis tick={{ fontSize: 10, fill: '#4b5563' }} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="response_time_ms" stroke="#00ff9d" strokeWidth={1.5}
              fill="url(#rtGradient)" dot={false}
              activeDot={{ r: 4, fill: '#00ff9d', stroke: '#09090f', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Bottom grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Endpoints */}
        <div className="card">
          <h3 className="font-display font-semibold text-white text-sm mb-4">Monitored Endpoints</h3>
          <div className="space-y-2">
            {(overview?.endpoints || []).map(ep => (
              <div key={ep.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-white/5 hover:bg-white/8 transition-colors">
                <span className={clsx('w-2 h-2 rounded-full flex-shrink-0', STATUS_DOT[ep.status] || 'bg-gray-500')} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white truncate font-medium">{ep.name}</p>
                  <p className="text-[11px] text-gray-600 font-mono truncate">{ep.url}</p>
                </div>
                <span className={clsx('text-xs font-mono capitalize', STATUS_COLOR[ep.status] || 'text-gray-500')}>
                  {ep.status}
                </span>
              </div>
            ))}
            {(overview?.endpoints || []).length === 0 && (
              <p className="text-sm text-gray-600 text-center py-4">No endpoints configured</p>
            )}
          </div>
        </div>

        {/* Active alerts */}
        <div className="card">
          <h3 className="font-display font-semibold text-white text-sm mb-4">Active Alerts</h3>
          <div className="space-y-2">
            {(overview?.active_alerts || []).map(alert => (
              <div key={alert.id} className={clsx('flex items-start gap-3 px-3 py-2.5 rounded-lg border text-sm', SEVERITY_BG[alert.severity])}>
                <AlertTriangle size={14} className={clsx('mt-0.5 flex-shrink-0', SEVERITY_COLOR[alert.severity])} />
                <div className="flex-1 min-w-0">
                  <p className={clsx('text-xs font-mono uppercase tracking-wide', SEVERITY_COLOR[alert.severity])}>{alert.severity}</p>
                  <p className="text-gray-300 text-xs mt-0.5 leading-relaxed">{alert.message}</p>
                  {alert.created_at && (
                    <p className="text-[10px] text-gray-600 mt-1 font-mono">
                      {formatDistanceToNow(new Date(alert.created_at), { addSuffix: true })}
                    </p>
                  )}
                </div>
              </div>
            ))}
            {(overview?.active_alerts || []).length === 0 && (
              <div className="flex flex-col items-center gap-2 py-6">
                <CheckCircle size={24} className="text-accent-green" />
                <p className="text-sm text-gray-500">All clear — no active alerts</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
