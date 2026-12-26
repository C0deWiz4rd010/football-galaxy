import React from 'react'
import ReactDOM from 'react-dom/client'

import { App } from './app/app'
import { loadMessages, storedLocale } from './i18n/catalogs'
import './index.css'

const render = () =>
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )

// Without the English texts the app still starts, in German.
void loadMessages(storedLocale()).then(render, render)
