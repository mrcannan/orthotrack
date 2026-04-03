import React from 'react'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'

const colorMap = {
  blue: {
    bg: 'bg-blue-50 dark:bg-blue-900/20',
    iconWrapper: 'bg-blue-100 dark:bg-blue-900/40',
    icon: 'text-blue-600 dark:text-blue-400',
    title: 'text-blue-700 dark:text-blue-300',
  },
  green: {
    bg: 'bg-green-50 dark:bg-green-900/20',
    iconWrapper: 'bg-green-100 dark:bg-green-900/40',
    icon: 'text-green-600 dark:text-green-400',
    title: 'text-green-700 dark:text-green-300',
  },
  purple: {
    bg: 'bg-purple-50 dark:bg-purple-900/20',
    iconWrapper: 'bg-purple-100 dark:bg-purple-900/40',
    icon: 'text-purple-600 dark:text-purple-400',
    title: 'text-purple-700 dark:text-purple-300',
  },
  amber: {
    bg: 'bg-amber-50 dark:bg-amber-900/20',
    iconWrapper: 'bg-amber-100 dark:bg-amber-900/40',
    icon: 'text-amber-600 dark:text-amber-400',
    title: 'text-amber-700 dark:text-amber-300',
  },
  red: {
    bg: 'bg-red-50 dark:bg-red-900/20',
    iconWrapper: 'bg-red-100 dark:bg-red-900/40',
    icon: 'text-red-600 dark:text-red-400',
    title: 'text-red-700 dark:text-red-300',
  },
}

const trendConfig = {
  up: {
    Icon: TrendingUp,
    cls: 'text-green-600 dark:text-green-400',
    label: 'Up',
  },
  down: {
    Icon: TrendingDown,
    cls: 'text-red-500 dark:text-red-400',
    label: 'Down',
  },
  neutral: {
    Icon: Minus,
    cls: 'text-gray-400 dark:text-gray-500',
    label: 'Unchanged',
  },
}

/**
 * @param {{
 *   title: string,
 *   value: string | number,
 *   subtitle?: string,
 *   trend?: { value: string | number, direction: 'up' | 'down' | 'neutral' },
 *   icon?: React.ComponentType<{ size?: number, className?: string }>,
 *   color?: 'blue' | 'green' | 'purple' | 'amber' | 'red',
 * }} props
 */
export default function KPITile({ title, value, subtitle, trend, icon: Icon, color = 'blue' }) {
  const colors = colorMap[color] ?? colorMap.blue
  const trendInfo = trend ? (trendConfig[trend.direction] ?? trendConfig.neutral) : null

  return (
    <div
      className={`rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm ${colors.bg}`}
    >
      <div className="flex items-start justify-between gap-3">
        {/* Text */}
        <div className="min-w-0 flex-1">
          <p className={`text-xs font-semibold uppercase tracking-wide truncate ${colors.title}`}>
            {title}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-gray-900 dark:text-white truncate">
            {value}
          </p>
          {subtitle && (
            <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400 truncate">{subtitle}</p>
          )}
          {trendInfo && trend && (
            <div className={`mt-2 flex items-center gap-1 text-xs font-medium ${trendInfo.cls}`}>
              <trendInfo.Icon size={13} aria-hidden="true" />
              <span>
                <span className="sr-only">{trendInfo.label}: </span>
                {trend.value}
              </span>
            </div>
          )}
        </div>

        {/* Icon */}
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${colors.iconWrapper}`}
          >
            <Icon size={20} className={colors.icon} aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  )
}
