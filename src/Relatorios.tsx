import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { db } from './db'
import { FileText, Download, Receipt } from 'lucide-react'

interface EmpresaRelatorio {
  id: string
  nome: string
  cnpj: string
}

interface ClienteRelatorio {
  id: string
  nome: string
}

interface ProdutoRelatorio {
  id: string
  nome: string
  unidade: string
}

interface AbastecimentoRelatorio {
  id: number
  empresa: string
  cliente: string
  data: string
  nota: string
  placa: string
  produto: string
  quantidade: number
  valor: number
}
async function carregarImagemRelatorio(nome: string): Promise<string> {
  const api = (window as Window & {
    postoFenix?: { lerImagem: (nome: string) => Promise<string> }
  }).postoFenix

  if (api?.lerImagem) {
    return api.lerImagem(nome)
  }

  const resposta = await fetch(
    `${import.meta.env.BASE_URL}images/${encodeURIComponent(nome)}`,
    { cache: 'no-store' }
  )

  if (!resposta.ok) {
    throw new Error(`Não foi possível localizar a imagem: ${nome}`)
  }

  const blob = await resposta.blob()

  return new Promise<string>((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onload = () => resolve(String(leitor.result))
    leitor.onerror = () => reject(new Error('Falha ao ler a imagem.'))
    leitor.readAsDataURL(blob)
  })
}

export default function Relatorios() {
  const empresas = (useLiveQuery(() => db.empresas.toArray(), []) ?? []) as unknown as EmpresaRelatorio[]
  const clientes = (useLiveQuery(() => db.clientes.toArray(), []) ?? []) as unknown as ClienteRelatorio[]
  const produtos = (useLiveQuery(() => db.produtos.toArray(), []) ?? []) as unknown as ProdutoRelatorio[]
  const registros = (useLiveQuery(() => db.abastecimentos.toArray(), []) ?? []) as unknown as AbastecimentoRelatorio[]

  const [empresa, setEmpresa] = useState('')
  const [cliente, setCliente] = useState('')
  const [inicio, setInicio] = useState('')
  const [fim, setFim] = useState('')
  const [mensagem, setMensagem] = useState('')

  const lista = registros.filter(r =>
    r.empresa === empresa &&
    r.cliente === cliente &&
    r.data >= inicio &&
    r.data <= fim
  ).sort((a, b) => String(a.data).localeCompare(String(b.data)))

  const dinheiro = (v: number) => Number(v || 0).toLocaleString('pt-BR', {
    style: 'currency', currency: 'BRL'
  })

  const dataBR = (v: string) => v
    ? new Date(v + 'T12:00:00').toLocaleDateString('pt-BR')
    : ''

  const total = lista.reduce((s, r) => s + Number(r.valor || 0), 0)

  async function gerarPDF() {
    setMensagem('')

    if (!empresa || !cliente || !inicio || !fim) {
      setMensagem('Preencha todos os filtros.')
      return
    }

    if (inicio > fim) {
      setMensagem('A data inicial não pode ser maior que a data final.')
      return
    }

    if (!lista.length) {
      setMensagem('Nenhum abastecimento encontrado nesse período.')
      return
    }

    const emp = empresas.find(e => e.id === empresa)
    const cli = clientes.find(c => c.id === cliente)

    if (!emp || !cli) {
      setMensagem('Empresa ou cliente não encontrado.')
      return
    }

    const pdf = new jsPDF('p', 'mm', 'a4')
    const largura = pdf.internal.pageSize.getWidth()
            // Carregar imagem oficial do Posto Fênix
    let imagemBanner: string

    try {
      imagemBanner = await carregarImagemRelatorio(
        'Relatório de Abastecimento Posto Fênix.png'
      )
    } catch (erro) {
      console.error('Erro ao carregar banner:', erro)
      setMensagem('Não foi possível carregar a imagem do cabeçalho.')
      return
    }

    // Carregar o fundo oficial do relatório
    let imagemFundo: string

    try {
      imagemFundo = await carregarImagemRelatorio(
        'Fundo-Relatorio-Posto-Fenix.png'
      )
    } catch (erro) {
      console.error('Erro ao carregar fundo:', erro)
      setMensagem('Não foi possível carregar o fundo do relatório.')
      return
    }
    // Aplicar o fundo na primeira página, atrás do conteúdo
    pdf.addImage(imagemFundo, 'PNG', 0, 0, largura, 297)
    // Banner proporcional, sem distorção
    pdf.addImage(imagemBanner, 'PNG', 10, 8, 190, 33.74)
    // Identificação compacta
    pdf.setTextColor(23, 32, 51)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.text('DADOS DO RELATÓRIO', 14, 52)

    pdf.setDrawColor(220, 225, 230)
    pdf.line(14, 54, largura - 14, 54)

    pdf.setFontSize(10)
    pdf.setTextColor(105, 115, 130)
    pdf.text('POSTO / EMPRESA', 14, 64)
    pdf.text('CNPJ', 112, 64)
    pdf.text('CLIENTE', 14, 80)
    pdf.text('PERÍODO', 112, 80)

    pdf.setTextColor(35, 45, 60)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(10)
    pdf.text(String(emp.nome), 14, 71)
    pdf.text(String(emp.cnpj), 112, 71)
    pdf.text(String(cli.nome), 14, 86)
    pdf.text(`${dataBR(inicio)} até ${dataBR(fim)}`, 112, 86)
    // Tabela compacta para acomodar mais registros por página
    autoTable(pdf, {
      startY: 94,
      head: [[
        'Data',
        'Nº Nota',
        'Placa',
        'Produto',
        'Quantidade',
        'Valor Total'
      ]],
      body: lista.map(r => {
        const produto = produtos.find(p => p.id === r.produto)
        return [
          dataBR(r.data),
          String(r.nota || '-'),
          String(r.placa || '-'),
          String(produto?.nome || 'Produto removido'),
          `${Number(r.quantidade || 0).toLocaleString('pt-BR')} ${produto?.unidade || ''}`.trim(),
          dinheiro(r.valor)
        ]
      }),
      theme: 'grid',
      showHead: 'everyPage',
      headStyles: {
        fillColor: [23, 32, 51],
        textColor: 255,
        fontStyle: 'bold',
        fontSize: 10,
        cellPadding: 3,
        halign: 'center'
      },
      bodyStyles: {
        fontSize: 10,
        textColor: [40, 45, 55],
        cellPadding: { top: 1.8, bottom: 1.8, left: 3, right: 3 },
        minCellHeight: 8
      },
      alternateRowStyles: { fillColor: [247, 248, 250] },
      columnStyles: {
        0: { cellWidth: 24, halign: 'center' },
        1: { cellWidth: 23, halign: 'center' },
        2: { cellWidth: 25, halign: 'center' },
        3: { cellWidth: 48, halign: 'center' },
        4: { cellWidth: 28, halign: 'center' },
        5: { halign: 'center' }
      },
      margin: { left: 14, right: 14, bottom: 18 },
      willDrawPage: (dadosPagina) => {
        if (dadosPagina.pageNumber > 1) {
          pdf.addImage(imagemFundo, 'PNG', 0, 0, largura, 297)
        }
      },

    })

    // Total geral compacto, depois da tabela
    const tabelaFinal = pdf as jsPDF & {
      lastAutoTable: { finalY: number }
    }
    let y = tabelaFinal.lastAutoTable.finalY + 7

    if (y + 15 > 270) {
      pdf.addPage()
      pdf.addImage(imagemFundo, 'PNG', 0, 0, largura, 297)
      y = 25
    }

    pdf.setFillColor(245, 247, 249)
    pdf.roundedRect(105, y, 91, 18, 2, 2, 'F')

    pdf.setTextColor(75, 85, 99)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.text('VALOR TOTAL GERAL', 110, y + 11.5)

    pdf.setTextColor(198, 40, 40)
    pdf.setFontSize(10)
    pdf.text(dinheiro(total), 191, y + 11.5, { align: 'right' })

    // Somente assinatura do cliente
    y += 34

    if (y + 15 > 270) {
      pdf.addPage()
      pdf.addImage(imagemFundo, 'PNG', 0, 0, largura, 297)
      y = 45
    }

    pdf.setDrawColor(130, 140, 150)
    pdf.line(60, y, 150, y)

    pdf.setTextColor(90, 100, 115)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(10)
    pdf.text('Assinatura do cliente', 105, y + 7, { align: 'center' })

    // Atualiza a paginação final, incluindo páginas adicionais
    const paginas = pdf.getNumberOfPages()

    for (let i = 1; i <= paginas; i++) {
      pdf.setPage(i)
      pdf.setDrawColor(225, 229, 235)
      pdf.line(14, 283, largura - 14, 283)
      pdf.setTextColor(120, 125, 135)
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(7)
      pdf.text('POSTO FÊNIX | Relatório de abastecimento', 14, 288)
      pdf.text(`Página ${i} de ${paginas}`, largura - 14, 288, { align: 'right' })
    }

    const nome = String(cli.nome).replace(/[^a-zA-Z0-9]/g, '-')
    const nomeArquivo = `relatorio-${nome}-${inicio}-${fim}.pdf`
    const apiPDF = (window as Window & {
      postoFenix?: {
        salvarEAbrirPDF: (nome: string, dados: ArrayBuffer) => Promise<string>
      }
    }).postoFenix

    if (apiPDF?.salvarEAbrirPDF) {
      const dadosPDF = pdf.output('arraybuffer')
      await apiPDF.salvarEAbrirPDF(nomeArquivo, dadosPDF)
    } else {
      pdf.save(nomeArquivo)
    }
    setMensagem('PDF gerado com sucesso.')
  }

  return (
    <div className="fuel-module reports-module">
      <section className="panel fuel-form-panel">
        <div className="panel-heading">
          <div>
            <h2><FileText size={19} /> Relatório para cliente</h2>
            <p>Selecione a empresa, o cliente e o período.</p>
          </div>
        </div>

        <div className="form-grid">
          <label className="form-field">
            <span>Posto / Empresa</span>
            <select value={empresa} onChange={e => setEmpresa(e.target.value)}>
              <option value="">Selecione a empresa</option>
              {empresas.map(e => <option key={e.id} value={e.id}>{e.nome} - {e.cnpj}</option>)}
            </select>
          </label>

          <label className="form-field">
            <span>Cliente</span>
            <select value={cliente} onChange={e => setCliente(e.target.value)}>
              <option value="">Selecione o cliente</option>
              {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>

          <label className="form-field">
            <span>Data inicial</span>
            <input type="date" value={inicio} onChange={e => setInicio(e.target.value)} />
          </label>

          <label className="form-field">
            <span>Data final</span>
            <input type="date" value={fim} onChange={e => setFim(e.target.value)} />
          </label>
        </div>

        <button className="primary-button" onClick={gerarPDF} style={{ marginTop: 12 }}>
          <Download size={17} /> Gerar relatório PDF
        </button>

        {mensagem && <p style={{ marginTop: 14, fontWeight: 600 }}>{mensagem}</p>}
      </section>

      <section className="panel fuel-list-panel">
        <div className="panel-heading">
          <div>
            <h2><Receipt size={19} /> Prévia dos abastecimentos</h2>
            <p>{lista.length} registro(s) encontrado(s)</p>
          </div>
          <strong>{dinheiro(total)}</strong>
        </div>

        <div className="fuel-table-wrap">
          <table className="fuel-table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Nota</th>
                <th>Placa</th>
                <th>Produto</th>
                <th>Quantidade</th>
                <th>Valor Total</th>
              </tr>
            </thead>
            <tbody>
              {lista.map(r => {
                const p = produtos.find(x => x.id === r.produto)
                return (
                  <tr key={r.id}>
                    <td>{dataBR(r.data)}</td>
                    <td>{r.nota}</td>
                    <td>{r.placa}</td>
                    <td>{p?.nome || 'Produto removido'}</td>
                    <td>{r.quantidade} {p?.unidade || ''}</td>
                    <td>{dinheiro(r.valor)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {lista.length === 0 && (
            <div className="empty-state">
              <strong>Nenhum registro para exibir</strong>
              <span>Selecione empresa, cliente e período.</span>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
