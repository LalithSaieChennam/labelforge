import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Loader2,
  UserPlus,
  Brain,
  Clock,
  PartyPopper,
} from 'lucide-react'
import { useProject } from '../hooks/useProjects'
import { useAnnotators, useCreateAnnotator } from '../hooks/useAnnotators'
import api from '../api/client'
import type { NextTaskResponse, Item } from '../types'

export default function AnnotatePage() {
  const { id: projectId } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: project } = useProject(projectId!)
  const { data: annotators, isLoading: annotatorsLoading } = useAnnotators()
  const createAnnotator = useCreateAnnotator()

  const [selectedAnnotatorId, setSelectedAnnotatorId] = useState<string>('')
  const [showNewAnnotator, setShowNewAnnotator] = useState(false)
  const [newName, setNewName] = useState('')

  const [currentItem, setCurrentItem] = useState<Item | null>(null)
  const [labelOptions, setLabelOptions] = useState<string[]>([])
  const [remaining, setRemaining] = useState(0)
  const [loading, setLoading] = useState(false)
  const [allDone, setAllDone] = useState(false)
  const [submitting, setSubmitting] = useState<string | null>(null)
  const [successFlash, setSuccessFlash] = useState(false)
  const [totalAnnotated, setTotalAnnotated] = useState(0)

  // Page title
  useEffect(() => { document.title = 'Annotate — LabelForge' }, [])

  // Timer
  const timerStart = useRef<number>(0)
  const [elapsed, setElapsed] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const startTimer = useCallback(() => {
    timerStart.current = Date.now()
    setElapsed(0)
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - timerStart.current) / 1000))
    }, 1000)
  }, [])

  const stopTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    return Date.now() - timerStart.current
  }, [])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  const fetchNextTask = useCallback(async (annotatorId: string) => {
    setLoading(true)
    setCurrentItem(null)
    try {
      const { data } = await api.get<NextTaskResponse>(
        `/projects/${projectId}/next-task`,
        { params: { annotator_id: annotatorId } }
      )
      if (data.item) {
        setCurrentItem(data.item)
        setLabelOptions(data.label_options || [])
        setRemaining(data.remaining)
        setAllDone(false)
        startTimer()
      } else {
        setAllDone(true)
        setRemaining(0)
      }
    } catch (err) {
      console.error('Failed to fetch next task:', err)
    } finally {
      setLoading(false)
    }
  }, [projectId, startTimer])

  async function handleSelectAnnotator(annotatorId: string) {
    setSelectedAnnotatorId(annotatorId)
    setTotalAnnotated(0)
    await fetchNextTask(annotatorId)
  }

  async function handleCreateAnnotator() {
    if (!newName.trim()) return
    const annotator = await createAnnotator.mutateAsync(newName.trim())
    setNewName('')
    setShowNewAnnotator(false)
    await handleSelectAnnotator(annotator.annotator_id)
  }

  async function handleAnnotate(label: string) {
    if (!currentItem || submitting) return
    setSubmitting(label)
    const timeSpent = stopTimer()

    try {
      await api.post(`/items/${currentItem.id}/annotate`, {
        annotator_id: selectedAnnotatorId,
        label,
        time_spent_ms: timeSpent,
      })
      setTotalAnnotated((n) => n + 1)
      setSuccessFlash(true)
      setTimeout(() => setSuccessFlash(false), 400)
      await fetchNextTask(selectedAnnotatorId)
    } catch (err) {
      console.error('Failed to annotate:', err)
    } finally {
      setSubmitting(null)
    }
  }

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  // Annotator selector
  if (!selectedAnnotatorId) {
    return (
      <div className="max-w-lg mx-auto">
        <button
          onClick={() => navigate(`/projects/${projectId}`)}
          className="flex items-center gap-1.5 text-sm text-[#1B1B1B66] hover:text-[#1B1B1B] mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Project
        </button>

        <div className="bg-white border border-[#C4C5BA] rounded-xl p-8">
          <h1 className="text-xl font-semibold text-[#1B1B1B] mb-1">
            {project?.name || 'Annotation'}
          </h1>
          <p className="text-sm text-[#1B1B1B66] mb-6">Select or create an annotator to begin labeling.</p>

          {annotatorsLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-[#1B1B1B66]" />
            </div>
          ) : (
            <div className="space-y-2 mb-6">
              {annotators && annotators.length > 0 ? (
                annotators.map((a) => (
                  <button
                    key={a.annotator_id}
                    onClick={() => handleSelectAnnotator(a.annotator_id)}
                    className="w-full flex items-center justify-between p-4 rounded-xl border border-[#C4C5BA] hover:border-[#595F3940] hover:bg-[#595F3908] transition-all duration-200 text-left"
                  >
                    <div>
                      <span className="font-medium text-[#1B1B1B]">{a.display_name}</span>
                      <span className="text-xs text-[#1B1B1B66] ml-2">{a.annotator_id}</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-[#1B1B1B66]">
                      <span className={`px-2 py-0.5 rounded-full ${
                        a.tier === 'expert' ? 'bg-[#595F3914] text-[#595F39]' :
                        a.tier === 'standard' ? 'bg-[#E4E4DE] text-[#1B1B1B99]' :
                        'bg-[#E4E4DE] text-[#1B1B1B66]'
                      }`}>
                        {a.tier}
                      </span>
                      <span>{a.stats.total_labeled} labeled</span>
                    </div>
                  </button>
                ))
              ) : (
                <p className="text-sm text-[#1B1B1B66] text-center py-4">
                  No annotators yet. Create one below.
                </p>
              )}
            </div>
          )}

          {showNewAnnotator ? (
            <div className="flex gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateAnnotator()}
                placeholder="Enter display name"
                autoFocus
                className="flex-1 bg-white border border-[#C4C5BA] rounded-lg px-3.5 py-2.5 text-[#1B1B1B] placeholder:text-[#1B1B1B66] focus:outline-none focus:ring-2 focus:ring-[#595F39] focus:border-transparent"
              />
              <button
                onClick={handleCreateAnnotator}
                disabled={!newName.trim() || createAnnotator.isPending}
                className="bg-[#595F39] hover:bg-[#4A4F2F] disabled:bg-[#C4C5BA] text-white px-4 py-2.5 rounded-lg font-medium transition-all duration-200"
              >
                {createAnnotator.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create'}
              </button>
              <button
                onClick={() => setShowNewAnnotator(false)}
                className="text-[#1B1B1B66] hover:text-[#1B1B1B] px-3 transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowNewAnnotator(true)}
              className="w-full flex items-center justify-center gap-2 py-3 border border-dashed border-[#C4C5BA] rounded-xl text-sm text-[#1B1B1B99] hover:border-[#595F3940] hover:text-[#595F39] transition-all duration-200"
            >
              <UserPlus className="w-4 h-4" /> New Annotator
            </button>
          )}
        </div>
      </div>
    )
  }

  // All done state
  if (allDone) {
    return (
      <div className="max-w-lg mx-auto text-center">
        <button
          onClick={() => navigate(`/projects/${projectId}`)}
          className="flex items-center gap-1.5 text-sm text-[#1B1B1B66] hover:text-[#1B1B1B] mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Project
        </button>
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-12">
          <PartyPopper className="w-12 h-12 mx-auto text-[#595F39] mb-4" />
          <h2 className="text-xl font-semibold text-[#1B1B1B] mb-2">All Done!</h2>
          <p className="text-[#1B1B1B99] mb-2">
            No more items to annotate in this project.
          </p>
          {totalAnnotated > 0 && (
            <p className="text-sm text-[#1B1B1B66]">
              You labeled {totalAnnotated} item{totalAnnotated !== 1 ? 's' : ''} this session.
            </p>
          )}
          <button
            onClick={() => setSelectedAnnotatorId('')}
            className="mt-6 text-sm text-[#595F39] hover:text-[#4A4F2F] transition-colors"
          >
            Switch annotator
          </button>
        </div>
      </div>
    )
  }

  // Annotation interface
  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() => navigate(`/projects/${projectId}`)}
          className="flex items-center gap-1.5 text-sm text-[#1B1B1B66] hover:text-[#1B1B1B] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="flex items-center gap-4 text-xs text-[#1B1B1B66]">
          <span>{remaining} remaining</span>
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {formatTime(elapsed)}
          </span>
          <button
            onClick={() => setSelectedAnnotatorId('')}
            className="text-[#595F39] hover:text-[#4A4F2F] transition-colors"
          >
            Switch annotator
          </button>
        </div>
      </div>

      {/* Progress bar */}
      {totalAnnotated > 0 && (
        <div className="flex items-center gap-3 mb-4 text-xs text-[#1B1B1B66]">
          <span>{totalAnnotated} labeled this session</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-16 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#1B1B1B66]" />
        </div>
      ) : currentItem ? (
        <div className={`transition-all duration-200 ${successFlash ? 'scale-[0.98] opacity-80' : ''}`}>
          {/* Task card */}
          <div className="bg-white border border-[#C4C5BA] rounded-xl p-8 mb-5">
            <p className="text-lg text-[#1B1B1B] leading-relaxed">
              {currentItem.text}
            </p>

            {currentItem.llm_prediction && (
              <div className="mt-6 pt-5 border-t border-[#C4C5BA]">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 text-xs text-[#1B1B1B66]">
                    <Brain className="w-3.5 h-3.5" />
                    AI suggests:
                  </div>
                  <span className="text-xs font-medium text-[#1B1B1B99] bg-[#E4E4DE] px-2.5 py-1 rounded-full">
                    {currentItem.llm_prediction.label}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <div className="w-12 bg-[#E4E4DE] rounded-full h-1">
                      <div
                        className="h-1 rounded-full bg-[#595F39]"
                        style={{
                          width: `${currentItem.llm_prediction.confidence * 100}%`,
                          opacity: currentItem.llm_prediction.confidence >= 0.8 ? 1 : 0.5,
                        }}
                      />
                    </div>
                    <span className="text-xs text-[#1B1B1B66]">
                      {(currentItem.llm_prediction.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Label buttons */}
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(labelOptions.length, 4)}, 1fr)` }}>
            {labelOptions.map((label) => (
              <button
                key={label}
                onClick={() => handleAnnotate(label)}
                disabled={submitting !== null}
                className={`py-4 px-4 rounded-xl text-sm font-medium transition-all duration-200 hover:scale-[1.02] ${
                  submitting === label
                    ? 'bg-[#595F39] text-white scale-95'
                    : 'bg-white border border-[#C4C5BA] text-[#1B1B1B] hover:border-[#595F39] hover:text-[#595F39] hover:shadow-sm'
                } disabled:opacity-60`}
              >
                {submitting === label ? (
                  <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                ) : (
                  label
                )}
              </button>
            ))}
          </div>

          {currentItem.difficulty && (
            <div className="mt-4 text-center">
              <span className={`text-xs px-2.5 py-1 rounded-full ${
                currentItem.difficulty === 'easy' ? 'bg-[#595F3914] text-[#595F39]' :
                currentItem.difficulty === 'medium' ? 'bg-[#E4E4DE] text-[#1B1B1B99]' :
                'bg-[#A0522D1A] text-[#A0522D]'
              }`}>
                {currentItem.difficulty} difficulty
              </span>
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}
