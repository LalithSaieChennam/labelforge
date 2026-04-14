import { useState, useRef, useEffect, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Upload, X, Loader2 } from 'lucide-react'
import { useCreateProject, useUploadDataset } from '../hooks/useProjects'

export default function CreateProject() {
  const navigate = useNavigate()
  const createProject = useCreateProject()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [labelInput, setLabelInput] = useState('')
  const [labels, setLabels] = useState<string[]>([])
  const [threshold, setThreshold] = useState(0.9)
  const [file, setFile] = useState<File | null>(null)
  const [createdId, setCreatedId] = useState<string | null>(null)

  useEffect(() => { document.title = 'New Project — LabelForge' }, [])

  const uploadDataset = useUploadDataset(createdId ?? '')

  function addLabel() {
    const trimmed = labelInput.trim().toLowerCase()
    if (trimmed && !labels.includes(trimmed)) setLabels([...labels, trimmed])
    setLabelInput('')
  }

  function handleLabelKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addLabel() }
  }

  function handleFileDrop(e: React.DragEvent) {
    e.preventDefault()
    const dropped = e.dataTransfer.files[0]
    if (dropped && (dropped.name.endsWith('.csv') || dropped.name.endsWith('.json'))) setFile(dropped)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || labels.length < 2) return
    const project = await createProject.mutateAsync({ name: name.trim(), description: description.trim(), label_options: labels, confidence_threshold: threshold })
    if (file) { setCreatedId(project.id); await uploadDataset.mutateAsync(file) }
    navigate(`/projects/${project.id}`)
  }

  const isSubmitting = createProject.isPending || uploadDataset.isPending

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-semibold text-[#1B1B1B] mb-8">Create Project</h1>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-[#1B1B1B] mb-1.5">Project Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Product Review Sentiment"
              className="w-full bg-white border border-[#C4C5BA] rounded-lg px-3.5 py-2.5 text-[#1B1B1B] placeholder:text-[#1B1B1B66] focus:outline-none focus:ring-2 focus:ring-[#595F39] focus:border-transparent transition-shadow" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1B1B1B] mb-1.5">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the labeling task..." rows={3}
              className="w-full bg-white border border-[#C4C5BA] rounded-lg px-3.5 py-2.5 text-[#1B1B1B] placeholder:text-[#1B1B1B66] focus:outline-none focus:ring-2 focus:ring-[#595F39] focus:border-transparent resize-none transition-shadow" />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1B1B1B] mb-1.5">
              Label Options <span className="text-[#1B1B1B66] font-normal">(min 2, press Enter or comma)</span>
            </label>
            <input type="text" value={labelInput} onChange={(e) => setLabelInput(e.target.value)} onKeyDown={handleLabelKeyDown} onBlur={addLabel} placeholder="Type a label and press Enter"
              className="w-full bg-white border border-[#C4C5BA] rounded-lg px-3.5 py-2.5 text-[#1B1B1B] placeholder:text-[#1B1B1B66] focus:outline-none focus:ring-2 focus:ring-[#595F39] focus:border-transparent mb-2 transition-shadow" />
            {labels.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {labels.map((label) => (
                  <span key={label} className="inline-flex items-center gap-1.5 bg-[#595F3914] text-[#595F39] text-sm px-3 py-1 rounded-full font-medium">
                    {label}
                    <button type="button" onClick={() => setLabels(labels.filter(l => l !== label))} className="hover:text-[#4A4F2F] transition-colors"><X className="w-3.5 h-3.5" /></button>
                  </span>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1B1B1B] mb-1.5">
              Confidence Threshold: <span className="text-[#595F39] font-semibold">{threshold.toFixed(2)}</span>
            </label>
            <p className="text-xs text-[#1B1B1B66] mb-3">Items above this confidence will be auto-approved during pre-labeling.</p>
            <input type="range" min={0.5} max={1} step={0.05} value={threshold} onChange={(e) => setThreshold(parseFloat(e.target.value))} className="w-full accent-[#595F39]" />
            <div className="flex justify-between text-xs text-[#1B1B1B66]"><span>0.50</span><span>1.00</span></div>
          </div>
        </div>
        <div className="bg-white border border-[#C4C5BA] rounded-xl p-6">
          <label className="block text-sm font-medium text-[#1B1B1B] mb-3">Dataset <span className="text-[#1B1B1B66] font-normal">(optional, CSV or JSON)</span></label>
          <div onDragOver={(e) => e.preventDefault()} onDrop={handleFileDrop} onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-[#C4C5BA] rounded-xl p-10 text-center cursor-pointer hover:border-[#595F3940] hover:bg-[#595F3908] transition-all duration-200">
            {file ? (
              <div className="flex items-center justify-center gap-2 text-[#1B1B1B]">
                <Upload className="w-5 h-5 text-[#595F39]" /><span className="font-medium">{file.name}</span>
                <button type="button" onClick={(e) => { e.stopPropagation(); setFile(null) }} className="text-[#1B1B1B66] hover:text-[#1B1B1B]"><X className="w-4 h-4" /></button>
              </div>
            ) : (
              <div className="text-[#1B1B1B66]">
                <Upload className="w-8 h-8 mx-auto mb-3 text-[#C4C5BA]" />
                <p className="text-sm text-[#1B1B1B99]">Drop a CSV or JSON file here, or click to browse</p>
                <p className="text-xs mt-1.5">Each row needs a "text" field. Optional: "ground_truth"</p>
              </div>
            )}
          </div>
          <input ref={fileInputRef} type="file" accept=".csv,.json" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="hidden" />
        </div>
        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={isSubmitting || !name.trim() || labels.length < 2}
            className="flex-1 bg-[#595F39] hover:bg-[#4A4F2F] disabled:bg-[#C4C5BA] disabled:text-[#1B1B1B66] text-white py-3 rounded-lg font-medium transition-all duration-200 hover:scale-[1.01] flex items-center justify-center gap-2">
            {isSubmitting ? (<><Loader2 className="w-4 h-4 animate-spin" />Creating...</>) : 'Create Project'}
          </button>
          <button type="button" onClick={() => navigate('/')} className="px-6 py-3 border border-[#C4C5BA] hover:bg-[#E4E4DE] text-[#1B1B1B99] rounded-lg transition-colors">Cancel</button>
        </div>
      </form>
    </div>
  )
}
