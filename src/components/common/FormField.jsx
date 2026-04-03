import React, { useId } from 'react'

const baseInput =
  'block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 shadow-sm text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors'

/**
 * @param {{
 *   label: string,
 *   type?: 'text' | 'number' | 'date' | 'select' | 'checkbox' | 'textarea',
 *   value: any,
 *   onChange: (e: React.ChangeEvent) => void,
 *   options?: Array<{ value: string | number, label: string }>,
 *   placeholder?: string,
 *   required?: boolean,
 *   hint?: string,
 *   currency?: boolean,
 *   disabled?: boolean,
 *   min?: number | string,
 *   max?: number | string,
 *   step?: number | string,
 *   rows?: number,
 * }} props
 */
export default function FormField({
  label,
  type = 'text',
  value,
  onChange,
  options = [],
  placeholder,
  required = false,
  hint,
  currency = false,
  disabled = false,
  min,
  max,
  step,
  rows = 3,
}) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined

  if (type === 'checkbox') {
    return (
      <div className="flex items-start gap-3">
        <div className="flex h-5 items-center">
          <input
            id={id}
            type="checkbox"
            checked={Boolean(value)}
            onChange={onChange}
            disabled={disabled}
            aria-describedby={hintId}
            className="h-4 w-4 rounded border-gray-300 dark:border-gray-600 text-blue-600 focus:ring-blue-500 bg-white dark:bg-gray-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
            {label}
            {required && <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>}
          </label>
          {hint && (
            <p id={hintId} className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              {hint}
            </p>
          )}
        </div>
      </div>
    )
  }

  if (type === 'select') {
    return (
      <div>
        <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {label}
          {required && <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>}
        </label>
        <select
          id={id}
          value={value ?? ''}
          onChange={onChange}
          required={required}
          disabled={disabled}
          aria-describedby={hintId}
          className={`${baseInput} py-2 px-3 appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {hint && (
          <p id={hintId} className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {hint}
          </p>
        )}
      </div>
    )
  }

  if (type === 'textarea') {
    return (
      <div>
        <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {label}
          {required && <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>}
        </label>
        <textarea
          id={id}
          value={value ?? ''}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          rows={rows}
          aria-describedby={hintId}
          className={`${baseInput} py-2 px-3 resize-y disabled:opacity-50 disabled:cursor-not-allowed`}
        />
        {hint && (
          <p id={hintId} className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {hint}
          </p>
        )}
      </div>
    )
  }

  // text | number | date
  const showCurrencyPrefix = currency && type === 'number'

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        {label}
        {required && <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>}
      </label>
      <div className={showCurrencyPrefix ? 'relative' : undefined}>
        {showCurrencyPrefix && (
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <span className="text-gray-500 dark:text-gray-400 text-sm font-medium">£</span>
          </div>
        )}
        <input
          id={id}
          type={type}
          value={value ?? ''}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          min={min}
          max={max}
          step={step ?? (type === 'number' ? 'any' : undefined)}
          aria-describedby={hintId}
          className={`${baseInput} py-2 ${showCurrencyPrefix ? 'pl-7 pr-3' : 'px-3'} disabled:opacity-50 disabled:cursor-not-allowed`}
        />
      </div>
      {hint && (
        <p id={hintId} className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          {hint}
        </p>
      )}
    </div>
  )
}
