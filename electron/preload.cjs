const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('postoFenix', {
  lerImagem: (nome) => ipcRenderer.invoke('ler-imagem-relatorio', nome),
  salvarEAbrirPDF: (nome, dados) =>
    ipcRenderer.invoke('salvar-abrir-pdf', nome, dados)
})