import React, { useEffect, useState } from 'react'
import { fetchMetricsSummary, fetchAnomalies } from '../utils/api'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, CartesianGrid, Legend
} from 'recharts'
import { Brain, TrendingUp, AlertOctagon } from 'lucide-react'
import clsx from 'clsx'

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-bg-card border border-bg-border rounded-lg px-3 py-2 text-xs font-mono">
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>{p.name}: {typeof p.value === 'number' ? p.value.toFixed(1) : p.value}</p>
      ))}
    </div>
  )
}

export default function Analytics() {
  const [summary, setSummary] = useState([])
  const [anomalies, setAnomalies] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([fetchMetricsSummary(), fetchAnomalies()])
      .then(([s, a]) => { setSummary(s); setAnomalies(a) })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <div className="w-5 h-5 border-2 border-accent-green/30 border-t-accent-green rounded-full animate-spin" />
    </div>
  )

  const barData = summary.map(s => ({
    name: s.endpoint_name.length > 18 ? s.endpoint_name.slice(0, 18) + '…' : s.endpoint_name,
    avg_ms: Math.round(s.avg_response_ms),
    max_ms: Math.round(s.max_response_ms),
    errors: Math.round(s.error_rate * 100),
    anomalies: s.anomaly_count,
  }))

  const scatterData = anomalies.map((a, i) => ({
    x: i,
    y: Math.round(a.response_time_ms),
    score: Math.round(a.anomaly_score * 100),
  }))

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div>
        <h2 className="font-display text-xl font-semibold text-white">Analytics</h2>
        <p className="text-sm text-gray-500 mt-0.5">ML model performance and endpoint health metrics</p>
      </div>

      {/* ML Model Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {summary.map(s => (
          <div key={s.endpoint_id} className="card space-y-2 animate-slide-up">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-medium text-white leading-tight">{s.endpoint_name}</p>
              <Brain size={14} className={s.ml_model_trained ? 'text-accent-green flex-shrink-0' : 'text-gray-600 flex-shrink-0'} />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-gray-500">ML Model</span>
                <span className={s.ml_model_trained ? 'text-accent-green font-mono' : 'text-yellow-400 font-mono'}>
                  {s.ml_model_trained ? 'Trained ✓' : `Warming (${s.ml_samples_collected} samples)`}
                </span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-gray-500">Avg response</span>
                <span className="text-white font-mono">{s.avg_response_ms} ms</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-gray-500">Error rate</span>
                <span className={clsx('font-mono', s.error_rate > 0.1 ? 'text-red-400' : 'text-accent-green')}>
                  {(s.error_rate * 100).toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-gray-500">Anomalies (1h)</span>
                <span className={clsx('font-mono', s.anomaly_count > 0 ? 'text-yellow-400' : 'text-gray-400')}>
                  {s.anomaly_count}
                </span>
              </div>
            </div>
            {/* Samples progress bar */}
            <div className="mt-2">
              <div className="flex justify-between text-[10px] text-gray-600 mb-1">
                <span>Training samples</span>
                <span className="font-mono">{s.ml_samples_collected} / 20</span>
              </div>
              <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                <div
                  className={clsx('h-full rounded-full transition-all', s.ml_model_trained ? 'bg-accent-green' : 'bg-yellow-400')}
                  style={{ width: `${Math.min(100, (s.ml_samples_collected / 20) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Response time bar chart */}
      {barData.length > 0 && (
        <div className="card">
          <h3 className="font-display font-semibold text-white text-sm mb-4 flex items-center gap-2">
            <TrendingUp size={15} className="text-accent-blue" />
            Response Time by Endpoint (last 1h)
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={barData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#6b7280' }} />
              <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11, color: '#6b7280' }} />
              <Bar dataKey="avg_ms" name="Avg ms" fill="#4cc9f0" radius={[3,3,0,0]} />
              <Bar dataKey="max_ms" name="Max ms" fill="#7c3aed" radius={[3,3,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Anomaly scatter */}
      {scatterData.length > 0 && (
        <div className="card">
          <h3 className="font-display font-semibold text-white text-sm mb-1 flex items-center gap-2">
            <AlertOctagon size={15} className="text-red-400" />
            Anomaly Distribution — Response Time vs Anomaly Score
          </h3>
          <p className="text-xs text-gray-500 mb-4 font-mono">Each point is an ML-detected anomalous request</p>
          <ResponsiveContainer width="100%" height={200}>
            <ScatterChart margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e" />
              <XAxis dataKey="x" name="Index" tick={{ fontSize: 10, fill: '#6b7280' }} hide />
              <YAxis dataKey="y" name="Response ms" tick={{ fontSize: 10, fill: '#6b7280' }} />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#2a2a3a' }} />
              <Scatter name="Anomalies" data={scatterData} fill="#ff4d6d" opacity={0.7} />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      )}

      {scatterData.length === 0 && barData.length === 0 && (
        <div className="card text-center py-12">
          <Brain size={32} className="text-gray-600 mx-auto mb-3" />
          <p className="text-gray-500 text-sm">No analytics data yet. Wait for the monitor to collect metrics.</p>
        </div>
      )}
    </div>
  )
}
