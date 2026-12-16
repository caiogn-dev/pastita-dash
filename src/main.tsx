import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AvisoDeNovaVersao } from './components/common/AvisoDeNovaVersao'
import { Toaster } from 'react-hot-toast'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ThemeProvider } from './context/ThemeContext'
import './index.css'
// Direto de ./services/api, não do barrel: o barrel re-exporta ./automation e
// arrasta a árvore inteira (incl. recharts) para o chunk de entrada.
import { setAuthToken } from './services/api'
import { getAuthToken } from './services/tokenStorage'
import { vigiarErrosDaJanela } from './services/reportarErro'

// Pre-hydrate axios Authorization header from persisted zustand storage
const preloadedToken = getAuthToken();
if (preloadedToken) {
  setAuthToken(preloadedToken);
}

// Erro fora do React (script solto, promise sem catch) também chega no GlitchTip.
vigiarErrosDaJanela();

// Após um deploy, chunks lazy do build anterior somem do servidor e o app
// aberto quebra com "Failed to fetch dynamically imported module".
// Um reload único busca o index.html novo; o guard em sessionStorage evita loop.
window.addEventListener('vite:preloadError', (event) => {
  const lastReload = sessionStorage.getItem('chunk-reload-at');
  if (lastReload && Date.now() - Number(lastReload) < 30_000) return;
  sessionStorage.setItem('chunk-reload-at', String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        {/* BASE_URL é '/' em produção; na prévia pelo code-server é /absproxy/5193/. */}
        <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/+$/, '') || '/'}>
          <App />
          <AvisoDeNovaVersao />
          <Toaster
            position="top-right"
            // Tokens, não zinc: o zinc frio destoava da superfície quente do
            // painel no escuro, e no claro o toast caía no branco da lib.
            // `style` e não classe: o CSS da lib é injetado em runtime e
            // empataria em especificidade com a classe.
            toastOptions={{
              style: {
                background: 'var(--surface)',
                color: 'var(--fg)',
                border: '1px solid var(--border)',
              },
            }}
          />
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>,
)
