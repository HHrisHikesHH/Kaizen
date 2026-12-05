import { HashRouter, Routes, Route } from 'react-router-dom'
import { useMemoryFolder } from './hooks/useMemoryFolder'
import { useDiyaEntry } from './hooks/useDiyaEntry'
import { MemoryProvider } from './context/MemoryContext'
import { getStorageSupport } from './utils/storageBackend'
import { Onboarding } from './components/Onboarding'
import { DiyaEntry } from './components/DiyaEntry'
import { AppShell } from './components/AppShell'
import { HomePage } from './pages/HomePage'
import { HabitsPage } from './pages/HabitsPage'
import { PlanPage } from './pages/PlanPage'
import { SundayPage } from './pages/SundayPage'
import { GrowthPage } from './pages/GrowthPage'
import { SettingsPage } from './pages/SettingsPage'
import { BrowserWall } from './components/BrowserWall'

function App() {
  const { folderHandle, setFolderHandle, loading } = useMemoryFolder()
  const hasFolder = !!folderHandle
  const { showDiya, finishDiya, checked } = useDiyaEntry(hasFolder && !loading)

  if (getStorageSupport() === 'none') {
    return <BrowserWall />
  }

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'var(--color-void)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--color-muted)',
        fontFamily: 'var(--font-body)',
      }}>
        …
      </div>
    )
  }

  if (!hasFolder) {
    return (
      <Onboarding
        onComplete={() => {}}
        setFolderHandle={setFolderHandle}
      />
    )
  }

  if (showDiya && checked) {
    return <DiyaEntry onFinish={finishDiya} />
  }

  if (!checked) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'var(--color-void)',
      }}
      />
    )
  }

  return (
    <HashRouter>
      <MemoryProvider folderHandle={folderHandle} setFolderHandle={setFolderHandle}>
        <Routes>
          <Route path="/" element={<AppShell />}>
            <Route index element={<HomePage />} />
          <Route path="habits" element={<HabitsPage />} />
          <Route path="plan" element={<PlanPage />} />
          <Route path="sunday" element={<SundayPage />} />
          <Route path="growth" element={<GrowthPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </MemoryProvider>
    </HashRouter>
  )
}

export default App
