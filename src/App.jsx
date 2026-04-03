import React, { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { PracticeProvider } from './context/PracticeContext'
import { ThemeProvider } from './context/ThemeContext'
import Layout from './components/Layout/Layout'

const Dashboard = lazy(() => import('./views/Dashboard'))
const MonthlyInput = lazy(() => import('./views/MonthlyInput'))
const PandL = lazy(() => import('./views/PandL'))
const NHSPension = lazy(() => import('./views/NHSPension'))
const CPDTracker = lazy(() => import('./views/CPDTracker'))
const ExpenseLog = lazy(() => import('./views/ExpenseLog'))
const TravelLog = lazy(() => import('./views/TravelLog'))
const OrthoNHS = lazy(() => import('./views/OrthoNHS'))
const OrthoPrivate = lazy(() => import('./views/OrthoPrivate'))
const UOATracker = lazy(() => import('./views/UOATracker'))
const TaxCalculator = lazy(() => import('./views/TaxCalculator'))
const Settings = lazy(() => import('./views/Settings'))

export default function App() {
  return (
    <ThemeProvider>
      <PracticeProvider>
        <BrowserRouter>
          <Suspense
            fallback={
              <div className="flex h-screen items-center justify-center">
                <p className="text-gray-500 dark:text-gray-400">Loading…</p>
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<Layout />}>
                <Route index element={<Dashboard />} />
                <Route path="monthly" element={<MonthlyInput />} />
                <Route path="pl" element={<PandL />} />
                <Route path="pension" element={<NHSPension />} />
                <Route path="cpd" element={<CPDTracker />} />
                <Route path="expenses" element={<ExpenseLog />} />
                <Route path="travel" element={<TravelLog />} />
                <Route path="nhs" element={<OrthoNHS />} />
                <Route path="private" element={<OrthoPrivate />} />
                <Route path="uoa" element={<UOATracker />} />
                <Route path="tax" element={<TaxCalculator />} />
                <Route path="settings" element={<Settings />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </PracticeProvider>
    </ThemeProvider>
  )
}
