import Dexie, { type Table } from 'dexie'

export interface RegistroLocal {
  id: number | string
  [key: string]: unknown
}

export class PostoFenixDB extends Dexie {
  empresas!: Table<RegistroLocal, string>
  clientes!: Table<RegistroLocal, string>
  produtos!: Table<RegistroLocal, string>
  abastecimentos!: Table<RegistroLocal, number>

  constructor() {
    super('PostoFenixDB')

    this.version(1).stores({
      empresas: 'id, nome, cnpj',
      clientes: 'id, nome',
      produtos: 'id, nome, ativo',
      abastecimentos: 'id, empresa, cliente, produto, data, placa, nota, pago'
    })
  }
}

export const db = new PostoFenixDB()

const migracaoConcluida = 'posto-fenix-indexeddb-migracao-v1'

export async function migrarDadosAntigos(): Promise<void> {
  if (localStorage.getItem(migracaoConcluida) === 'sim') return

  const tabelas = [
    ['posto-fenix-empresas', db.empresas],
    ['posto-fenix-clientes', db.clientes],
    ['posto-fenix-produtos', db.produtos],
    ['posto-fenix-abastecimentos', db.abastecimentos],
  ] as const

  await db.transaction('rw', db.empresas, db.clientes, db.produtos, db.abastecimentos, async () => {
    for (const [chave, tabela] of tabelas) {
      const texto = localStorage.getItem(chave)
      if (!texto) continue

      const registros = JSON.parse(texto)
      if (!Array.isArray(registros)) {
        throw new Error(`Dados inválidos encontrados em ${chave}`)
      }

      if (registros.length > 0) {
        await tabela.bulkPut(registros)
      }
    }
  })

  localStorage.setItem(migracaoConcluida, 'sim')
}

export async function verificarBancoLocal() {
  await db.open()

  return {
    empresas: await db.empresas.count(),
    clientes: await db.clientes.count(),
    produtos: await db.produtos.count(),
    abastecimentos: await db.abastecimentos.count(),
  }
}
