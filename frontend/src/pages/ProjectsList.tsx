import { Link } from 'react-router-dom'
import { FolderOpen, FileText, Clock } from 'lucide-react'
import { useProjects } from '../hooks/useProjects'
import { useEffect } from 'react'

export default function ProjectsList() {
  const { data: projects, isLoading, error } = useProjects()

  useEffect(() => { document.title = 'Projects — LabelForge' }, [])

  if (isLoading) {
    return (
      <div>
        <div className="flex items-center justify-between mb-8">
          <div className="h-8 w-32 bg-[#C4C5BA4D] rounded-lg animate-pulse" />
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1,2,3].map(i => (
            <div key={i} className="bg-white border border-[#C4C5BA] rounded-xl p-6 space-y-3">
              <div className="h-5 w-3/4 bg-[#C4C5BA4D] rounded animate-pulse" />
              <div className="h-4 w-full bg-[#C4C5BA4D] rounded animate-pulse" />
              <div className="h-4 w-1/2 bg-[#C4C5BA4D] rounded animate-pulse" />
              <div className="h-8 w-full bg-[#C4C5BA4D] rounded animate-pulse mt-4" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-white border border-[#A0522D40] rounded-xl p-8 text-center">
        <p className="text-[#A0522D] font-medium mb-2">Failed to load projects</p>
        <p className="text-[#1B1B1B66] text-sm mb-4">Is the backend running?</p>
        <button onClick={() => window.location.reload()} className="text-sm bg-[#595F39] hover:bg-[#4A4F2F] text-white px-4 py-2 rounded-lg transition-colors">
          Retry
        </button>
      </div>
    )
  }

  if (!projects || projects.length === 0) {
    return (
      <div className="text-center py-20">
        <FolderOpen className="w-12 h-12 mx-auto text-[#C4C5BA] mb-4" />
        <h2 className="text-xl font-semibold text-[#1B1B1B] mb-2">No projects yet</h2>
        <p className="text-[#1B1B1B66] mb-6">Create your first labeling project to get started.</p>
        <Link to="/new" className="inline-flex items-center gap-2 bg-[#595F39] hover:bg-[#4A4F2F] text-white px-5 py-2.5 rounded-lg transition-all duration-200 hover:scale-[1.02] font-medium">
          Create Project
        </Link>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-semibold text-[#1B1B1B]">Projects</h1>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => (
          <Link key={project.id} to={`/projects/${project.id}`}
            className="block bg-white border border-[#C4C5BA] rounded-xl p-6 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 group">
            <h3 className="font-semibold text-[#1B1B1B] group-hover:text-[#595F39] transition-colors mb-1.5">
              {project.name}
            </h3>
            <p className="text-sm text-[#1B1B1B99] mb-5 line-clamp-2 leading-relaxed">{project.description}</p>
            <div className="flex items-center gap-4 text-xs text-[#1B1B1B66] mb-4">
              <span className="flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" />{project.stats.total_items} items</span>
              <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" />{project.stats.pending} pending</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {project.stats.auto_approved > 0 && (
                <span className="text-xs px-2.5 py-1 rounded-full bg-[#C4C5BA40] text-[#595F39]">{project.stats.auto_approved} approved</span>
              )}
              {project.stats.labeled > 0 && (
                <span className="text-xs px-2.5 py-1 rounded-full bg-[#595F39] text-white">{project.stats.labeled} labeled</span>
              )}
              {project.stats.pending > 0 && (
                <span className="text-xs px-2.5 py-1 rounded-full bg-[#E4E4DE] text-[#1B1B1B99]">{project.stats.pending} pending</span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-4 pt-4 border-t border-[#C4C5BA40]">
              {project.label_options.map((label) => (
                <span key={label} className="text-xs bg-[#E4E4DE] text-[#1B1B1B99] px-2 py-0.5 rounded-md">{label}</span>
              ))}
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
