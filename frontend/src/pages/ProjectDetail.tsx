import { useState, useRef, useCallback, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Upload, Trash2, Loader2, FileText, Clock, CheckCircle2, Sparkles, Zap, Brain, AlertTriangle, Play, Shield, ShieldAlert, BarChart3 } from 'lucide-react'
import { useProject, useDeleteProject, useUploadDataset } from '../hooks/useProjects'
import { useItems } from '../hooks/useItems'
import { useQueryClient, useQuery } from '@tanstack/react-query'
import { useToast } from '../components/Toast'
import api from '../api/client'
import type { PrelabelProgress, PrelabelResult, JudgeProgress, JudgeResult, QualityMetrics } from '../types'

const STATUS_BADGE: Record<string, string> = {
  pending: 'bg-[#E4E4DE] text-[#1B1B1B99]',
  in_review: 'bg-[#C4C5BA40] text-[#1B1B1B99]',
  labeled: 'bg-[#595F39] text-white',
  auto_approved: 'bg-[#C4C5BA40] text-[#595F39]',
}
const DIFFICULTY_BADGE: Record<string, string> = {
  easy: 'bg-[#595F3914] text-[#595F39]',
  medium: 'bg-[#B8860B1A] text-[#B8860B]',
  hard: 'bg-[#A0522D1A] text-[#A0522D]',
}

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const { data: project, isLoading: projectLoading } = useProject(id!)
  const [page, setPage] = useState(0)
  const [statusFilter, setStatusFilter] = useState<string>('')
  const pageSize = 20
  const { data: items, isLoading: itemsLoading } = useItems(id!, { status: statusFilter || undefined, skip: page * pageSize, limit: pageSize })
  const deleteProject = useDeleteProject()
  const uploadDataset = useUploadDataset(id!)
  const [uploadMsg, setUploadMsg] = useState<string | null>(null)

  const [prelabeling, setPrelabeling] = useState(false)
  const [prelabelProgress, setPrelabelProgress] = useState<PrelabelProgress | null>(null)
  const [prelabelResult, setPrelabelResult] = useState<PrelabelResult | null>(null)
  const [judging, setJudging] = useState(false)
  const [judgeProgress, setJudgeProgress] = useState<JudgeProgress | null>(null)
  const [judgeResult, setJudgeResult] = useState<JudgeResult | null>(null)

  const { data: qualityMetrics, refetch: refetchQuality } = useQuery<QualityMetrics>({
    queryKey: ['quality', id],
    queryFn: async () => { const { data } = await api.get(`/projects/${id}/quality`); return data },
    enabled: !!id && (project?.stats.labeled ?? 0) > 0,
  })

  useEffect(() => { if (project) document.title = `${project.name} — LabelForge` }, [project])

  async function streamSSE(url: string, onProgress: (data: Record<string, unknown>) => void, onComplete: (data: Record<string, unknown>) => void) {
    const response = await fetch(url, { method: 'POST' })
    if (!response.ok) { const err = await response.json(); throw new Error(err.detail || 'Request failed') }
    const reader = response.body?.getReader()
    const decoder = new TextDecoder()
    if (!reader) return
    let buffer = ''
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = JSON.parse(line.slice(6))
          if (data.total_processed !== undefined || data.judged_count !== undefined) onComplete(data)
          else if (data.current !== undefined) onProgress(data)
        }
      }
    }
  }

  const startPrelabel = useCallback(async () => {
    setPrelabeling(true); setPrelabelProgress(null); setPrelabelResult(null)
    try {
      await streamSSE(`/api/projects/${id}/prelabel`,
        (d) => setPrelabelProgress(d as unknown as PrelabelProgress),
        (d) => setPrelabelResult(d as unknown as PrelabelResult))
      toast('Pre-labeling complete')
    } catch (err) { toast('Pre-labeling failed', 'error') }
    finally { setPrelabeling(false); queryClient.invalidateQueries({ queryKey: ['projects', id] }); queryClient.invalidateQueries({ queryKey: ['items', id] }) }
  }, [id, queryClient, toast])

  const startJudge = useCallback(async () => {
    setJudging(true); setJudgeProgress(null); setJudgeResult(null)
    try {
      await streamSSE(`/api/projects/${id}/judge`,
        (d) => setJudgeProgress(d as unknown as JudgeProgress),
        (d) => setJudgeResult(d as unknown as JudgeResult))
      toast('Quality check complete')
    } catch (err) { toast('Quality check failed', 'error') }
    finally { setJudging(false); refetchQuality(); queryClient.invalidateQueries({ queryKey: ['items', id] }) }
  }, [id, queryClient, refetchQuality, toast])

  if (projectLoading) {
    return (
      <div className="space-y-6">
        <div className="h-5 w-32 bg-[#C4C5BA4D] rounded animate-pulse" />
        <div className="h-8 w-64 bg-[#C4C5BA4D] rounded animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="bg-white border border-[#C4C5BA] rounded-xl p-5 h-20 animate-pulse" />)}
        </div>
        <div className="bg-white border border-[#C4C5BA] rounded-xl h-96 animate-pulse" />
      </div>
    )
  }

  if (!project) return <div className="text-center py-20 text-[#1B1B1B66]">Project not found.</div>

  async function handleUpload(file: File) {
    setUploadMsg(null)
    const result = await uploadDataset.mutateAsync(file)
    setUploadMsg(`Uploaded ${result.items_created} items successfully.`)
    toast(`Uploaded ${result.items_created} items`)
  }

  async function handleDelete() {
    if (!confirm('Delete this project and all its items?')) return
    await deleteProject.mutateAsync(project!.id); navigate('/')
  }

  const stats = [
    { label: 'Total Items', value: project.stats.total_items, icon: FileText, color: 'text-[#1B1B1B99]' },
    { label: 'Pending', value: project.stats.pending, icon: Clock, color: 'text-[#1B1B1B99]' },
    { label: 'Labeled', value: project.stats.labeled, icon: CheckCircle2, color: 'text-[#595F39]' },
    { label: 'Auto-Approved', value: project.stats.auto_approved, icon: Sparkles, color: 'text-[#595F39]' },
  ]

  const prelabelPct = prelabelProgress ? Math.round((prelabelProgress.current / prelabelProgress.total) * 100) : 0
  const judgePct = judgeProgress ? Math.round((judgeProgress.current / judgeProgress.total) * 100) : 0

  return (
    <div>
      <button onClick={() => navigate('/')} className="flex items-center gap-1.5 text-sm text-[#1B1B1B66] hover:text-[#1B1B1B] mb-6 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Projects
      </button>

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-[#1B1B1B] mb-1">{project.name}</h1>
          <p className="text-[#1B1B1B99] text-sm leading-relaxed">{project.description}</p>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {project.label_options.map((label) => (
              <span key={label} className="text-xs bg-[#E4E4DE] text-[#1B1B1B99] px-2.5 py-0.5 rounded-md">{label}</span>
            ))}
          </div>
        </div>
        <div className="flex gap-2 shrink-0 flex-wrap">
          <Link to={`/projects/${id}/annotate`} className="inline-flex items-center gap-1.5 text-sm bg-[#595F39] hover:bg-[#4A4F2F] text-white px-4 py-2 rounded-lg transition-all duration-200 hover:scale-[1.02] font-medium">
            <Play className="w-4 h-4" /> Annotate
          </Link>
          <Link to={`/projects/${id}/dashboard`} className="inline-flex items-center gap-1.5 text-sm border border-[#C4C5BA] text-[#1B1B1B99] hover:bg-[#E4E4DE] px-4 py-2 rounded-lg transition-colors">
            <BarChart3 className="w-4 h-4" /> Dashboard
          </Link>
          <button onClick={startJudge} disabled={judging || project.stats.labeled === 0}
            className="inline-flex items-center gap-1.5 text-sm border border-[#595F39] text-[#595F39] hover:bg-[#595F3908] disabled:border-[#C4C5BA] disabled:text-[#1B1B1B66] px-4 py-2 rounded-lg transition-all duration-200">
            {judging ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
            {judging ? 'Judging...' : 'Quality Check'}
          </button>
          <button onClick={startPrelabel} disabled={prelabeling || project.stats.pending === 0}
            className="inline-flex items-center gap-1.5 text-sm text-[#1B1B1B99] hover:bg-[#E4E4DE] disabled:text-[#C4C5BA] px-3 py-2 rounded-lg transition-colors">
            {prelabeling ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />} Pre-label
          </button>
          <button onClick={() => fileInputRef.current?.click()} disabled={uploadDataset.isPending}
            className="inline-flex items-center text-sm text-[#1B1B1B99] hover:bg-[#E4E4DE] px-3 py-2 rounded-lg transition-colors">
            {uploadDataset.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          </button>
          <button onClick={handleDelete} disabled={deleteProject.isPending}
            className="inline-flex items-center text-sm text-[#A0522D] hover:bg-[#A0522D1A] px-3 py-2 rounded-lg transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
          <input ref={fileInputRef} type="file" accept=".csv,.json" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f); e.target.value = '' }} className="hidden" />
        </div>
      </div>

      {uploadMsg && <div className="bg-[#595F3914] border border-[#595F3940] text-[#595F39] text-sm px-4 py-2.5 rounded-xl mb-5">{uploadMsg}</div>}

      {/* Prelabel progress */}
      {prelabeling && prelabelProgress && (
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-5 mb-5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-sm text-[#1B1B1B] flex items-center gap-2 font-medium"><Brain className="w-4 h-4 text-[#595F39] animate-pulse" /> Pre-labeling with gpt-4o-mini</span>
            <span className="text-sm text-[#1B1B1B66]">{prelabelProgress.current} / {prelabelProgress.total}</span>
          </div>
          <div className="w-full bg-[#E4E4DE] rounded-full h-2 mb-2.5"><div className="bg-[#595F39] h-2 rounded-full transition-all duration-300" style={{ width: `${prelabelPct}%` }} /></div>
          <div className="flex gap-4 text-xs text-[#1B1B1B66]">
            <span className="text-[#595F39]">{prelabelProgress.auto_approved} auto-approved</span>
            <span>{prelabelProgress.needs_review} need review</span>
          </div>
        </div>
      )}
      {prelabelResult && !prelabeling && (
        <div className="bg-white border border-[#595F3940] rounded-xl p-5 mb-5">
          <div className="flex items-center gap-2 mb-4"><Zap className="w-4 h-4 text-[#595F39]" /><span className="text-sm font-semibold text-[#1B1B1B]">Pre-labeling Complete</span></div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div><p className="text-xs text-[#1B1B1B66]">Processed</p><p className="text-xl font-semibold text-[#1B1B1B]">{prelabelResult.total_processed}</p></div>
            <div><p className="text-xs text-[#1B1B1B66]">Auto-Approved</p><p className="text-xl font-semibold text-[#595F39]">{prelabelResult.auto_approved}</p></div>
            <div><p className="text-xs text-[#1B1B1B66]">Need Review</p><p className="text-xl font-semibold text-[#1B1B1B]">{prelabelResult.needs_review}</p></div>
            <div><p className="text-xs text-[#1B1B1B66]">Avg Confidence</p><p className="text-xl font-semibold text-[#1B1B1B]">{(prelabelResult.avg_confidence * 100).toFixed(1)}%</p></div>
          </div>
        </div>
      )}

      {/* Judge progress */}
      {judging && judgeProgress && (
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-5 mb-5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-sm text-[#1B1B1B] flex items-center gap-2 font-medium"><Shield className="w-4 h-4 text-[#595F39] animate-pulse" /> Running quality check</span>
            <span className="text-sm text-[#1B1B1B66]">{judgeProgress.current} / {judgeProgress.total}</span>
          </div>
          <div className="w-full bg-[#E4E4DE] rounded-full h-2 mb-2.5"><div className="bg-[#595F39] h-2 rounded-full transition-all duration-300" style={{ width: `${judgePct}%` }} /></div>
          <div className="flex gap-4 text-xs text-[#1B1B1B66]">
            <span className="text-[#595F39]">{judgeProgress.correct} correct</span>
            <span className="text-[#A0522D]">{judgeProgress.incorrect} incorrect</span>
            <span>{judgeProgress.ambiguous} ambiguous</span>
          </div>
        </div>
      )}
      {judgeResult && !judging && (
        <div className="bg-white border border-[#595F3940] rounded-xl p-5 mb-5">
          <div className="flex items-center gap-2 mb-4"><Shield className="w-4 h-4 text-[#595F39]" /><span className="text-sm font-semibold text-[#1B1B1B]">Quality Check Complete</span></div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div><p className="text-xs text-[#1B1B1B66]">Judged</p><p className="text-xl font-semibold text-[#1B1B1B]">{judgeResult.judged_count}</p></div>
            <div><p className="text-xs text-[#1B1B1B66]">Correct</p><p className="text-xl font-semibold text-[#595F39]">{judgeResult.correct_pct}%</p></div>
            <div><p className="text-xs text-[#1B1B1B66]">Incorrect</p><p className="text-xl font-semibold text-[#A0522D]">{judgeResult.incorrect_pct}%</p></div>
            <div><p className="text-xs text-[#1B1B1B66]">Ambiguous</p><p className="text-xl font-semibold text-[#1B1B1B99]">{judgeResult.ambiguous_pct}%</p></div>
          </div>
        </div>
      )}

      {/* Quality metrics */}
      {qualityMetrics && qualityMetrics.judged_count > 0 && !judging && !judgeResult && (
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-5 mb-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2"><Shield className="w-4 h-4 text-[#595F39]" /><span className="text-sm font-semibold text-[#1B1B1B]">Quality Metrics</span></div>
            {qualityMetrics.flagged_count > 0 && (
              <span className="text-xs bg-[#A0522D1A] text-[#A0522D] px-2.5 py-1 rounded-full flex items-center gap-1"><ShieldAlert className="w-3 h-3" /> {qualityMetrics.flagged_count} flagged</span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
            <div><p className="text-xs text-[#1B1B1B66]">Avg Accuracy</p><p className="text-xl font-semibold text-[#1B1B1B]">{(qualityMetrics.avg_accuracy * 100).toFixed(1)}%</p></div>
            <div><p className="text-xs text-[#1B1B1B66]">Judge Correct Rate</p><p className="text-xl font-semibold text-[#595F39]">{(qualityMetrics.judge_correct_rate * 100).toFixed(1)}%</p></div>
            <div><p className="text-xs text-[#1B1B1B66]">Agreement Rate</p><p className="text-xl font-semibold text-[#1B1B1B]">{(qualityMetrics.agreement_rate * 100).toFixed(1)}%</p></div>
            <div><p className="text-xs text-[#1B1B1B66]">Tiers</p><div className="flex gap-1 mt-1">{Object.entries(qualityMetrics.tier_distribution).map(([t,c]) => c > 0 && <span key={t} className="text-xs bg-[#E4E4DE] text-[#1B1B1B99] px-2 py-0.5 rounded-full">{c} {t}</span>)}</div></div>
          </div>
          {qualityMetrics.flagged_annotators.length > 0 && (
            <div className="border-t border-[#C4C5BA40] pt-3">
              <p className="text-xs text-[#1B1B1B66] mb-2 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Flagged Annotators</p>
              {qualityMetrics.flagged_annotators.map((fa) => (
                <div key={fa.annotator_id} className="flex items-center justify-between text-xs bg-[#A0522D08] rounded-lg px-3 py-2 mb-1">
                  <div className="flex items-center gap-2"><ShieldAlert className="w-3.5 h-3.5 text-[#A0522D]" /><span className="text-[#1B1B1B] font-medium">{fa.display_name}</span></div>
                  <div className="flex items-center gap-3 text-[#1B1B1B66]">
                    <span>Accuracy: {(Math.max(fa.accuracy_vs_ground_truth, fa.accuracy_vs_llm_judge) * 100).toFixed(0)}%</span>
                    {fa.reasons.map(r => <span key={r} className="text-[#A0522D] bg-[#A0522D1A] px-1.5 py-0.5 rounded">{r === 'low_accuracy' ? 'low accuracy' : 'too fast'}</span>)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        {stats.map((s) => (
          <div key={s.label} className="bg-white border border-[#C4C5BA] rounded-xl p-5">
            <div className="flex items-center gap-2 mb-1.5"><s.icon className={`w-4 h-4 ${s.color}`} /><span className="text-xs text-[#1B1B1B66]">{s.label}</span></div>
            <p className="text-2xl font-semibold text-[#1B1B1B]">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Items table */}
      <div className="bg-white border border-[#C4C5BA] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#C4C5BA] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#1B1B1B]">Items</h2>
          <div className="flex gap-1">
            {['', 'pending', 'auto_approved', 'labeled', 'in_review'].map((s) => (
              <button key={s} onClick={() => { setStatusFilter(s); setPage(0) }}
                className={`text-xs px-2.5 py-1 rounded-lg transition-all duration-200 ${statusFilter === s ? 'bg-[#595F3914] text-[#595F39] font-medium' : 'text-[#1B1B1B66] hover:text-[#1B1B1B] hover:bg-[#E4E4DE]'}`}>
                {s ? s.replace('_', ' ') : 'all'}
              </button>
            ))}
          </div>
        </div>
        {itemsLoading ? (
          <div className="p-5 space-y-3">{[1,2,3,4,5].map(i => <div key={i} className="h-10 bg-[#C4C5BA4D] rounded animate-pulse" />)}</div>
        ) : !items || items.length === 0 ? (
          <div className="text-center py-16 text-[#1B1B1B66] text-sm">{statusFilter ? `No ${statusFilter.replace('_', ' ')} items.` : 'No items yet. Upload a dataset to get started.'}</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-[#1B1B1B66] border-b border-[#C4C5BA]">
                  <th className="px-5 py-3 font-medium w-[35%]">Text</th><th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3 font-medium">Prediction</th><th className="px-5 py-3 font-medium">Confidence</th><th className="px-5 py-3 font-medium">Difficulty</th><th className="px-5 py-3 font-medium">Judge</th><th className="px-5 py-3 font-medium">Truth</th>
                </tr></thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="border-b border-[#C4C5BA40] last:border-0 hover:bg-[#C4C5BA1A] transition-colors">
                      <td className="px-5 py-3.5 text-[#1B1B1B]"><div className="truncate max-w-xs">{item.text}</div></td>
                      <td className="px-5 py-3.5"><span className={`text-xs px-2.5 py-1 rounded-full whitespace-nowrap ${STATUS_BADGE[item.status] || ''}`}>{item.status.replace('_', ' ')}</span></td>
                      <td className="px-5 py-3.5 text-[#1B1B1B99] text-xs">{item.llm_prediction?.label || '-'}</td>
                      <td className="px-5 py-3.5">{item.llm_prediction ? (
                        <div className="flex items-center gap-2">
                          <div className="w-14 bg-[#E4E4DE] rounded-full h-1.5"><div className="h-1.5 rounded-full bg-[#595F39]" style={{ width: `${item.llm_prediction.confidence * 100}%`, opacity: item.llm_prediction.confidence >= 0.8 ? 1 : 0.5 }} /></div>
                          <span className="text-xs text-[#1B1B1B66]">{(item.llm_prediction.confidence * 100).toFixed(0)}%</span>
                        </div>
                      ) : <span className="text-xs text-[#1B1B1B66]">-</span>}</td>
                      <td className="px-5 py-3.5">{item.difficulty ? <span className={`text-xs px-2.5 py-1 rounded-full ${DIFFICULTY_BADGE[item.difficulty]}`}>{item.difficulty}</span> : <span className="text-xs text-[#1B1B1B66]">-</span>}</td>
                      <td className="px-5 py-3.5">{item.llm_judge ? (
                        <span className={`text-xs px-2.5 py-1 rounded-full ${item.llm_judge.label === 'correct' ? 'bg-[#595F3914] text-[#595F39]' : item.llm_judge.label === 'incorrect' ? 'bg-[#A0522D1A] text-[#A0522D]' : 'bg-[#E4E4DE] text-[#1B1B1B99]'}`}>{item.llm_judge.label}</span>
                      ) : <span className="text-xs text-[#1B1B1B66]">-</span>}</td>
                      <td className="px-5 py-3.5 text-[#1B1B1B66] text-xs">{item.ground_truth || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between px-5 py-3 border-t border-[#C4C5BA]">
              <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0} className="text-xs text-[#1B1B1B66] hover:text-[#1B1B1B] disabled:opacity-30 transition-colors">Previous</button>
              <span className="text-xs text-[#1B1B1B66]">Page {page + 1}</span>
              <button onClick={() => setPage(p => p + 1)} disabled={!items || items.length < pageSize} className="text-xs text-[#1B1B1B66] hover:text-[#1B1B1B] disabled:opacity-30 transition-colors">Next</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
