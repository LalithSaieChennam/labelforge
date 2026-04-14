import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import ProjectsList from './pages/ProjectsList'
import CreateProject from './pages/CreateProject'
import ProjectDetail from './pages/ProjectDetail'
import AnnotatePage from './pages/AnnotatePage'
import Dashboard from './pages/Dashboard'
import AnnotatorsList from './pages/AnnotatorsList'
import AnnotatorProfile from './pages/AnnotatorProfile'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<ProjectsList />} />
        <Route path="/new" element={<CreateProject />} />
        <Route path="/projects/:id" element={<ProjectDetail />} />
        <Route path="/projects/:id/annotate" element={<AnnotatePage />} />
        <Route path="/projects/:id/dashboard" element={<Dashboard />} />
        <Route path="/annotators" element={<AnnotatorsList />} />
        <Route path="/annotators/:annotatorId" element={<AnnotatorProfile />} />
      </Route>
    </Routes>
  )
}
