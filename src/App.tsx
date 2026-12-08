import { useState, type ChangeEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type RegistroLocal } from './db'
import {
  Flame, LayoutDashboard, Fuel, Database,
  FileText, Users, Building2, Bell,
  Plus, TrendingUp, Wallet, Download, Upload,
  Clock, CheckCircle2, Menu, X,
  ArrowUpRight, ChevronRight, Pencil
} from 'lucide-react'
import './index.css'
import Relatorios from './Relatorios'

const modules = [
  { name: 'Painel', icon: LayoutDashboard },
  { name: 'Abastecimentos', icon: Fuel },
  { name: 'Banco de Dados', icon: Database },
  { name: 'Relatórios', icon: FileText },
  { name: 'Produtos', icon: Fuel },
  { name: 'Clientes', icon: Users },
  { name: 'Empresas', icon: Building2 },
]

type Empresa = { id: string; nome: string; cnpj: string }
type ProdutoPreco = { produtoId: string; preco: number }
type Cliente = { id: string; nome: string; produtosPrecos?: ProdutoPreco[] }
type Produto = { id: string; nome: string; unidade: string; ativo: boolean }

type Abastecimento = {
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





function formatarCNPJ(valor: string): string {
  const numeros = valor.replace(/\D/g, '').slice(0, 14)
  return numeros
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}
function Cadastros({ tipo }: { tipo: string }) {
  const empresas = (useLiveQuery(() => db.empresas.toArray(), []) ?? []) as Empresa[]
  const clientes = (useLiveQuery(() => db.clientes.toArray(), []) ?? []) as Cliente[]
  const produtos = (useLiveQuery(() => db.produtos.toArray(), []) ?? []) as Produto[]
  const [nome, setNome] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [unidade, setUnidade] = useState('Litros')
  const [mensagem, setMensagem] = useState('')
  const [clienteGerenciado, setClienteGerenciado] = useState('')
  const [produtoPrecoId, setProdutoPrecoId] = useState('')
  const [preco, setPreco] = useState('')

  const empresa = tipo === 'Empresas'
  const produto = tipo === 'Produtos'
  const lista = empresa ? empresas : produto ? produtos : clientes
  const clienteSelecionado = clientes.find(x => x.id === clienteGerenciado)
  const produtosAtivos = produtos.filter(x => x.ativo)

  async function adicionar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const nomeLimpo = nome.trim()
    if (!nomeLimpo) return

    if (empresa) {
      const cnpjLimpo = formatarCNPJ(cnpj)
      if (cnpjLimpo.replace(/\D/g, '').length !== 14) {
        setMensagem('Informe um CNPJ completo com 14 dígitos.')
        return
      }
      if (empresas.some(x => x.cnpj.replace(/\D/g, '') === cnpjLimpo.replace(/\D/g, ''))) {
        setMensagem('Este CNPJ já está cadastrado.')
        return
      }
      await db.empresas.put({ id: crypto.randomUUID(), nome: nomeLimpo, cnpj: cnpjLimpo } as RegistroLocal)
    } else if (produto) {
      await db.produtos.put({ id: crypto.randomUUID(), nome: nomeLimpo, unidade, ativo: true } as RegistroLocal)
    } else {
      if (clientes.some(x => x.nome.toLowerCase() === nomeLimpo.toLowerCase())) {
        setMensagem('Este cliente já está cadastrado.')
        return
      }
      await db.clientes.put({
        id: crypto.randomUUID(),
        nome: nomeLimpo,
        produtosPrecos: []
      } as RegistroLocal)
    }

    setNome('')
    setCnpj('')
    setMensagem('Cadastro salvo com sucesso.')
  }

  async function excluir(id: string) {
    if (!confirm('Deseja realmente excluir este cadastro?')) return

    if (empresa) {
      await db.empresas.delete(id)
    } else if (produto) {
      await db.produtos.delete(id)
    } else {
      await db.clientes.delete(id)
      if (clienteGerenciado === id) setClienteGerenciado('')
    }
  }

  async function alternarProduto(id: string) {
    const item = produtos.find(x => x.id === id)
    if (item) await db.produtos.put({ ...item, ativo: !item.ativo } as RegistroLocal)
  }

  async function adicionarPreco(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!clienteSelecionado || !produtoPrecoId) {
      setMensagem('Selecione um produto.')
      return
    }

    const valor = Number(preco.replace(',', '.'))
    if (!Number.isFinite(valor) || valor <= 0) {
      setMensagem('Informe um preço por litro maior que zero.')
      return
    }

    const atuais = clienteSelecionado.produtosPrecos ?? []
    const existe = atuais.some(x => x.produtoId === produtoPrecoId)
    const atualizados = existe
      ? atuais.map(x => x.produtoId === produtoPrecoId ? { ...x, preco: valor } : x)
      : [...atuais, { produtoId: produtoPrecoId, preco: valor }]

    await db.clientes.put({ ...clienteSelecionado, produtosPrecos: atualizados } as RegistroLocal)
    setProdutoPrecoId('')
    setPreco('')
    setMensagem(existe ? 'Preço atualizado.' : 'Produto e preço associados ao cliente.')
  }

  async function atualizarPreco(produtoId: string, texto: string) {
    if (!clienteSelecionado) return
    const valor = Number(texto.replace(',', '.'))
    if (!Number.isFinite(valor) || valor <= 0) return

    const atualizados = (clienteSelecionado.produtosPrecos ?? []).map(x =>
      x.produtoId === produtoId ? { ...x, preco: valor } : x
    )
    await db.clientes.put({ ...clienteSelecionado, produtosPrecos: atualizados } as RegistroLocal)
  }

  async function removerPreco(produtoId: string) {
    if (!clienteSelecionado) return
    const atualizados = (clienteSelecionado.produtosPrecos ?? []).filter(x => x.produtoId !== produtoId)
    await db.clientes.put({ ...clienteSelecionado, produtosPrecos: atualizados } as RegistroLocal)
    setMensagem('Associação removida.')
  }

  return (
    <section className={`panel fuel-form-panel ${tipo === "Clientes" ? "clients-page" : tipo === "Produtos" ? "products-page" : ""}`}>
      <div className="panel-heading">
        <div>
          <h2>{empresa ? <Building2 size={19}/> : produto ? <Fuel size={19}/> : <Users size={19}/>} {tipo}</h2>
          <p>{empresa ? 'Cadastre as empresas e seus CNPJs' : produto ? 'Cadastre os combustíveis disponíveis' : 'Cadastre os clientes e seus preços por produto'}</p>
        </div>
        <strong>{lista.length} cadastro(s)</strong>
      </div>

      <form className="master-form" onSubmit={adicionar}>
        <label>
          <span className="master-label-text">Nome {empresa ? 'da empresa' : produto ? 'do produto' : 'do cliente'} *</span>
          <input required value={nome} onChange={e => setNome(e.target.value)} placeholder={empresa ? 'Nome empresarial' : produto ? 'Ex.: Gasolina Comum' : 'Nome completo do cliente'}/>
        </label>

        {empresa && (
          <label>
            <span className="master-label-text">CNPJ *</span>
            <input required type="text" inputMode="numeric" maxLength={18} value={cnpj} onChange={e => setCnpj(formatarCNPJ(e.target.value))} placeholder="00.000.000/0000-00"/>
          </label>
        )}

        {produto && (
          <label>
            <span className="master-label-text">Unidade de medida *</span>
            <select value={unidade} onChange={e => setUnidade(e.target.value)}>
              <option>Litros</option>
              <option>Unidades</option>
              <option>Quilogramas</option>
            </select>
          </label>
        )}

        <button type="submit" className="primary-button"><Plus size={17}/> Cadastrar</button>
      </form>

      {mensagem && <p className="master-message">{mensagem}</p>}

      <div className="master-list">
        {lista.length === 0 ? (
          <div className="empty-state">
            <strong>Nenhum cadastro encontrado</strong>
            <span>Adicione o primeiro registro acima.</span>
          </div>
        ) : lista.map(item => {
          const detalhe = 'cnpj' in item
            ? item.cnpj
            : 'unidade' in item
              ? item.unidade
              : `${item.produtosPrecos?.length ?? 0} produto(s) com preço associado`

          return (
            <div className="master-row" key={item.id}>
              <div>
                <strong>{item.nome}</strong>
                <span>{detalhe}</span>
              </div>
              {!('cnpj' in item) && !('unidade' in item) && (
                <button
                  type="button"
                  className="master-status"
                  onClick={() => {
                    setClienteGerenciado(clienteGerenciado === item.id ? '' : item.id)
                    setMensagem('')
                  }}
                >
                  {clienteGerenciado === item.id ? 'Fechar preços' : 'Gerenciar preços'}
                </button>
              )}
              {'ativo' in item && (
                <button type="button" className="master-status" onClick={() => alternarProduto(item.id)}>
                  {item.ativo ? 'Ativo' : 'Inativo'}
                </button>
              )}
              <button type="button" className="fuel-delete" onClick={() => excluir(item.id)} title="Excluir"><X size={16}/></button>
            </div>
          )
        })}
      </div>

      {!empresa && !produto && clienteSelecionado && (
        <div className="client-prices-backdrop" onClick={() => setClienteGerenciado('')}>
          <section
            className="client-prices-panel client-prices-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="client-prices-title"
            onClick={evento => evento.stopPropagation()}
          >
          <div className="panel-heading">
            <div>
              <h3 id="client-prices-title">Preços de {clienteSelecionado.nome}</h3>
              <p>Associe os produtos cadastrados e defina o preço por litro.</p>
            </div>
            <button
              type="button"
              className="client-prices-close"
              onClick={() => setClienteGerenciado('')}
              aria-label="Fechar gerenciamento de preços"
            >
              <X size={18}/>
            </button>
          </div>

          <form className="client-price-form" onSubmit={adicionarPreco}>
            <label>
              Produto
              <select required value={produtoPrecoId} onChange={e => setProdutoPrecoId(e.target.value)}>
                <option value="">Selecione um produto ativo</option>
                {produtosAtivos.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
              </select>
            </label>
            <label>
              Preço por litro (R$)
              <input required type="number" min="0.01" step="0.01" value={preco} onChange={e => setPreco(e.target.value)} placeholder="0,00"/>
            </label>
            <button type="submit" className="primary-button"><Plus size={16}/> Associar produto</button>
          </form>

          <div className="client-price-list">
            {(clienteSelecionado.produtosPrecos ?? []).length === 0 ? (
              <p className="client-price-empty">Nenhum produto associado a este cliente.</p>
            ) : (clienteSelecionado.produtosPrecos ?? []).map(associacao => {
              const itemProduto = produtos.find(x => x.id === associacao.produtoId)
              return (
                <div className="client-price-row" key={associacao.produtoId}>
                  <strong>{itemProduto?.nome ?? 'Produto não encontrado'}</strong>
                  <label>
                    <span>Preço por litro (R$)</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      defaultValue={associacao.preco}
                      key={`${associacao.produtoId}-${associacao.preco}`}
                      onBlur={e => atualizarPreco(associacao.produtoId, e.target.value)}
                    />
                  </label>
                  <button type="button" className="fuel-delete" onClick={() => removerPreco(associacao.produtoId)} title="Remover associação"><X size={16}/></button>
                </div>
              )
            })}
          </div>
          </section>
        </div>
      )}
    </section>
  )
}
function Abastecimentos() {
  const empresas = (useLiveQuery(() => db.empresas.toArray(), []) ?? []) as Empresa[]
  const clientes = (useLiveQuery(() => db.clientes.toArray(), []) ?? []) as Cliente[]
  const produtos = ((useLiveQuery(() => db.produtos.toArray(), []) ?? []) as Produto[]).filter(p => p.ativo)

  const [form, setForm] = useState({
    empresa: '', cliente: '', data: new Date().toISOString().slice(0, 10),
    nota: '', placa: '', produto: '', quantidade: '', valor: ''
  })
  const [mensagem, setMensagem] = useState('')

  const atualizar = (campo: string, valor: string) =>
    setForm(atual => ({ ...atual, [campo]: valor }))

  const moeda = (valor: number) =>
    valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

  const clienteAtual = clientes.find(x => x.id === form.cliente)
  const quantidadeNumero = Number(form.quantidade.replace(',', '.'))
  const valorNumero = Number(form.valor.replace(',', '.'))
  const precoLitro = quantidadeNumero > 0 && valorNumero > 0
    ? valorNumero / quantidadeNumero
    : null

  async function salvar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()

    const quantidade = Number(form.quantidade.replace(',', '.'))
    const valor = Number(form.valor.replace(',', '.'))

    if (!quantidade || !valor || quantidade <= 0 || valor <= 0) {
      setMensagem('Quantidade e valor devem ser maiores que zero.')
      return
    }

    const novo: Abastecimento = {
      id: Date.now(),
      empresa: form.empresa,
      cliente: form.cliente,
      data: form.data,
      nota: form.nota.trim() || '-',
      placa: form.placa.trim().toUpperCase() || '-',
      produto: form.produto,
      quantidade,
      valor,
    }

    await db.abastecimentos.put(novo as RegistroLocal)
    setMensagem('Abastecimento registrado com sucesso.')
    setForm({
      empresa: '', cliente: '', data: new Date().toISOString().slice(0, 10),
      nota: '', placa: '', produto: '', quantidade: '', valor: ''
    })
  }

  return (
    <div className="fuel-module">
      <section className="panel fuel-form-panel">
        <div className="panel-heading">
          <div>
            <h2><Fuel size={19}/> Novo abastecimento</h2>
            <p>Preencha os dados da nota de abastecimento</p>
          </div>
          <span className="fuel-required">* Campos obrigatórios</span>
        </div>

        {(empresas.length === 0 || clientes.length === 0 || produtos.length === 0) && (
          <div className="master-warning">
            Cadastre primeiro {empresas.length === 0 ? 'uma empresa' : ''}{empresas.length === 0 && clientes.length === 0 ? ', ' : ''}{clientes.length === 0 ? 'um cliente' : ''}{(empresas.length === 0 || clientes.length === 0) && produtos.length === 0 ? ' e ' : ''}{produtos.length === 0 ? 'um produto ativo' : ''} nos respectivos menus.
          </div>
        )}

        <form onSubmit={salvar}>
          <div className="fuel-form-grid">
            <label>Empresa / CNPJ *
              <select required value={form.empresa} onChange={e => atualizar('empresa', e.target.value)}>
                <option value="">Selecione a empresa</option>
                {empresas.map(x => <option key={x.id} value={x.id}>{x.nome} — {x.cnpj}</option>)}
              </select>
            </label>
            <label>Cliente *
              <select required value={form.cliente} onChange={e => atualizar('cliente', e.target.value)}>
                <option value="">Selecione o cliente</option>
                {clientes.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
              </select>
            </label>
            <label>Data *
              <input required type="date" value={form.data} onChange={e => atualizar('data', e.target.value)}/>
            </label>
            <label>Número da nota *
              <input required value={form.nota} onChange={e => atualizar('nota', e.target.value)} placeholder="Número ou -"/>
            </label>
            <label>Placa do veículo *
              <input required value={form.placa} onChange={e => atualizar('placa', e.target.value)} placeholder="ABC1D23 ou -"/>
            </label>
            <label>Produto *
              <select required value={form.produto} onChange={e => atualizar('produto', e.target.value)}>
                <option value="">Selecione o produto</option>
                {produtos.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
              </select>
            </label>
            <label>Quantidade (litros) *
              <input required type="number" min="0.01" step="0.01" value={form.quantidade} onChange={e => atualizar('quantidade', e.target.value)} placeholder="0,00"/>
            </label>
            <label>Valor total (R$) *
              <input required type="number" min="0.01" step="0.01" value={form.valor} onChange={e => atualizar('valor', e.target.value)} placeholder="0,00"/>
            </label>
          </div>

          {clienteAtual && (
            <section className="customer-price-info">
              <div>
                <strong>Preços cadastrados para {clienteAtual.nome}</strong>
                <span>Consulta informativa. A escolha do produto no abastecimento continua manual.</span>
              </div>
              {(clienteAtual.produtosPrecos ?? []).length === 0 ? (
                <p>Este cliente ainda não possui produtos e preços associados.</p>
              ) : (
                <div className="customer-price-chips">
                  {(clienteAtual.produtosPrecos ?? []).map(associacao => {
                    const itemProduto = produtos.find(x => x.id === associacao.produtoId)
                    return (
                      <div className="customer-price-chip" key={associacao.produtoId}>
                        <span>{itemProduto?.nome ?? 'Produto não encontrado'}</span>
                        <strong>{moeda(associacao.preco)}/L</strong>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          <div className="unit-price-preview">
            <span>Preço efetivo calculado por litro</span>
            <strong>{precoLitro !== null ? `${moeda(precoLitro)} / L` : 'Informe quantidade e valor total'}</strong>
            <small>Cálculo informativo: valor total dividido pela quantidade. Não é salvo no registro.</small>
          </div>

          <div className="fuel-form-footer">
            {mensagem && <span className="fuel-message">{mensagem}</span>}
            <button type="button" className="fuel-clear-button" onClick={() => {
              setForm({ empresa: '', cliente: '', data: new Date().toISOString().slice(0, 10), nota: '', placa: '', produto: '', quantidade: '', valor: '' })
              setMensagem('')
            }}>Limpar</button>
            <button type="submit" className="primary-button"><Plus size={17}/> Salvar abastecimento</button>
          </div>
        </form>
      </section>


    </div>
  )
}
type RegistroBanco = Abastecimento & {
  pago?: boolean
  dataPagamento?: string
}

function BancoDados() {
  const registros = (useLiveQuery(() => db.abastecimentos.toArray(), []) ?? []) as RegistroBanco[]
  const empresas = (useLiveQuery(() => db.empresas.toArray(), []) ?? []) as Empresa[]
  const clientes = (useLiveQuery(() => db.clientes.toArray(), []) ?? []) as Cliente[]
  const produtos = (useLiveQuery(() => db.produtos.toArray(), []) ?? []) as Produto[]
  const [registroEdicao, setRegistroEdicao] = useState<RegistroBanco | null>(null)

  const [busca, setBusca] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [cliente, setCliente] = useState('')
  const [produto, setProduto] = useState('')
  const [inicio, setInicio] = useState('')
  const [fim, setFim] = useState('')
  const [situacao, setSituacao] = useState('Todos')

  const filtrados = registros.filter(r =>
    (!busca || r.placa.toLowerCase().includes(busca.toLowerCase()) || r.nota.toLowerCase().includes(busca.toLowerCase())) &&
    (!empresa || r.empresa === empresa) &&
    (!cliente || r.cliente === cliente) &&
    (!produto || r.produto === produto) &&
    (!inicio || r.data >= inicio) &&
    (!fim || r.data <= fim) &&
    (situacao === 'Todos' || (situacao === 'Pagos' ? r.pago : !r.pago))
  )

  const total = filtrados.reduce((s, r) => s + r.valor, 0)
  const recebido = filtrados.filter(r => r.pago).reduce((s, r) => s + r.valor, 0)
  const pendente = total - recebido
  const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

  async function atualizar(novos: RegistroBanco[]) {
    await db.abastecimentos.bulkPut(novos as RegistroLocal[])
  }

  async function pagar(id: number) {
    await atualizar(registros.map(r => r.id === id
      ? { ...r, pago: !r.pago, dataPagamento: !r.pago ? new Date().toISOString().slice(0, 10) : undefined }
      : r
    ))
  }

  async function pagarFiltrados() {
    const pendentes = filtrados.filter(r => !r.pago)
    if (!pendentes.length) {
      alert('Não existem registros pendentes neste filtro.')
      return
    }
    if (!confirm(`Confirmar pagamento de ${pendentes.length} registro(s), no total de ${moeda(pendentes.reduce((s, r) => s + r.valor, 0))}?`)) return

    const ids = new Set(pendentes.map(r => r.id))
    await atualizar(registros.map(r => ids.has(r.id)
      ? { ...r, pago: true, dataPagamento: new Date().toISOString().slice(0, 10) }
      : r
    ))
  }

  async function excluir(id: number) {
    if (!confirm('Deseja excluir este abastecimento permanentemente?')) return
    await db.abastecimentos.delete(id)
  }

  async function editar(r: RegistroBanco) {
    setRegistroEdicao({ ...r })
  }

  async function salvarEdicao(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!registroEdicao) return

    if (!registroEdicao.empresa || !registroEdicao.cliente || !registroEdicao.produto) {
      alert('Preencha empresa, cliente e produto.')
      return
    }

    if (registroEdicao.quantidade <= 0 || registroEdicao.valor <= 0) {
      alert('Quantidade e valor devem ser maiores que zero.')
      return
    }

    await db.abastecimentos.put(registroEdicao as RegistroLocal)
    setRegistroEdicao(null)
  }
  async function criarEbaixarBackup(prefixo: string) {
    const dados = await db.transaction(
      'r',
      db.empresas,
      db.clientes,
      db.produtos,
      db.abastecimentos,
      async () => ({
        empresas: await db.empresas.toArray(),
        clientes: await db.clientes.toArray(),
        produtos: await db.produtos.toArray(),
        abastecimentos: await db.abastecimentos.toArray()
      })
    )

    const backup = {
      format: 'posto-fenix-backup',
      version: 1,
      createdAt: new Date().toISOString(),
      data: dados
    }

    const blob = new Blob(
      [JSON.stringify(backup, null, 2)],
      { type: 'application/json;charset=utf-8' }
    )
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const dataHora = new Date().toISOString().replace(/[:.]/g, '-')

    link.href = url
    link.download = `${prefixo}-${dataHora}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()

    // Mantém a URL ativa tempo suficiente para o navegador iniciar o download.
    window.setTimeout(() => URL.revokeObjectURL(url), 30000)

    return backup
  }

  function exportarBackup() {
    void (async () => {
      try {
        await criarEbaixarBackup('backup-posto-fenix')
        alert('Download do backup iniciado com sucesso.')
      } catch (erro) {
        console.error(erro)
        alert('Não foi possível exportar o backup.')
      }
    })()
  }

  async function restaurarBackup(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const arquivo = input.files?.[0]
    if (!arquivo) return

    try {
      if (arquivo.size > 20 * 1024 * 1024) {
        throw new Error('O arquivo ultrapassa o limite de 20 MB.')
      }

      const texto = await arquivo.text()
      const backupDesconhecido: unknown = JSON.parse(texto)

      const ehObjeto = (valor: unknown): valor is Record<string, unknown> =>
        typeof valor === 'object' && valor !== null && !Array.isArray(valor)

      if (
        !ehObjeto(backupDesconhecido) ||
        backupDesconhecido.format !== 'posto-fenix-backup' ||
        backupDesconhecido.version !== 1 ||
        typeof backupDesconhecido.createdAt !== 'string' ||
        Number.isNaN(Date.parse(backupDesconhecido.createdAt)) ||
        !ehObjeto(backupDesconhecido.data)
      ) {
        throw new Error('Arquivo inválido ou versão de backup incompatível.')
      }

      const dadosBrutos = backupDesconhecido.data

      function validarLista(
        valor: unknown,
        nomeTabela: string,
        validarCampos: (item: Record<string, unknown>) => boolean,
        tipoId: 'string' | 'number'
      ): RegistroLocal[] {
        if (!Array.isArray(valor)) {
          throw new Error(`A tabela ${nomeTabela} não contém uma lista válida.`)
        }

        const ids = new Set<string | number>()

        for (const item of valor) {
          if (
            !ehObjeto(item) ||
            typeof item.id !== tipoId ||
            (tipoId === 'number' && !Number.isFinite(item.id as number)) ||
            (tipoId === 'string' && !(item.id as string).trim()) ||
            !validarCampos(item)
          ) {
            throw new Error(`Foram encontrados registros inválidos na tabela ${nomeTabela}.`)
          }

          if (ids.has(item.id as string | number)) {
            throw new Error(`Existem IDs duplicados na tabela ${nomeTabela}.`)
          }

          ids.add(item.id as string | number)
        }

        return valor as RegistroLocal[]
      }

      const empresas = validarLista(
        dadosBrutos.empresas,
        'empresas',
        item => typeof item.nome === 'string' && typeof item.cnpj === 'string',
        'string'
      )

      const clientes = validarLista(
        dadosBrutos.clientes,
        'clientes',
        item =>
          typeof item.nome === 'string' &&
          (
            item.produtosPrecos === undefined ||
            (
              Array.isArray(item.produtosPrecos) &&
              item.produtosPrecos.every(preco =>
                ehObjeto(preco) &&
                typeof preco.produtoId === 'string' &&
                typeof preco.preco === 'number' &&
                Number.isFinite(preco.preco) &&
                preco.preco > 0
              )
            )
          ),
        'string'
      )

      const produtos = validarLista(
        dadosBrutos.produtos,
        'produtos',
        item =>
          typeof item.nome === 'string' &&
          typeof item.unidade === 'string' &&
          typeof item.ativo === 'boolean',
        'string'
      )

      const abastecimentos = validarLista(
        dadosBrutos.abastecimentos,
        'abastecimentos',
        item =>
          typeof item.empresa === 'string' &&
          typeof item.cliente === 'string' &&
          typeof item.data === 'string' &&
          typeof item.nota === 'string' &&
          typeof item.placa === 'string' &&
          typeof item.produto === 'string' &&
          typeof item.quantidade === 'number' &&
          Number.isFinite(item.quantidade) &&
          item.quantidade > 0 &&
          typeof item.valor === 'number' &&
          Number.isFinite(item.valor) &&
          item.valor > 0 &&
          (item.pago === undefined || typeof item.pago === 'boolean') &&
          (item.dataPagamento === undefined || typeof item.dataPagamento === 'string'),
        'number'
      )

      const dataBackup = new Date(backupDesconhecido.createdAt).toLocaleString('pt-BR')
      const resumo =
        `Data do backup: ${dataBackup}\n\n` +
        `Empresas: ${empresas.length}\n` +
        `Clientes: ${clientes.length}\n` +
        `Produtos: ${produtos.length}\n` +
        `Abastecimentos: ${abastecimentos.length}`

      const confirmado = confirm(
        'ATENÇÃO: a restauração substituirá TODOS os dados atuais.\n\n' +
        'Conteúdo do arquivo selecionado:\n' + resumo +
        '\n\nAntes da substituição, o sistema iniciará o download de um backup de segurança dos dados atuais.\n\n' +
        'Deseja continuar?'
      )

      if (!confirmado) return

      // Gera uma cópia dos dados atuais antes de qualquer alteração.
      await criarEbaixarBackup('backup-seguranca-antes-da-restauracao')

      const backupDeSegurancaConfirmado = confirm(
        'O download do backup de segurança foi iniciado.\n\n' +
        'Verifique se o arquivo "backup-seguranca-antes-da-restauracao" apareceu na pasta Downloads.\n\n' +
        'Somente depois de confirmar que o arquivo foi baixado, clique em OK para substituir os dados atuais.\n\n' +
        'Clique em Cancelar para interromper a restauração.'
      )

      if (!backupDeSegurancaConfirmado) return

      await db.transaction(
        'rw',
        db.empresas,
        db.clientes,
        db.produtos,
        db.abastecimentos,
        async () => {
          await db.empresas.clear()
          await db.clientes.clear()
          await db.produtos.clear()
          await db.abastecimentos.clear()

          if (empresas.length) await db.empresas.bulkPut(empresas)
          if (clientes.length) await db.clientes.bulkPut(clientes)
          if (produtos.length) await db.produtos.bulkPut(produtos)
          if (abastecimentos.length) await db.abastecimentos.bulkPut(abastecimentos)
        }
      )

      alert(
        'Backup restaurado com sucesso.\n\n' +
        'Os dados anteriores foram substituídos. Verifique a pasta de downloads para localizar o backup de segurança.'
      )
    } catch (erro) {
      console.error(erro)
      alert(
        erro instanceof Error
          ? `Falha na restauração: ${erro.message}`
          : 'Não foi possível restaurar o backup.'
      )
    } finally {
      input.value = ''
    }
  }

  return (
    <div className="database-module">
      <div className="database-welcome-row">
        <div className="database-welcome-copy">
          <div className="eyebrow"><span/> SISTEMA ADMINISTRATIVO</div>
          <h1>Banco de Dados</h1>
          <p>Bem-vindo ao sistema de gestão do Posto Fênix.</p>
        </div>
                        <section className="database-top-stats">
            <div className="stat-card">
              <span>Total filtrado</span>
              <strong>{moeda(total)}</strong>
              <small>{filtrados.length} registro(s)</small>
            </div>
            <div className="stat-card">
              <span>Recebido</span>
              <strong className="db-paid">{moeda(recebido)}</strong>
              <small>Pagamentos confirmados</small>
            </div>
            <div className="stat-card">
              <span>Pendente</span>
              <strong className="db-pending">{moeda(pendente)}</strong>
              <small>Valores a receber</small>
            </div>
        </section>
        <div className="database-header-actions">
          <button className="primary-button" onClick={exportarBackup}>
            <Download size={17}/> Exportar backup
          </button>
          <label className="primary-button" style={{ cursor: 'pointer' }}>
            <Upload size={17}/> Restaurar backup
            <input type="file" accept=".json,application/json" onChange={restaurarBackup} style={{ display: 'none' }}/>
          </label>
        </div>
      </div>

      <section className="panel database-panel">
        <div className="panel-heading">
          <div><h2><Database size={19}/> Consulta de abastecimentos</h2><p>Pesquise, filtre e gerencie seus registros</p></div>
          <button className="primary-button" onClick={pagarFiltrados}><CheckCircle2 size={17}/> Pagar pendentes filtrados</button>
        </div>




        <div className="database-filters">
          <label className="db-search">Pesquisar placa ou nota
            <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Digite a placa ou número da nota"/>
          </label>
          <label>Empresa
            <select value={empresa} onChange={e => setEmpresa(e.target.value)}>
              <option value="">Todas</option>
              {empresas.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </select>
          </label>
          <label>Cliente
            <select value={cliente} onChange={e => setCliente(e.target.value)}>
              <option value="">Todos</option>
              {clientes.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </select>
          </label>
          <label>Produto
            <select value={produto} onChange={e => setProduto(e.target.value)}>
              <option value="">Todos</option>
              {produtos.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </select>
          </label>
          <label>Data inicial
            <input type="date" value={inicio} onChange={e => setInicio(e.target.value)}/>
          </label>
          <label>Data final
            <input type="date" value={fim} onChange={e => setFim(e.target.value)}/>
          </label>
          <label>Pagamento
            <select value={situacao} onChange={e => setSituacao(e.target.value)}>
              <option>Todos</option><option>Pagos</option><option>Pendentes</option>
            </select>
          </label>
          <button className="fuel-clear-button" onClick={() => {
            setBusca(''); setEmpresa(''); setCliente(''); setProduto('')
            setInicio(''); setFim(''); setSituacao('Todos')
          }}>Limpar filtros</button>
        </div>

        <div className="database-table-wrap">
          <table className="fuel-table database-table">
            <thead><tr><th>Data</th><th>Empresa</th><th>Cliente</th><th>Nota</th><th>Placa</th><th>Produto</th><th>Qtd.</th><th>Valor</th><th>Pagamento</th><th>Ações</th></tr></thead>
            <tbody>
              {filtrados.map(r => (
                <tr key={r.id}>
                  <td>{new Date(r.data + 'T12:00:00').toLocaleDateString('pt-BR')}</td>
                  <td>{empresas.find(x => x.id === r.empresa)?.nome || 'Empresa removida'}</td>
                  <td>{clientes.find(x => x.id === r.cliente)?.nome || 'Cliente removido'}</td>
                  <td>{r.nota}</td><td>{r.placa}</td>
                  <td>{produtos.find(x => x.id === r.produto)?.nome || 'Produto removido'}</td>
                  <td>{r.quantidade.toLocaleString('pt-BR')} L</td>
                  <td>{moeda(r.valor)}</td>
                  <td>
                    <button className={r.pago ? 'db-status paid' : 'db-status pending'} onClick={() => pagar(r.id)}>
                      {r.pago ? 'Pago' : 'Pendente'}
                    </button>
                    {r.pago && r.dataPagamento && <small className="db-payment-date">{r.dataPagamento.split('-').reverse().join('/')}</small>}
                  </td>
                  <td className="db-actions">
                    <button title="Editar" onClick={() => editar(r)}><Pencil size={16}/></button>
                    <button title="Excluir" onClick={() => excluir(r.id)}><X size={16}/></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtrados.length === 0 && <div className="empty-state"><strong>Nenhum registro encontrado</strong><span>Altere os filtros ou cadastre um abastecimento.</span></div>}
        </div>
        <div className="database-footer">Exibindo {filtrados.length} de {registros.length} registro(s). O pagamento em lote considera somente os registros exibidos pelo filtro atual.</div>
      </section>
      {registroEdicao && (
        <div className="edit-modal-overlay" onClick={() => setRegistroEdicao(null)}>
          <section className="edit-modal" onClick={e => e.stopPropagation()}>
            <div className="edit-modal-header">
              <div>
                <h2><Pencil size={19}/> Editar abastecimento</h2>
                <p>Altere os dados do registro selecionado</p>
              </div>
              <button type="button" className="edit-modal-close" onClick={() => setRegistroEdicao(null)}>
                <X size={20}/>
              </button>
            </div>

            <form onSubmit={salvarEdicao}>
              <div className="edit-modal-grid">
                <label>Empresa *
                  <select required value={registroEdicao.empresa} onChange={e => setRegistroEdicao(a => a ? {...a, empresa:e.target.value} : a)}>
                    <option value="">Selecione</option>
                    {empresas.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
                  </select>
                </label>
                <label>Cliente *
                  <select required value={registroEdicao.cliente} onChange={e => setRegistroEdicao(a => a ? {...a, cliente:e.target.value} : a)}>
                    <option value="">Selecione</option>
                    {clientes.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
                  </select>
                </label>
                <label>Data *
                  <input required type="date" value={registroEdicao.data} onChange={e => setRegistroEdicao(a => a ? {...a, data:e.target.value} : a)}/>
                </label>
                <label>Número da nota *
                  <input required value={registroEdicao.nota} onChange={e => setRegistroEdicao(a => a ? {...a, nota:e.target.value} : a)}/>
                </label>
                <label>Placa *
                  <input required value={registroEdicao.placa} onChange={e => setRegistroEdicao(a => a ? {...a, placa:e.target.value.toUpperCase()} : a)}/>
                </label>
                <label>Produto *
                  <select required value={registroEdicao.produto} onChange={e => setRegistroEdicao(a => a ? {...a, produto:e.target.value} : a)}>
                    <option value="">Selecione</option>
                    {produtos.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
                  </select>
                </label>
                <label>Quantidade (litros) *
                  <input required type="number" min="0.01" step="0.01" value={registroEdicao.quantidade} onChange={e => setRegistroEdicao(a => a ? {...a, quantidade:Number(e.target.value)} : a)}/>
                </label>
                <label>Valor total (R$) *
                  <input required type="number" min="0.01" step="0.01" value={registroEdicao.valor} onChange={e => setRegistroEdicao(a => a ? {...a, valor:Number(e.target.value)} : a)}/>
                </label>
              </div>
              <div className="edit-modal-footer">
                <button type="button" className="fuel-clear-button" onClick={() => setRegistroEdicao(null)}>Cancelar</button>
                <button type="submit" className="primary-button"><CheckCircle2 size={17}/> Salvar alterações</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}

function App() {
  const [active, setActive] = useState('Painel')
  const [mobileMenu, setMobileMenu] = useState(false)

  // Indicadores do Painel: leitura direta dos abastecimentos no IndexedDB.
  const registrosPainel = (useLiveQuery(() => db.abastecimentos.toArray(), []) ?? []) as (Abastecimento & { pago?: boolean })[]
  const quantidadePainel = registrosPainel.length
  const totalPainel = registrosPainel.reduce((soma, registro) => soma + (Number(registro.valor) || 0), 0)
  const recebidoPainel = registrosPainel.filter(registro => registro.pago).reduce((soma, registro) => soma + (Number(registro.valor) || 0), 0)
  const pendentePainel = totalPainel - recebidoPainel
  const moedaPainel = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-symbol"><Flame size={30}/></div>
          <div>
            <strong>POSTO FÊNIX</strong>
            <span>SISTEMA DE GESTÃO</span>
          </div>
          <button className="mobile-close" onClick={() => setMobileMenu(false)}>
            <X/>
          </button>
        </div>

        <div className="menu-label">MENU PRINCIPAL</div>

        <nav>
          {modules.map(item => {
            const Icon = item.icon
            return (
              <button
                key={item.name}
                className={`nav-item ${active === item.name ? 'active' : ''}`}
                onClick={() => {
                  setActive(item.name)
                  setMobileMenu(false)
                }}
              >
                <Icon size={19}/>
                <span>{item.name}</span>
                {active === item.name && <ChevronRight size={16}/>}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="footer-flame"><Flame size={22}/></div>
          <strong>Posto Fênix</strong>
          <span>Gestão inteligente de abastecimentos</span>
          <small>Versão 1.0.0</small>
        </div>
      </aside>

      {mobileMenu && <div className="overlay" onClick={() => setMobileMenu(false)}/>}

      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileMenu(true)}>
            <Menu/>
          </button>
          <div className="breadcrumb">
            <span>Posto Fênix</span>
            <ChevronRight size={15}/>
            <strong>{active}</strong>
          </div>
          <div className="top-actions">
            <button className="icon-button" aria-label="Notificações">
              <Bell size={19}/>
            </button>
            <div className="user-profile">
              <div className="avatar">PF</div>
              <div className="user-info">
                <strong>Administrador</strong>
                <span>Acesso ao sistema</span>
              </div>
            </div>
          </div>
        </header>

        <div className={`page-container ${active === 'Banco de Dados' ? 'database-page' : ''}`}>
          {active !== 'Banco de Dados' && (<div className="welcome-row">
            <div>
              <div className="eyebrow"><span/> SISTEMA ADMINISTRATIVO</div>
              <h1>{active === 'Painel' ? 'Visão geral' : active}</h1>
              <p>Bem-vindo ao sistema de gestão do Posto Fênix.</p>
            </div>
            <div className="date-label">
              <Clock size={16}/>
              Ambiente administrativo
            </div>
          </div>
          )}

          {active === 'Painel' ? (
            <>
              <section className="stats-grid">
                <div className="stat-card">
                  <div className="stat-top">
                    <span>Abastecimentos</span>
                    <div className="stat-icon orange"><Fuel/></div>
                  </div>
                  <strong className="stat-value">{quantidadePainel}</strong>
                  <span className="stat-note">Registros cadastrados</span>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Total registrado</span>
                    <div className="stat-icon blue"><Wallet/></div>
                  </div>
                  <strong className="stat-value">{moedaPainel(totalPainel)}</strong>
                  <span className="stat-note">Valor dos abastecimentos</span>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Pagamentos pendentes</span>
                    <div className="stat-icon yellow"><Clock/></div>
                  </div>
                  <strong className="stat-value">{moedaPainel(pendentePainel)}</strong>
                  <span className="stat-note">Valores a receber</span>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Pagamentos recebidos</span>
                    <div className="stat-icon green"><CheckCircle2/></div>
                  </div>
                  <strong className="stat-value">{moedaPainel(recebidoPainel)}</strong>
                  <span className="stat-note">Valores já recebidos</span>
                </div>
              </section>

              <section className="content-grid">
                <div className="panel quick-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Acesso rápido</h2>
                      <p>Principais operações do sistema</p>
                    </div>
                    <ArrowUpRight size={20}/>
                  </div>

                  <div className="quick-grid">
                    <button onClick={() => setActive('Abastecimentos')} className="quick-item">
                      <div className="quick-icon red"><Plus/></div>
                      <strong>Novo abastecimento</strong>
                      <span>Registrar uma nota</span>
                    </button>
                    <button onClick={() => setActive('Banco de Dados')} className="quick-item">
                      <div className="quick-icon blue"><Database/></div>
                      <strong>Consultar registros</strong>
                      <span>Pesquisar abastecimentos</span>
                    </button>
                    <button onClick={() => setActive('Relatórios')} className="quick-item">
                      <div className="quick-icon gold"><FileText/></div>
                      <strong>Gerar relatório</strong>
                      <span>Exportar documentos PDF</span>
                    </button>
                    <button onClick={() => setActive('Clientes')} className="quick-item">
                      <div className="quick-icon teal"><Users/></div>
                      <strong>Cadastrar cliente</strong>
                      <span>Adicionar novo cliente</span>
                    </button>
                  </div>
                </div>

                <div className="panel status-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Estrutura do sistema</h2>
                      <p>Módulos administrativos</p>
                    </div>
                    <TrendingUp size={20}/>
                  </div>
                  {modules.slice(1).map((item) => {
                    const Icon = item.icon
                    return (
                      <button className="module-row" key={item.name}
                        onClick={() => setActive(item.name)}>
                        <div className="module-icon"><Icon size={18}/></div>
                        <span>{item.name}</span>
                        <ChevronRight size={17}/>
                      </button>
                    )
                  })}
                </div>
              </section>

            </>
          ) : active === 'Abastecimentos' ? (
            <Abastecimentos />
          ) : active === 'Banco de Dados' ? (
            <BancoDados />
          ) : active === 'Relatórios' ? (
            <Relatorios />
          ) : ['Empresas', 'Clientes', 'Produtos'].includes(active) ? (
            <Cadastros tipo={active} />
          ) : (
            <section className="panel module-placeholder">
              <div className="placeholder-icon"><Flame size={30}/></div>
              <h2>{active}</h2>
              <p>Este módulo será desenvolvido na próxima etapa.</p>
              <span>A estrutura de navegação já está preparada.</span>
              <button className="primary-button" onClick={() => setActive('Painel')}>
                Voltar ao painel
              </button>
            </section>
          )}

          <footer className="page-footer">
            <span>POSTO FÊNIX © 2026</span>
            <span>Sistema de Gestão • Versão 1.0.0</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default App
