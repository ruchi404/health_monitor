import React, { useEffect, useState } from 'react'
import { fetchAlerts, resolveAlert, resolveAllAlerts } from '../utils/api'
import { AlertTriangle, CheckCircle, ShieldCheck } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import clsx from 'clsx'

const SEV = {
  critical: { text: 'text-red-400',    bg: 'bg-red-500/10 border-red-500/20' },
  warning:  { text: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/20' },
  info:     { text: 'text-blue-400',   bg: 'bg-blue-500/10 border-blue-500/20' },
}

export default function Alerts() {
  const [alerts, setAlerts] = useState([])
  const [filter, setFilter] = useState('active')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const resolved = filter === 'active' ? false : filter === 'resolved' ? true : undefined
      setAlerts(await fetchAlerts(resolved))
    } catch {}
    setLoading(false)
  }

  useEffect(() => { load() }, [filter])

  const handleResolve = async (id) => {
    await resolveAlert(id)
    await load()
  }

  const handleResolveAll = async () => {
    if (!confirm('Resolve all active alerts?')) return
    await resolveAllAlerts()
    await load()
  }

  const active = alerts.filter(a => !a.is_resolved).length

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">Alerts</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {active > 0 ? `${active} unresolved alert${active > 1 ? 's' : ''}` : 'All clear'}
          </p>
        </div>
        <div className="flex gap-2">
          {['active','resolved','all'].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors',
                filter === f ? 'bg-accent-green/15 text-accent-green border border-accent-green/30' : 'text-gray-400 border border-bg-border hover:text-white')}>
              {f}
            </button>
          ))}
          {active > 0 && (
            <button onClick={handleResolveAll}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-400 border border-bg-border hover:text-accent-green hover:border-accent-green/30 transition-colors">
              Resolve All
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-5 h-5 border-2 border-accent-green/30 border-t-accent-green rounded-full animate-spin" />
        </div>
      ) : alerts.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 py-16">
          <ShieldCheck size={32} className="text-accent-green" />
          <p className="font-display font-semibold text-white">No alerts</p>
          <p className="text-sm text-gray-500">Everything is running smoothly.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map(alert => {
            const s = SEV[alert.severity] || SEV.info
            return (
              <div key={alert.id} className={clsx('card border animate-slide-up', s.bg, alert.is_resolved && 'opacity-50')}>
                <div className="flex items-start gap-4">
                  <AlertTriangle size={16} className={clsx('mt-0.5 flex-shrink-0', s.text)} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={clsx('text-[10px] font-mono uppercase tracking-widest font-bold', s.text)}>
                        {alert.severity}
                      </span>
                      <span className="text-[10px] text-gray-600 font-mono">· endpoint #{alert.endpoint_id}</span>
                      {alert.is_resolved && (
                        <span className="text-[10px] font-mono text-accent-green bg-accent-green/10 px-2 rounded">RESOLVED</span>
                      )}
                    </div>
                    <p className="text-gray-300 text-sm mt-1.5 leading-relaxed">{alert.message}</p>
                    <div className="flex items-center gap-4 mt-2">
                      {alert.metric_value && (
                        <span className="text-[11px] font-mono text-gray-500">
                          {alert.metric_type}: {Math.round(alert.metric_value)}
                        </span>
                      )}
                      {alert.created_at && (
                        <span className="text-[11px] font-mono text-gray-600">
                          {formatDistanceToNow(new Date(alert.created_at), { addSuffix: true })}
                        </span>
                      )}
                    </div>
                  </div>
                  {!alert.is_resolved && (
                    <button onClick={() => handleResolve(alert.id)}
                      className="flex-shrink-0 flex items-center gap-1.5 text-xs text-gray-500 hover:text-accent-green transition-colors px-2 py-1 rounded border border-bg-border hover:border-accent-green/30">
                      <CheckCircle size={12} />
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
