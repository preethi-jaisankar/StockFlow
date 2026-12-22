
import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import {
  Boxes,
  LayoutDashboard,
  Package,
  Warehouse,
  ShoppingCart,
  ChartNoAxesCombined,
  Settings,
  Activity,
  Server,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react'

interface SystemStatus {
  application: string
  description: string
  version: string
  status: string
  timestamp: string
}

const navigation = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Products', icon: Package },
  { name: 'Warehouses', icon: Warehouse },
  { name: 'Inventory', icon: Boxes },
  { name: 'Orders', icon: ShoppingCart },
  { name: 'Analytics', icon: ChartNoAxesCombined },
  { name: 'Settings', icon: Settings },
]

function App() {
  const query = useQuery({
    queryKey: ['system-status'],
    queryFn: async ({ signal }) => {
      const [statusResponse, healthResponse] = await Promise.all([
        axios.get<SystemStatus>('/api/v1/status', {
          timeout: 5000,
          signal,
        }),
        axios.get<{ status: string }>('/actuator/health', {
          timeout: 5000,
          signal,
        }),
      ])

      return {
        status: statusResponse.data,
        health: healthResponse.data.status,
      }
    },
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: 30000,
  })

  const status = query.isError
    ? null
    : query.data?.status ?? null

  const health = query.isError
    ? 'UNAVAILABLE'
    : query.data?.health ?? 'UNKNOWN'

  const loading = query.isFetching

  const error = query.isError
    ? 'Unable to connect to the StockFlow backend.'
    : ''

  function fetchStatus() {
    return query.refetch()
  }

  const cards = [
    { name: 'Total Products', icon: Package },
    { name: 'Warehouses', icon: Warehouse },
    { name: 'Inventory Units', icon: Boxes },
    { name: 'Active Orders', icon: ShoppingCart },
  ]

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">

      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col bg-slate-950 p-5 text-white md:flex">

        <div className="mb-12 flex items-center gap-3">
          <div className="rounded-xl bg-blue-600 p-3">
            <Boxes size={26} />
          </div>

          <div>
            <h1 className="text-xl font-bold">
              StockFlow
            </h1>

            <p className="text-xs text-slate-400">
              Inventory Intelligence
            </p>
          </div>
        </div>

        <p className="mb-4 text-xs font-semibold tracking-widest text-slate-500">
          WORKSPACE
        </p>

        <nav className="space-y-2">
          {navigation.map((item, index) => (
            <div
              key={item.name}
              className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm ${
                index === 0
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400'
              }`}
            >
              <item.icon size={19} />
              {item.name}
            </div>
          ))}
        </nav>

        <div className="mt-auto border-t border-slate-800 pt-5">
          <p className="text-sm font-medium">
            StockFlow v1.0.0
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Development Environment
          </p>
        </div>

      </aside>

      <main className="p-6 md:ml-64 md:p-10">

        <header className="mb-10 flex flex-wrap items-center justify-between gap-4">

          <div>
            <p className="mb-2 text-sm font-medium text-blue-600">
              STOCKFLOW / OVERVIEW
            </p>

            <h2 className="text-3xl font-bold">
              Inventory Overview
            </h2>

            <p className="mt-2 text-slate-500">
              Intelligent inventory and order management.
            </p>
          </div>

          <button
            onClick={() => void fetchStatus()}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={loading ? 'animate-spin' : ''}
            />

            {loading ? 'Refreshing...' : 'Refresh Status'}
          </button>

        </header>

        <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

          {cards.map((card) => (
            <div
              key={card.name}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >

              <div className="mb-5 flex items-center justify-between">
                <span className="text-sm text-slate-500">
                  {card.name}
                </span>

                <card.icon
                  size={22}
                  className="text-blue-600"
                />
              </div>

              <p className="text-3xl font-bold">
                —
              </p>

              <p className="mt-3 text-xs text-slate-400">
                Module pending implementation
              </p>

            </div>
          ))}

        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-7 shadow-sm">

          <div className="mb-6 flex items-center gap-3">
            <Activity className="text-blue-600" />

            <h3 className="text-xl font-bold">
              System Health
            </h3>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg bg-red-50 p-4 text-red-700"
            >
              {error}
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-3">

            <div className="rounded-lg border border-slate-200 p-5">

              <Server className="mb-4 text-blue-600" />

              <p className="text-sm text-slate-500">
                Backend API
              </p>

              <p
                className={`mt-2 text-xl font-bold ${
                  status?.status === 'RUNNING'
                    ? 'text-emerald-600'
                    : query.isError
                      ? 'text-red-600'
                      : 'text-slate-500'
                }`}
              >
                {loading && !status
                  ? 'Checking...'
                  : status?.status ?? 'OFFLINE'}
              </p>

            </div>

            <div className="rounded-lg border border-slate-200 p-5">

              <Activity className="mb-4 text-blue-600" />

              <p className="text-sm text-slate-500">
                Application Health
              </p>

              <p
                className={`mt-2 text-xl font-bold ${
                  health === 'UP'
                    ? 'text-emerald-600'
                    : query.isError
                      ? 'text-red-600'
                      : 'text-slate-500'
                }`}
              >
                {loading && !status
                  ? 'Checking...'
                  : health}
              </p>

            </div>

            <div className="rounded-lg border border-slate-200 p-5">

              <ShieldCheck className="mb-4 text-blue-600" />

              <p className="text-sm text-slate-500">
                Application Version
              </p>

              <p className="mt-2 text-xl font-bold">
                {status?.version ?? '—'}
              </p>

            </div>

          </div>

          <div className="mt-6 border-t border-slate-100 pt-5 text-sm text-slate-500">

            <p>
              Last verified:{' '}
              {status
                ? new Date(status.timestamp).toLocaleString()
                : 'Not available'}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Automatically refreshes every 30 seconds while active
            </p>

          </div>

        </section>

        <footer className="mt-10 text-center text-xs text-slate-400">
          StockFlow — Intelligent Inventory & Order Management System
        </footer>

      </main>

    </div>
  )
}

export default App
