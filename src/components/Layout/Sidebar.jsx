import React from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  PenLine,
  TrendingUp,
  Receipt,
  Car,
  Calculator,
  Shield,
  Stethoscope,
  Target,
  Star,
  GraduationCap,
  Settings,
} from 'lucide-react'

const groups = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/monthly', label: 'Monthly Input', icon: PenLine },
    ],
  },
  {
    label: 'Financial',
    items: [
      { to: '/pl', label: 'P&L', icon: TrendingUp },
      { to: '/expenses', label: 'Expenses', icon: Receipt },
      { to: '/travel', label: 'Travel', icon: Car },
      { to: '/tax', label: 'Tax', icon: Calculator },
    ],
  },
  {
    label: 'NHS',
    items: [
      { to: '/pension', label: 'NHS Pension', icon: Shield },
      { to: '/nhs', label: 'Ortho NHS', icon: Stethoscope },
      { to: '/uoa', label: 'UOA Tracker', icon: Target },
    ],
  },
  {
    label: 'Private',
    items: [{ to: '/private', label: 'Ortho Private', icon: Star }],
  },
  {
    label: 'Compliance',
    items: [{ to: '/cpd', label: 'CPD Tracker', icon: GraduationCap }],
  },
  {
    label: 'System',
    items: [{ to: '/settings', label: 'Settings', icon: Settings }],
  },
]

const activeCls =
  'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-medium'
const inactiveCls =
  'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'

export default function Sidebar({ onNavClick }) {
  return (
    <aside className="flex h-full flex-col overflow-y-auto bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700">
      {/* Logo */}
      <div className="flex flex-col px-4 py-5 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <span className="text-2xl" role="img" aria-label="tooth">
            🦷
          </span>
          <span className="text-lg font-bold text-gray-900 dark:text-white tracking-tight">
            OrthoTrack
          </span>
        </div>
        <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 pl-8">
          Associate Dashboard
        </p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2 py-4 space-y-5">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    onClick={onNavClick}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                        isActive ? activeCls : inactiveCls
                      }`
                    }
                  >
                    <Icon size={16} className="shrink-0" aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  )
}
