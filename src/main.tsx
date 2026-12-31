import { createRoot } from 'react-dom/client'
import '@fontsource/tiro-devanagari-sanskrit/400.css'
import '@fontsource/noto-serif-tamil/500.css'
import '@fontsource/gentium-book-plus/400.css'
import '@fontsource/gentium-book-plus/700.css'
import './style.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(<App />)
