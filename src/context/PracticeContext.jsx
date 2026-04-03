import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { getPractices } from '../data/storage'

const PracticeContext = createContext(null)

export function PracticeProvider({ children }) {
  const [practices, setPractices] = useState([])
  const [selectedPractice, setSelectedPractice] = useState(null) // null = "All Practices"

  const refreshPractices = useCallback(async () => {
    try {
      const list = await getPractices()
      setPractices(list)
      // If the currently selected practice was deleted, reset to "All"
      if (selectedPractice !== null) {
        const stillExists = list.some((p) => p.id === selectedPractice.id)
        if (!stillExists) {
          setSelectedPractice(null)
        } else {
          // Refresh the selected practice object in case it was updated
          const updated = list.find((p) => p.id === selectedPractice.id)
          setSelectedPractice(updated ?? null)
        }
      }
    } catch (err) {
      console.error('PracticeContext: failed to load practices', err)
    }
  }, [selectedPractice])

  useEffect(() => {
    getPractices()
      .then((list) => setPractices(list))
      .catch((err) => console.error('PracticeContext: failed to load practices on mount', err))
  }, [])

  const value = {
    practices,
    selectedPractice,
    setSelectedPractice,
    refreshPractices,
  }

  return <PracticeContext.Provider value={value}>{children}</PracticeContext.Provider>
}

export function usePractice() {
  const ctx = useContext(PracticeContext)
  if (!ctx) {
    throw new Error('usePractice must be used within a PracticeProvider')
  }
  return ctx
}
