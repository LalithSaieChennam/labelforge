import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  Loader2,
  Clock,
  Target,
  CheckCircle2,
  Shield,
} from 'lucide-react'
import api from '../api/client'
import type { AnnotatorProfile as ProfileType } from '../types'

const TIER_BADGE: Record<string, string> = {
  new: 'bg-[#E4E4DE] text-[#1B1B1B66]',
  standard: 'bg-[#E4E4DE] text-[#1B1B1B99]',
  expert: 'bg-[#595F3914] text-[#595F39]',
}

const JUDGE_BADGE: Record<string, string> = {
  correct: 'bg-[#595F3914] text-[#595F39]',
  incorrect: 'bg-[#A0522D1A] text-[#A0522D]',
  ambiguous: 'bg-[#E4E4DE] text-[#1B1B1B99]',
}

export default function AnnotatorProfile() {
  const { annotatorId } = useParams<{ annotatorId: string }>()
  const navigate = useNavigate()

  const { data: profile, isLoading } = useQuery<ProfileType>({
    queryKey: ['annotator-profile', annotatorId],
    queryFn: async () => {
      const { data } = await api.get(`/annotators/${annotatorId}/profile`)
      return data
    },
    enabled: !!annotatorId,
  })

  // Page title
  useEffect(() => {
    document.title = profile ? `${profile.display_name} — LabelForge` : 'Annotator — LabelForge'
  }, [profile])

  if (isLoading || !profile) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-[#1B1B1B66]" />
      </div>
    )
  }

  const accGt = profile.stats.accuracy_vs_ground_truth
  const accJudge = profile.stats.accuracy_vs_llm_judge
  const bestAcc = Math.max(accGt, accJudge)

  return (
    <div className="max-w-4xl mx-auto">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-sm text-[#1B1B1B66] hover:text-[#1B1B1B] mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back
      </button>

      {/* Header */}
      <div className="bg-white border border-[#C4C5BA] rounded-xl p-6 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-2xl font-semibold text-[#1B1B1B]">{profile.display_name}</h1>
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${TIER_BADGE[profile.tier] || TIER_BADGE.new}`}>
                {profile.tier}
              </span>
            </div>
            <p className="text-sm text-[#1B1B1B66]">{profile.annotator_id}</p>
          </div>
          {bestAcc > 0 && (
            <div className="text-right">
              <p className="text-xs text-[#1B1B1B66]">Overall Accuracy</p>
              <p className={`text-3xl font-semibold ${
                bestAcc >= 0.85 ? 'text-[#595F39]' : bestAcc >= 0.7 ? 'text-[#B8860B]' : 'text-[#A0522D]'
              }`}>
                {(bestAcc * 100).toFixed(1)}%
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#595F39]" />
            <span className="text-xs text-[#1B1B1B66]">Total Labeled</span>
          </div>
          <p className="text-2xl font-semibold text-[#1B1B1B]">{profile.stats.total_labeled}</p>
        </div>
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-1.5">
            <Clock className="w-4 h-4 text-[#1B1B1B99]" />
            <span className="text-xs text-[#1B1B1B66]">Avg Time</span>
          </div>
          <p className="text-2xl font-semibold text-[#1B1B1B]">
            {profile.stats.avg_time_per_task_ms > 0 ? `${(profile.stats.avg_time_per_task_ms / 1000).toFixed(1)}s` : '—'}
          </p>
        </div>
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-1.5">
            <Target className="w-4 h-4 text-[#595F39]" />
            <span className="text-xs text-[#1B1B1B66]">vs Ground Truth</span>
          </div>
          <p className={`text-2xl font-semibold ${accGt > 0 ? (accGt >= 0.85 ? 'text-[#595F39]' : accGt >= 0.7 ? 'text-[#B8860B]' : 'text-[#A0522D]') : 'text-[#1B1B1B]'}`}>
            {accGt > 0 ? `${(accGt * 100).toFixed(1)}%` : '—'}
          </p>
        </div>
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-1.5">
            <Shield className="w-4 h-4 text-[#595F39]" />
            <span className="text-xs text-[#1B1B1B66]">vs LLM Judge</span>
          </div>
          <p className={`text-2xl font-semibold ${accJudge > 0 ? (accJudge >= 0.85 ? 'text-[#595F39]' : accJudge >= 0.7 ? 'text-[#B8860B]' : 'text-[#A0522D]') : 'text-[#1B1B1B]'}`}>
            {accJudge > 0 ? `${(accJudge * 100).toFixed(1)}%` : '—'}
          </p>
        </div>
      </div>

      {/* Tasks by difficulty */}
      <div className="bg-white border border-[#C4C5BA] rounded-xl p-5 mb-6">
        <h3 className="text-sm font-semibold text-[#1B1B1B] mb-4">Tasks by Difficulty</h3>
        <div className="grid grid-cols-3 gap-4">
          {(['easy', 'medium', 'hard'] as const).map((d) => {
            const val = profile.stats.tasks_by_difficulty[d]
            const total = profile.stats.total_labeled || 1
            const pct = Math.round((val / total) * 100)
            const color = d === 'easy' ? '#595F39' : d === 'medium' ? '#B8860B' : '#A0522D'
            return (
              <div key={d}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-[#1B1B1B99] capitalize">{d}</span>
                  <span className="text-xs text-[#1B1B1B66]">{val}</span>
                </div>
                <div className="w-full bg-[#E4E4DE] rounded-full h-2">
                  <div
                    className="h-2 rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: color }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Recent annotations */}
      <div className="bg-white border border-[#C4C5BA] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#C4C5BA]">
          <h3 className="text-sm font-semibold text-[#1B1B1B]">Recent Annotations</h3>
        </div>
        {profile.recent_annotations.length === 0 ? (
          <div className="text-center py-12 text-[#1B1B1B66] text-sm">No annotations yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#1B1B1B66] border-b border-[#C4C5BA]">
                  <th className="px-5 py-3 font-medium w-[40%]">Text</th>
                  <th className="px-5 py-3 font-medium">Label</th>
                  <th className="px-5 py-3 font-medium">Ground Truth</th>
                  <th className="px-5 py-3 font-medium">Judge</th>
                  <th className="px-5 py-3 font-medium">Time</th>
                  <th className="px-5 py-3 font-medium">Difficulty</th>
                </tr>
              </thead>
              <tbody>
                {profile.recent_annotations.map((ann, i) => {
                  const match = ann.ground_truth && ann.label === ann.ground_truth
                  return (
                    <tr key={i} className="border-b border-[#C4C5BA] last:border-0 hover:bg-[#595F3908] transition-colors">
                      <td className="px-5 py-3.5 text-[#1B1B1B]">
                        <div className="truncate max-w-xs">{ann.text}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`text-xs px-2.5 py-1 rounded-full ${
                          match === true ? 'bg-[#595F3914] text-[#595F39]' :
                          match === false ? 'bg-[#A0522D1A] text-[#A0522D]' :
                          'bg-[#E4E4DE] text-[#1B1B1B99]'
                        }`}>
                          {ann.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-[#1B1B1B66] text-xs">{ann.ground_truth || '—'}</td>
                      <td className="px-5 py-3.5">
                        {ann.judge_verdict ? (
                          <span className={`text-xs px-2.5 py-1 rounded-full ${JUDGE_BADGE[ann.judge_verdict] || ''}`}>
                            {ann.judge_verdict}
                          </span>
                        ) : <span className="text-xs text-[#1B1B1B66]">—</span>}
                      </td>
                      <td className="px-5 py-3.5 text-[#1B1B1B99] text-xs">{(ann.time_spent_ms / 1000).toFixed(1)}s</td>
                      <td className="px-5 py-3.5">
                        {ann.difficulty && (
                          <span className={`text-xs px-2.5 py-1 rounded-full ${
                            ann.difficulty === 'easy' ? 'bg-[#595F3914] text-[#595F39]' :
                            ann.difficulty === 'medium' ? 'bg-[#E4E4DE] text-[#1B1B1B99]' :
                            'bg-[#A0522D1A] text-[#A0522D]'
                          }`}>
                            {ann.difficulty}
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
