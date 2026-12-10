import React from 'react'
import { createRoot } from 'react-dom/client'
import AppShell from './AppShell'
import { AppProvider } from './context/AppContext'
import './styles.css'

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppProvider>
      <AppShell />
    </AppProvider>
  </React.StrictMode>
)
