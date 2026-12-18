import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { UiFeedbackProvider } from './context/UiFeedbackContext.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UiFeedbackProvider>
      <App />
    </UiFeedbackProvider>
  </StrictMode>,
)
