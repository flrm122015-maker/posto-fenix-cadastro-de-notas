import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { migrarDadosAntigos } from './db'
import './index.css'

async function iniciarAplicacao() {
  const raiz = document.getElementById('root')

  if (!raiz) throw new Error('Elemento root não encontrado.')

  try {
    await migrarDadosAntigos()

    ReactDOM.createRoot(raiz).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    )
  } catch (erro) {
    console.error('Erro ao inicializar banco local:', erro)
    raiz.innerHTML = '<div style="padding:30px;font-family:Arial"><h2>Erro ao abrir o banco local</h2><p>Os dados antigos foram preservados. Verifique o console e tente novamente.</p></div>'
  }
}

iniciarAplicacao()
