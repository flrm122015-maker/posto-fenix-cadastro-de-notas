const { app, BrowserWindow, ipcMain, shell } = require('electron')
const path = require('path')
const fs = require('fs')

const imagensPermitidas = [
  'Relatório de Abastecimento Posto Fênix.png',
  'Fundo-Relatorio-Posto-Fenix.png'
]

ipcMain.handle('ler-imagem-relatorio', async (_event, nome) => {
  if (!imagensPermitidas.includes(nome)) {
    throw new Error('Imagem não autorizada.')
  }

  const arquivo = path.join(app.getAppPath(), 'dist', 'images', nome)
  const dados = await fs.promises.readFile(arquivo)

  return `data:image/png;base64,${dados.toString('base64')}`
})

ipcMain.handle('salvar-abrir-pdf', async (_event, nome, dados) => {
  const nomeSeguro = path.basename(nome).replace(/[<>:"/\\|?*]/g, '-')
  const pasta = path.join(app.getPath('temp'), 'PostoFenix')

  await fs.promises.mkdir(pasta, { recursive: true })

  const arquivo = path.join(pasta, nomeSeguro)
  await fs.promises.writeFile(arquivo, Buffer.from(dados))

  const erro = await shell.openPath(arquivo)

  if (erro) {
    throw new Error(`Não foi possível abrir o PDF: ${erro}`)
  }

  return arquivo
})

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 650,
    title: 'Posto Fênix',
    autoHideMenuBar: true,
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  })

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
}

app.whenReady().then(() => {
  app.setName('Posto Fênix')
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})