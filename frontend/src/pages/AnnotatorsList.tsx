import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Users } from 'lucide-react'
import { useAnnotators } from '../hooks/useAnnotators'

const TIER_BADGE: Record<string, string> = {
  new: 'bg-[#E4E4DE] text-[#1B1B1B66]',
  standard: 'bg-[#E4E4DE] text-[#1B1B1B99]',
  expert: 'bg-[#595F3914] text-[#595F39]',
}

export default function AnnotatorsList() {
  const { data: annotators, isLoading } = useAnnotators()

  // Page title
  useEffect(() => { document.title = 'Annotators — LabelForge' }, [])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-[#1B1B1B66]" />
      </div>
    )
  }

  if (!annotators || annotators.length === 0) {
    return (
      <div className="text-center py-20">
        <Users className="w-12 h-12 mx-auto text-[#1B1B1B66] mb-4" />
        <h2 className="text-xl font-semibold text-[#1B1B1B] mb-2">No annotators yet</h2>
        <p className="text-[#1B1B1B99]">Annotators are created when they start labeling a project.</p>
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-[#1B1B1B] mb-8">Annotators</h1>
      <div className="bg-white border border-[#C4C5BA] rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-[#1B1B1B66] border-b border-[#C4C5BA]">
              <th className="px-5 py-3 font-medium">Name</th>
              <th className="px-5 py-3 font-medium">Tier</th>
              <th className="px-5 py-3 font-medium">Labeled</th>
              <th className="px-5 py-3 font-medium">Accuracy</th>
              <th className="px-5 py-3 font-medium">Avg Time</th>
            </tr>
          </thead>
          <tbody>
            {annotators.map((a) => {
              const acc = Math.max(a.stats.accuracy_vs_ground_truth, a.stats.accuracy_vs_llm_judge)
              return (
                <tr key={a.annotator_id} className="border-b border-[#C4C5BA] last:border-0 hover:bg-[#595F3908] transition-colors">
                  <td className="px-5 py-3.5">
                    <Link to={`/annotators/${a.annotator_id}`} className="text-[#1B1B1B] font-medium hover:text-[#595F39] transition-colors">
                      {a.display_name}
                    </Link>
                    <span className="text-xs text-[#1B1B1B66] ml-2">{a.annotator_id}</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`text-xs px-2.5 py-1 rounded-full ${TIER_BADGE[a.tier] || TIER_BADGE.new}`}>
                      {a.tier}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-[#1B1B1B99]">{a.stats.total_labeled}</td>
                  <td className="px-5 py-3.5">
                    {acc > 0 ? (
                      <span className={acc >= 0.85 ? 'text-[#595F39]' : acc >= 0.7 ? 'text-[#B8860B]' : 'text-[#A0522D]'}>
                        {(acc * 100).toFixed(1)}%
                      </span>
                    ) : <span className="text-[#1B1B1B66]">—</span>}
                  </td>
                  <td className="px-5 py-3.5 text-[#1B1B1B99]">
                    {a.stats.avg_time_per_task_ms > 0 ? `${(a.stats.avg_time_per_task_ms / 1000).toFixed(1)}s` : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
