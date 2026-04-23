import { Routes, Route, Navigate } from 'react-router-dom'
import Header from './components/Header'
import SolvePage from './pages/SolvePage'
import ResultsPage from './pages/ResultsPage'
import ProveBoundPage from './pages/ProveBoundPage'

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-950">
      <Header />
      <main className="flex-1 container mx-auto max-w-6xl px-4 py-8">
        <Routes>
          <Route path="/" element={<Navigate to="/solve" replace />} />
          <Route path="/solve" element={<SolvePage />} />
          <Route path="/results" element={<ResultsPage />} />
          <Route path="/prove" element={<ProveBoundPage />} />
        </Routes>
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-xs text-gray-600">
        Optimal Samples Selection System — noNN Edition
      </footer>
    </div>
  )
}
