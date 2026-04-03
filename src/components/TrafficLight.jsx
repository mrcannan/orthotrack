import React from 'react'

const statusConfig = {
  green: {
    dot: 'bg-green-500',
    ring: 'ring-green-200 dark:ring-green-800',
    label: 'text-green-700 dark:text-green-400',
    detail: 'text-green-600 dark:text-green-500',
    icon: '✓',
    ariaLabel: 'Correct',
  },
  amber: {
    dot: 'bg-amber-400',
    ring: 'ring-amber-200 dark:ring-amber-800',
    label: 'text-amber-700 dark:text-amber-400',
    detail: 'text-amber-600 dark:text-amber-500',
    icon: '⚠',
    ariaLabel: 'Small difference',
  },
  red: {
    dot: 'bg-red-500',
    ring: 'ring-red-200 dark:ring-red-800',
    label: 'text-red-700 dark:text-red-400',
    detail: 'text-red-600 dark:text-red-500',
    icon: '✗',
    ariaLabel: 'Incorrect',
  },
}

/**
 * @param {{
 *   status: 'green' | 'amber' | 'red',
 *   label: string,
 *   detail?: string,
 * }} props
 */
export default function TrafficLight({ status, label, detail }) {
  const config = statusConfig[status] ?? statusConfig.amber

  return (
    <div className="flex items-start gap-3">
      {/* Colored indicator circle */}
      <div
        className={`mt-0.5 h-4 w-4 shrink-0 rounded-full ring-2 ${config.dot} ${config.ring}`}
        role="img"
        aria-label={config.ariaLabel}
      />

      {/* Text content */}
      <div className="min-w-0">
        <div className={`flex items-center gap-1.5 text-sm font-semibold ${config.label}`}>
          <span aria-hidden="true">{config.icon}</span>
          <span>{label}</span>
        </div>
        {detail && (
          <p className={`mt-0.5 text-xs ${config.detail}`}>{detail}</p>
        )}
      </div>
    </div>
  )
}
