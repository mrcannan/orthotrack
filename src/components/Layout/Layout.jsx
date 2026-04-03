import React, { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Menu, X, Sun, Moon, ChevronDown } from 'lucide-react'
import Sidebar from './Sidebar'
import { usePractice } from '../../context/PracticeContext'
import { useTheme } from '../../context/ThemeContext'

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { practices, selectedPractice, setSelectedPractice } = usePractice()
  const { isDark, toggleTheme } = useTheme()

  const practiceLabel = selectedPractice ? selectedPractice.name : 'All Practices'

  const handlePracticeChange = (e) => {
    const value = e.target.value
    if (value === '') {
      setSelectedPractice(null)
    } else {
      const found = practices.find((p) => String(p.id) === value)
      setSelectedPractice(found ?? null)
    }
  }

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-900 overflow-hidden">
      {/* ── Desktop sidebar ── */}
      <div className="hidden lg:flex lg:flex-shrink-0" style={{ width: 240 }}>
        <div className="w-full">
          <Sidebar />
        </div>
      </div>

      {/* ── Mobile sidebar overlay ── */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          {/* Drawer */}
          <div
            className="relative z-50 flex flex-col bg-white dark:bg-gray-800"
            style={{ width: 240 }}
          >
            <div className="flex items-center justify-end px-3 py-2 border-b border-gray-200 dark:border-gray-700">
              <button
                onClick={() => setSidebarOpen(false)}
                className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
                aria-label="Close navigation"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <Sidebar onNavClick={() => setSidebarOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {/* ── Main column ── */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 gap-3">
          {/* Mobile menu toggle */}
          <button
            className="lg:hidden rounded-md p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>

          {/* Practice selector */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="hidden sm:inline text-sm text-gray-500 dark:text-gray-400 shrink-0">
              Viewing:
            </span>
            <div className="relative">
              <select
                value={selectedPractice ? String(selectedPractice.id) : ''}
                onChange={handlePracticeChange}
                className="appearance-none rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 py-1.5 pl-3 pr-8 text-sm font-medium text-gray-900 dark:text-white shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                aria-label="Select practice"
              >
                <option value="">All Practices</option>
                {practices.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Current practice badge (desktop) */}
          <span className="hidden md:inline-flex items-center rounded-full bg-blue-50 dark:bg-blue-900/30 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-300 min-w-0 truncate max-w-[200px]">
            {practiceLabel}
          </span>

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="ml-auto rounded-md p-1.5 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-900">
          <div className="h-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
