import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  Loader2,
  FileText,
  Users,
  Target,
  DollarSign,
  AlertTriangle,
  ChevronUp,
  ChevronDown,
  ArrowUpDown,
} from 'lucide-react'
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts'
import api from '../api/client'
import { useProject } from '../hooks/useProjects'
import type { AnalyticsData } from '../types'

const TEAL = '#595F39'
const TEAL_LIGHT = '#7A8050'
const WARM = '#A0522D'

type SortKey = 'accuracy' | 'avg_time_ms' | 'total_labeled'

export default function Dashboard() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: project } = useProject(id!)

  // Page title
  useEffect(() => {
    document.title = project ? `${project.name} Dashboard — LabelForge` : 'Dashboard — LabelForge'
  }, [project])

  const { data: analytics, isLoading } = useQuery<AnalyticsData>({
    queryKey: ['analytics', id],
    queryFn: async () => {
      const { data } = await api.get(`/projects/${id}/analytics`)
      return data
    },
    enabled: !!id,
  })

  const [sortKey, setSortKey] = useState<SortKey>('accuracy')
  const [sortAsc, setSortAsc] = useState(false)

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc)
    else { setSortKey(key); setSortAsc(false) }
  }

  if (isLoading || !analytics) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-[#1B1B1B66]" />
      </div>
    )
  }

  const { progress, quality, cost_comparison, difficulty_distribution, annotator_rankings } = analytics

  // Pie data
  const pieData = [
    { name: 'Auto-Approved', value: progress.auto_approved, color: TEAL },
    { name: 'Human Labeled', value: progress.human_labeled, color: TEAL_LIGHT },
    { name: 'Pending', value: progress.pending + progress.in_review, color: '#C4C5BA' },
  ].filter(d => d.value > 0)

  // Difficulty data
  const diffData = [
    { name: 'Easy', count: difficulty_distribution.easy, fill: TEAL },
    { name: 'Medium', count: difficulty_distribution.medium, fill: '#B8860B' },
    { name: 'Hard', count: difficulty_distribution.hard, fill: WARM },
  ]

  // Cost data
  const costData = [
    { name: 'AI-Assisted', cost: cost_comparison.ai_assisted_cost, fill: TEAL },
    { name: 'Manual Only', cost: cost_comparison.manual_only_cost, fill: '#C4C5BA' },
  ]

  // Sort rankings
  const sorted = [...annotator_rankings].sort((a, b) => {
    const diff = a[sortKey] - b[sortKey]
    return sortAsc ? diff : -diff
  })

  const accColor = (v: number) => v >= 0.85 ? 'text-[#595F39]' : v >= 0.7 ? 'text-[#B8860B]' : 'text-[#A0522D]'

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return <ArrowUpDown className="w-3 h-3 text-[#1B1B1B66]" />
    return sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
  }

  return (
    <div>
      <button
        onClick={() => navigate(`/projects/${id}`)}
        className="flex items-center gap-1.5 text-sm text-[#1B1B1B66] hover:text-[#1B1B1B] mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Project
      </button>

      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-[#1B1B1B] mb-1">{project?.name} — Dashboard</h1>
        <p className="text-sm text-[#1B1B1B66]">Analytics and quality metrics overview</p>
      </div>

      {/* Row 1: Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-1.5">
            <FileText className="w-4 h-4 text-[#1B1B1B99]" />
            <span className="text-xs text-[#1B1B1B66]">Total Items</span>
          </div>
          <p className="text-2xl font-semibold text-[#1B1B1B]">{progress.total}</p>
        </div>
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-1.5">
            <Users className="w-4 h-4 text-[#595F39]" />
            <span className="text-xs text-[#1B1B1B66]">Human Labeled</span>
          </div>
          <p className="text-2xl font-semibold text-[#1B1B1B]">
            {progress.human_labeled}
            <span className="text-sm font-normal text-[#1B1B1B66] ml-1.5">
              {progress.total > 0 ? `${Math.round(progress.human_labeled / progress.total * 100)}%` : ''}
            </span>
          </p>
        </div>
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-1.5">
            <Target className="w-4 h-4 text-[#595F39]" />
            <span className="text-xs text-[#1B1B1B66]">Avg Accuracy</span>
          </div>
          <p className={`text-2xl font-semibold ${accColor(quality.avg_accuracy)}`}>
            {quality.avg_accuracy > 0 ? `${(quality.avg_accuracy * 100).toFixed(1)}%` : '—'}
          </p>
        </div>
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-1.5">
            <DollarSign className="w-4 h-4 text-[#595F39]" />
            <span className="text-xs text-[#1B1B1B66]">Cost Savings</span>
          </div>
          <p className="text-2xl font-semibold text-[#595F39]">
            {cost_comparison.savings_pct}%
          </p>
        </div>
      </div>

      {/* Row 2: Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* Progress pie */}
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#1B1B1B] mb-4">Progress Breakdown</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={85}
                paddingAngle={3}
                dataKey="value"
                stroke="none"
              >
                {pieData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: '#fff', border: '1px solid #C4C5BA', borderRadius: 12, fontSize: 13 }}
                formatter={(value) => [`${value} items`]}
              />
              <Legend
                verticalAlign="bottom"
                iconType="circle"
                iconSize={8}
                formatter={(value: string) => <span className="text-xs text-[#1B1B1B99]">{value}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Difficulty distribution */}
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#1B1B1B] mb-4">Difficulty Distribution</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={diffData} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#C4C5BA" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 12, fill: '#1B1B1B66' }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: '#1B1B1B99' }} axisLine={false} tickLine={false} width={60} />
              <Tooltip
                contentStyle={{ background: '#fff', border: '1px solid #C4C5BA', borderRadius: 12, fontSize: 13 }}
                formatter={(value) => [`${value} items`]}
              />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={28}>
                {diffData.map((entry, i) => (
                  <Cell key={i} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Row 3: Cost comparison */}
      <div className="bg-white border border-[#C4C5BA] rounded-xl p-5 mb-6">
        <h3 className="text-sm font-semibold text-[#1B1B1B] mb-1">Cost Comparison</h3>
        <p className="text-xs text-[#1B1B1B66] mb-4">AI-assisted annotation vs fully manual approach</p>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={costData} margin={{ left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#C4C5BA" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#1B1B1B99' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 12, fill: '#1B1B1B66' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
            <Tooltip
              contentStyle={{ background: '#fff', border: '1px solid #C4C5BA', borderRadius: 12, fontSize: 13 }}
              formatter={(value) => [`$${Number(value).toFixed(2)}`]}
            />
            <Bar dataKey="cost" radius={[6, 6, 0, 0]} barSize={60}>
              {costData.map((entry, i) => (
                <Cell key={i} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Row 4: Leaderboard */}
      <div className="bg-white border border-[#C4C5BA] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#C4C5BA]">
          <h3 className="text-sm font-semibold text-[#1B1B1B]">Annotator Leaderboard</h3>
        </div>
        {sorted.length === 0 ? (
          <div className="text-center py-12 text-[#1B1B1B66] text-sm">No annotations yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#1B1B1B66] border-b border-[#C4C5BA]">
                  <th className="px-5 py-3 font-medium w-12">#</th>
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Tier</th>
                  <th className="px-5 py-3 font-medium cursor-pointer select-none" onClick={() => handleSort('accuracy')}>
                    <span className="flex items-center gap-1">Accuracy <SortIcon col="accuracy" /></span>
                  </th>
                  <th className="px-5 py-3 font-medium cursor-pointer select-none" onClick={() => handleSort('avg_time_ms')}>
                    <span className="flex items-center gap-1">Avg Time <SortIcon col="avg_time_ms" /></span>
                  </th>
                  <th className="px-5 py-3 font-medium cursor-pointer select-none" onClick={() => handleSort('total_labeled')}>
                    <span className="flex items-center gap-1">Labeled <SortIcon col="total_labeled" /></span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((a, i) => (
                  <tr
                    key={a.annotator_id}
                    onClick={() => navigate(`/annotators/${a.annotator_id}`)}
                    className="border-b border-[#C4C5BA] last:border-0 hover:bg-[#595F3908] transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3.5 text-[#1B1B1B66] font-medium">{i + 1}</td>
                    <td className="px-5 py-3.5 text-[#1B1B1B] font-medium">
                      <span className="flex items-center gap-2">
                        {a.display_name}
                        {a.flagged && <AlertTriangle className="w-3.5 h-3.5 text-[#A0522D]" />}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`text-xs px-2.5 py-1 rounded-full ${
                        a.tier === 'expert' ? 'bg-[#595F3914] text-[#595F39]' :
                        a.tier === 'standard' ? 'bg-[#E4E4DE] text-[#1B1B1B99]' :
                        'bg-[#E4E4DE] text-[#1B1B1B66]'
                      }`}>
                        {a.tier}
                      </span>
                    </td>
                    <td className={`px-5 py-3.5 font-medium ${accColor(a.accuracy)}`}>
                      {(a.accuracy * 100).toFixed(1)}%
                    </td>
                    <td className="px-5 py-3.5 text-[#1B1B1B99]">
                      {(a.avg_time_ms / 1000).toFixed(1)}s
                    </td>
                    <td className="px-5 py-3.5 text-[#1B1B1B99]">{a.total_labeled}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
