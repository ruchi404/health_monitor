import React, { useEffect, useState } from 'react'
import { fetchEndpoints, createEndpoint, deleteEndpoint, toggleEndpoint } from '../utils/api'
import { Plus, Trash2, ToggleLeft, ToggleRight, Server, ExternalLink } from 'lucide-react'
import clsx from 'clsx'

const STATUS_COLOR = { healthy: 'text-accent-green bg-accent-green/10', degraded: 'text-yellow-400 bg-yellow-400/10', down: 'text-red-400 bg-red-400/10', unknown: 'text-gray-500 bg-gray-500/10' }

export default function Endpoints() {
  const [endpoints, setEndpoints] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', url: '', method: 'GET', description: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    try { setEndpoints(await fetchEndpoints()) } catch {}
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!form.name || !form.url) { setError('Name and URL are required.'); return }
    setSubmitting(true); setError('')
    try {
      await createEndpoint(form)
      setForm({ name: '', url: '', method: 'GET', description: '' })
      setShowForm(false)
      await load()
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to create endpoint')
    }
    setSubmitting(false)
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this endpoint and all its metrics?')) return
    await deleteEndpoint(id)
    await load()
  }

  const handleToggle = async (ep) => {
    await toggleEndpoint(ep.id, !ep.is_active)
    await load()
  }

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">Endpoints</h2>
          <p className="text-sm text-gray-500 mt-0.5">Add and manage APIs to monitor</p>
        </div>
        <button onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent-green/10 border border-accent-green/30 text-accent-green text-sm font-medium hover:bg-accent-green/20 transition-colors">
          <Plus size={15} />
          Add Endpoint
        </button>
      </div>

      {/* Add form */}
      {showForm && (
        <form onSubmit={handleCreate} className="card border-accent-green/20 animate-slide-up space-y-4">
          <h3 className="font-display font-semibold text-white text-sm">New Endpoint</h3>
          {error && <p className="text-red-400 text-xs font-mono bg-red-500/10 px-3 py-2 rounded">{error}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Name *</label>
              <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                placeholder="My API endpoint"
                className="w-full bg-bg-primary border border-bg-border rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-accent-green/50" />
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">HTTP Method</label>
              <select value={form.method} onChange={e => setForm(p => ({ ...p, method: e.target.value }))}
                className="w-full bg-bg-primary border border-bg-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent-green/50">
                {['GET','POST','PUT','DELETE','PATCH','HEAD'].map(m => <option key={m}>{m}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs text-gray-400 mb-1 block">URL *</label>
            <input value={form.url} onChange={e => setForm(p => ({ ...p, url: e.target.value }))}
              placeholder="https://api.example.com/health"
              className="w-full bg-bg-primary border border-bg-border rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-accent-green/50 font-mono" />
          </div>
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Description (optional)</label>
            <input value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
              placeholder="Brief description of what this endpoint does"
              className="w-full bg-bg-primary border border-bg-border rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-accent-green/50" />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="submit" disabled={submitting}
              className="px-4 py-2 rounded-lg bg-accent-green text-black text-sm font-semibold hover:bg-accent-green/90 transition-colors disabled:opacity-50">
              {submitting ? 'Creating…' : 'Create Endpoint'}
            </button>
            <button type="button" onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-bg-border text-gray-400 text-sm hover:text-white transition-colors">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Endpoints table */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-5 h-5 border-2 border-accent-green/30 border-t-accent-green rounded-full animate-spin" />
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-bg-border">
                <th className="text-left text-xs text-gray-500 font-medium px-5 py-3">Endpoint</th>
                <th className="text-left text-xs text-gray-500 font-medium px-4 py-3 hidden md:table-cell">Method</th>
                <th className="text-left text-xs text-gray-500 font-medium px-4 py-3">Status</th>
                <th className="text-left text-xs text-gray-500 font-medium px-4 py-3 hidden lg:table-cell">Description</th>
                <th className="text-right text-xs text-gray-500 font-medium px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-bg-border">
              {endpoints.map(ep => (
                <tr key={ep.id} className={clsx('hover:bg-white/5 transition-colors', !ep.is_active && 'opacity-50')}>
                  <td className="px-5 py-3.5">
                    <p className="text-white font-medium">{ep.name}</p>
                    <p className="text-[11px] text-gray-600 font-mono truncate max-w-xs">{ep.url}</p>
                  </td>
                  <td className="px-4 py-3.5 hidden md:table-cell">
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/5 text-gray-400">{ep.method}</span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={clsx('text-xs font-mono px-2 py-0.5 rounded capitalize', STATUS_COLOR[ep.status] || 'text-gray-500 bg-gray-500/10')}>
                      {ep.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 hidden lg:table-cell">
                    <p className="text-xs text-gray-500 truncate max-w-xs">{ep.description || '—'}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-2">
                      <a href={ep.url} target="_blank" rel="noopener noreferrer"
                        className="p-1.5 rounded hover:bg-white/10 text-gray-500 hover:text-white transition-colors">
                        <ExternalLink size={13} />
                      </a>
                      <button onClick={() => handleToggle(ep)}
                        className="p-1.5 rounded hover:bg-white/10 text-gray-500 hover:text-accent-green transition-colors">
                        {ep.is_active ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                      </button>
                      <button onClick={() => handleDelete(ep.id)}
                        className="p-1.5 rounded hover:bg-red-500/10 text-gray-500 hover:text-red-400 transition-colors">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {endpoints.length === 0 && (
                <tr><td colSpan={5} className="text-center py-10 text-gray-600 text-sm">No endpoints yet. Add one above.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
