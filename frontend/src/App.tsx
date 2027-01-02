import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import {
  Activity, Boxes, ChartNoAxesCombined, LayoutDashboard, LockKeyhole,
  LogIn, LogOut, Mail, Package, Plus, RefreshCw, Server, ShieldCheck,
  ShoppingCart, User, Warehouse, History,
} from 'lucide-react'

interface SystemStatus {
  application: string
  description: string
  version: string
  status: string
  timestamp: string
}
interface AuthResponse {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
}
interface Product {
  id: string
  sku: string
  name: string
  description: string | null
  categoryId: string | null
  categoryName: string | null
  unitPrice: number
  reorderLevel: number
  active: boolean
  createdAt: string
  updatedAt: string
}
interface Category { id: string; name: string }
interface WarehouseRecord {
  id: string
  name: string
  code: string
  address: string | null
  active: boolean
  createdAt: string
  updatedAt: string
}
interface InventoryRecord {
  id: string
  productId: string
  productName: string
  warehouseId: string
  warehouseName: string
  quantity: number
  updatedAt: string
}
interface OrderItemRecord {
  id: string
  productId: string
  productName: string
  sku: string
  quantity: number
  unitPrice: number
  lineTotal: number
}
interface OrderRecord {
  id: string
  orderNumber: string
  customerName: string
  customerEmail: string | null
  warehouseId: string
  warehouseName: string
  status: string
  totalAmount: number
  notes: string | null
  items: OrderItemRecord[]
  createdAt: string
  updatedAt: string
}
type AuthSession = AuthResponse
type AuthMode = 'login' | 'register'
type Page = 'Overview' | 'Products' | 'Inventory' | 'Warehouses' | 'Orders' | 'Analytics' | 'Audit History'

interface InventoryMovementRecord {
  id: string
  productId: string
  productName: string
  warehouseId: string
  warehouseName: string
  movementType: string
  quantityBefore: number
  quantityAfter: number
  quantityDelta: number
  reason: string | null
  performedBy: string
  referenceType: string | null
  referenceId: string | null
  createdAt: string
}

interface InventoryMovementPage {
  content: InventoryMovementRecord[]
  totalPages: number
  totalElements: number
  number: number
  size: number
}

const orderStatusActions: Record<string, { label: string; status: string }[]> = {
  PENDING: [
    { label: 'Confirm', status: 'CONFIRMED' },
    { label: 'Cancel', status: 'CANCELLED' },
  ],
  CONFIRMED: [
    { label: 'Process', status: 'PROCESSING' },
    { label: 'Cancel', status: 'CANCELLED' },
  ],
  PROCESSING: [
    { label: 'Ship', status: 'SHIPPED' },
    { label: 'Cancel', status: 'CANCELLED' },
  ],
  SHIPPED: [{ label: 'Deliver', status: 'DELIVERED' }],
  DELIVERED: [],
  CANCELLED: [],
}

const API = axios.create({ baseURL: import.meta.env.VITE_API_URL || '', timeout: 10000 })
const navigation = [
  { name: 'Overview' as const, icon: LayoutDashboard },
  { name: 'Products' as const, icon: Package },
  { name: 'Warehouses' as const, icon: Warehouse },
  { name: 'Inventory' as const, icon: Boxes },
  { name: 'Audit History' as const, icon: History },
  { name: 'Orders' as const, icon: ShoppingCart },
  { name: 'Analytics' as const, icon: ChartNoAxesCombined },
]

function loadSession(): AuthSession | null {
  try {
    const saved = localStorage.getItem('stockflow_session')
    if (!saved) return null
    const session = JSON.parse(saved) as AuthSession
    if (!session.accessToken || !session.refreshToken || !session.expiresIn) {
      localStorage.removeItem('stockflow_session')
      return null
    }
    return session
  } catch {
    localStorage.removeItem('stockflow_session')
    return null
  }
}
function saveSession(session: AuthSession) {
  localStorage.setItem('stockflow_session', JSON.stringify(session))
}
function errorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data

    if (typeof data === 'string' && data.trim()) return data
    if (data && typeof data === 'object') {
      const body = data as Record<string, unknown>
      for (const key of ['message', 'detail', 'error', 'title']) {
        if (typeof body[key] === 'string' && body[key]) {
          return body[key] as string
        }
      }
    }

    if (error.response?.status === 403) {
      return 'Access denied. Your account does not have permission for this action.'
    }
    if (error.response?.status === 401) {
      return 'Your session is invalid or expired. Please log in again.'
    }
    if (error.response?.status === 500) {
      return 'Server error. Check the backend terminal for the exact cause.'
    }
    if (!error.response) {
      return 'Cannot reach the backend. Check that the backend is running.'
    }
  }

  return error instanceof Error ? error.message : fallback
}

function downloadCsv(filename: string, rows: (string | number | null | undefined)[][]) {
  const csv = rows
    .map(row => row.map(value =>
      '"' + String(value ?? '').replace(/"/g, '""') + '"'
    ).join(','))
    .join('\r\n')

  const blob = new Blob(['\uFEFF', csv], {
    type: 'text/csv;charset=utf-8;',
  })

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function exportProducts(products: Product[], inventory: InventoryRecord[]) {
  const rows: (string | number | null)[][] = [
    ['SKU', 'Product', 'Category', 'Unit Price', 'Warehouse', 'Available Stock', 'Reorder Level', 'Active'],
  ]

  products.forEach(product => {
    const records = inventory.filter(item => item.productId === product.id)

    if (records.length === 0) {
      rows.push([
        product.sku, product.name, product.categoryName,
        product.unitPrice, 'Not assigned', 0,
        product.reorderLevel, product.active ? 'Yes' : 'No',
      ])
    } else {
      records.forEach(item => {
        rows.push([
          product.sku, product.name, product.categoryName,
          product.unitPrice, item.warehouseName, item.quantity,
          product.reorderLevel, product.active ? 'Yes' : 'No',
        ])
      })
    }
  })

  downloadCsv('stockflow-product-inventory.csv', rows)
}

function exportWarehouses(
  warehouses: WarehouseRecord[],
  inventory: InventoryRecord[],
  products: Product[],
) {
  const rows: (string | number | null)[][] = [
    ['Warehouse', 'Warehouse Code', 'Address', 'Product', 'SKU', 'Quantity', 'Last Updated'],
  ]

  warehouses.forEach(warehouse => {
    const records = inventory.filter(item => item.warehouseId === warehouse.id)

    if (records.length === 0) {
      rows.push([
        warehouse.name, warehouse.code, warehouse.address,
        'No inventory', '', 0, '',
      ])
    } else {
      records.forEach(item => {
        const product = products.find(p => p.id === item.productId)

        rows.push([
          warehouse.name, warehouse.code, warehouse.address,
          item.productName, product?.sku ?? '',
          item.quantity, item.updatedAt,
        ])
      })
    }
  })

  downloadCsv('stockflow-warehouse-stock.csv', rows)
}

function exportOrders(orders: OrderRecord[]) {
  const rows: (string | number | null)[][] = [
    ['Order Number', 'Customer', 'Email', 'Warehouse', 'Products', 'Total Amount', 'Status', 'Created At'],
  ]

  orders.forEach(order => {
    rows.push([
      order.orderNumber,
      order.customerName,
      order.customerEmail,
      order.warehouseName,
      order.items.map(item => `${item.productName} x ${item.quantity}`).join('; '),
      order.totalAmount,
      order.status,
      order.createdAt,
    ])
  })

  downloadCsv('stockflow-customer-orders.csv', rows)
}
function App() {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<AuthSession | null>(loadSession)
  const [authMode, setAuthMode] = useState<AuthMode>('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [logoutLoading, setLogoutLoading] = useState(false)
  const [activePage, setActivePage] = useState<Page>('Overview')
  const [movementPage, setMovementPage] = useState(0)
  const [movementProductId, setMovementProductId] = useState('')
  const [movementWarehouseId, setMovementWarehouseId] = useState('')

  const [adjustProductId, setAdjustProductId] = useState('')
  const [adjustWarehouseId, setAdjustWarehouseId] = useState('')
  const [adjustDelta, setAdjustDelta] = useState('')
  const [adjustError, setAdjustError] = useState('')
  const [adjustSuccess, setAdjustSuccess] = useState('')

  const [transferProductId, setTransferProductId] = useState('')
  const [transferSourceId, setTransferSourceId] = useState('')
  const [transferTargetId, setTransferTargetId] = useState('')
  const [transferQuantity, setTransferQuantity] = useState('1')
  const [transferError, setTransferError] = useState('')
  const [transferSuccess, setTransferSuccess] = useState('')

  const [productFormOpen, setProductFormOpen] = useState(false)
  const [productSku, setProductSku] = useState('')
  const [productName, setProductName] = useState('')
  const [productDescription, setProductDescription] = useState('')
  const [productCategoryId, setProductCategoryId] = useState('')
  const [productUnitPrice, setProductUnitPrice] = useState('')
  const [productReorderLevel, setProductReorderLevel] = useState('0')
  const [productWarehouseId, setProductWarehouseId] = useState('')
  const [productInitialQuantity, setProductInitialQuantity] = useState('0')
  const [productError, setProductError] = useState('')
  const [productSuccess, setProductSuccess] = useState('')

  const [orderFormOpen, setOrderFormOpen] = useState(false)
  const [orderCustomerName, setOrderCustomerName] = useState('')
  const [orderCustomerEmail, setOrderCustomerEmail] = useState('')
  const [orderWarehouseId, setOrderWarehouseId] = useState('')
  const [orderProductId, setOrderProductId] = useState('')
  const [orderQuantity, setOrderQuantity] = useState('1')
  const [orderNotes, setOrderNotes] = useState('')
  const [orderError, setOrderError] = useState('')
  const [orderSuccess, setOrderSuccess] = useState('')
  const [orderStatusError, setOrderStatusError] = useState('')

  useEffect(() => {
    if (session) {
      API.defaults.headers.common.Authorization = `${session.tokenType} ${session.accessToken}`
    } else {
      delete API.defaults.headers.common.Authorization
    }
  }, [session])

  useEffect(() => {
    if (!session) return
    const refreshDelay = Math.max(1000, session.expiresIn * 1000 - 30000)
    const timer = window.setTimeout(async () => {
      try {
        const response = await API.post<AuthResponse>('/api/v1/auth/refresh', {
          refreshToken: session.refreshToken,
        })
        saveSession(response.data)
        setSession(response.data)
      } catch {
        localStorage.removeItem('stockflow_session')
        setSession(null)
        setAuthError('Your session expired. Please log in again.')
      }
    }, refreshDelay)
    return () => window.clearTimeout(timer)
  }, [session])

  const statusQuery = useQuery({
    queryKey: ['system-status'],
    queryFn: async ({ signal }) => {
      const [statusResponse, healthResponse] = await Promise.all([
        API.get<SystemStatus>('/api/v1/status', { timeout: 5000, signal }),
        API.get<{ status: string }>('/actuator/health', { timeout: 5000, signal }),
      ])
      return { status: statusResponse.data, health: healthResponse.data.status }
    },
    enabled: Boolean(session),
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: 30000,
  })

  const productQuery = useQuery({
    queryKey: ['products'],
    queryFn: async () => (await API.get<Product[]>('/api/v1/products')).data,
    enabled: Boolean(session) && ['Overview', 'Products', 'Inventory', 'Orders', 'Analytics', 'Audit History'].includes(activePage),
    retry: false,
  })
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await API.get<Category[]>('/api/v1/categories')).data,
    enabled: Boolean(session) && activePage === 'Products',
    retry: false,
  })
  const inventoryQuery = useQuery({
    queryKey: ['inventory'],
    queryFn: async () => (await API.get<InventoryRecord[]>('/api/v1/inventory')).data,
    enabled: Boolean(session) && ['Overview', 'Products', 'Inventory', 'Analytics'].includes(activePage),
    retry: false,
  })
  const warehouseQuery = useQuery({
    queryKey: ['warehouses'],
    queryFn: async () => (await API.get<WarehouseRecord[]>('/api/v1/warehouses')).data,
    enabled: Boolean(session) && ['Overview', 'Products', 'Inventory', 'Warehouses', 'Orders', 'Analytics', 'Audit History'].includes(activePage),
    retry: false,
  })
  const ordersQuery = useQuery({
    queryKey: ['orders'],
    queryFn: async () => (await API.get<OrderRecord[]>('/api/v1/orders')).data,
    enabled: Boolean(session) && ['Overview', 'Orders', 'Analytics'].includes(activePage),
    retry: false,
  })
  const movementQuery = useQuery({
    queryKey: ['inventory-movements', movementPage, movementProductId, movementWarehouseId],
    queryFn: async () => (await API.get<InventoryMovementPage>('/api/v1/inventory/movements', {
      params: {
        page: movementPage,
        size: 20,
        ...(movementProductId ? { productId: movementProductId } : {}),
        ...(movementWarehouseId ? { warehouseId: movementWarehouseId } : {}),
      },
    })).data,
    enabled: Boolean(session) && activePage === 'Audit History',
    retry: false,
  })
  const createCategoryMutation = useMutation({
    mutationFn: async (payload: { name: string; description: string }) =>
      (await API.post<Category>('/api/v1/categories', payload)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['categories'] })
      window.alert('Category created successfully.')
    },
    onError: (error: unknown) => window.alert(errorMessage(error, 'Unable to create category.')),
  })

  const createWarehouseMutation = useMutation({
    mutationFn: async (payload: { name: string; code: string; address: string }) =>
      (await API.post<WarehouseRecord>('/api/v1/warehouses', payload)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['warehouses'] })
      window.alert('Warehouse created successfully.')
    },
    onError: (error: unknown) => window.alert(errorMessage(error, 'Unable to create warehouse.')),
  })

  const createProductMutation = useMutation({
    mutationFn: async (product: {
      sku: string; name: string; description: string | null
      categoryId: string | null; unitPrice: number; reorderLevel: number; warehouseId: string; initialQuantity: number
    }) => (await API.post<Product>('/api/v1/products/with-inventory', product)).data,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['products'] }),
        queryClient.invalidateQueries({ queryKey: ['inventory'] }),
      ])
      setProductFormOpen(false)
      setProductSku('')
      setProductName('')
      setProductDescription('')
      setProductCategoryId('')
      setProductUnitPrice('')
      setProductReorderLevel('0')
      setProductWarehouseId('')
      setProductInitialQuantity('0')
      setProductError('')
      setProductSuccess('Product and opening stock added successfully!')
    },
    onError: (error: unknown) => setProductError(errorMessage(error, 'Unable to add product. Please check the details.')),
  })

  const createOrderMutation = useMutation({
    mutationFn: async (payload: {
      customerName: string
      customerEmail: string | null
      warehouseId: string
      notes: string | null
      items: { productId: string; quantity: number }[]
    }) => (await API.post<OrderRecord>('/api/v1/orders', payload)).data,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
        queryClient.invalidateQueries({ queryKey: ['inventory'] }),
      ])
      setOrderFormOpen(false)
      setOrderCustomerName('')
      setOrderCustomerEmail('')
      setOrderWarehouseId('')
      setOrderProductId('')
      setOrderQuantity('1')
      setOrderNotes('')
      setOrderError('')
      setOrderSuccess('Order created successfully. Inventory stock has been updated.')
    },
    onError: (error: unknown) => setOrderError(errorMessage(error, 'Unable to create order. Check available stock and try again.')),
  })

  const updateOrderStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      (await API.patch<OrderRecord>(`/api/v1/orders/${id}/status`, { status })).data,
    onSuccess: async (updatedOrder) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
        queryClient.invalidateQueries({ queryKey: ['inventory'] }),
      ])
      setOrderStatusError('')
      setOrderSuccess(`Order ${updatedOrder.orderNumber} updated to ${updatedOrder.status}.`)
    },
    onError: (error: unknown) => {
      setOrderStatusError(errorMessage(error, 'Unable to update order status.'))
    },
  })

  const adjustInventoryMutation = useMutation({
    mutationFn: async (payload: { productId: string; warehouseId: string; delta: number }) =>
      (await API.post('/api/v1/inventory/adjustments', payload)).data,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['inventory'] }),
        queryClient.invalidateQueries({ queryKey: ['inventory-movements'] }),
      ])
      setAdjustDelta('')
      setAdjustError('')
      setAdjustSuccess('Stock adjustment completed successfully.')
    },
    onError: (error: unknown) =>
      setAdjustError(errorMessage(error, 'Unable to adjust stock.')),
  })

  const transferInventoryMutation = useMutation({
    mutationFn: async (payload: {
      productId: string
      sourceWarehouseId: string
      targetWarehouseId: string
      quantity: number
    }) => (await API.post('/api/v1/inventory/transfers', payload)).data,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['inventory'] }),
        queryClient.invalidateQueries({ queryKey: ['inventory-movements'] }),
      ])
      setTransferQuantity('1')
      setTransferError('')
      setTransferSuccess('Warehouse stock transfer completed successfully.')
    },
    onError: (error: unknown) =>
      setTransferError(errorMessage(error, 'Unable to transfer stock.')),
  })
  const status = statusQuery.isError ? null : statusQuery.data?.status ?? null
  const health = statusQuery.isError ? 'UNAVAILABLE' : statusQuery.data?.health ?? 'UNKNOWN'
  const loading = statusQuery.isFetching

  async function handleAuthentication(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthError('')
    setAuthLoading(true)
    try {
      const endpoint = authMode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register'
      const payload = authMode === 'login' ? { email, password } : { fullName, email, password }
      const response = await API.post<AuthResponse>(endpoint, payload)
      saveSession(response.data)
      setSession(response.data)
      setPassword('')
      setAuthError('')
    } catch (error) {
      setAuthError(errorMessage(error, 'Authentication failed. Check your details and try again.'))
    } finally {
      setAuthLoading(false)
    }
  }

  async function handleLogout() {
    if (!session) return
    setLogoutLoading(true)
    try {
      await API.post('/api/v1/auth/logout', { refreshToken: session.refreshToken })
    } catch {
      // Clear the local session even if the server is unavailable.
    } finally {
      localStorage.removeItem('stockflow_session')
      setSession(null)
      setAuthError('')
      setPassword('')
      setActivePage('Overview')
      setLogoutLoading(false)
    }
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white">
              <Boxes size={34} />
            </div>
            <h1 className="text-3xl font-bold text-slate-900">StockFlow</h1>
            <p className="mt-2 text-sm text-slate-500">Intelligent Inventory Management</p>
          </div>
          <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
            <button type="button" onClick={() => { setAuthMode('login'); setAuthError('') }}
              className={`rounded-md py-2 text-sm font-semibold ${authMode === 'login' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}>
              Login
            </button>
            <button type="button" onClick={() => { setAuthMode('register'); setAuthError('') }}
              className={`rounded-md py-2 text-sm font-semibold ${authMode === 'register' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}>
              Register
            </button>
          </div>
          <h2 className="mb-2 text-2xl font-bold text-slate-900">
            {authMode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="mb-6 text-sm text-slate-500">
            {authMode === 'login' ? 'Sign in to access your StockFlow workspace.' : 'Register to get started with StockFlow.'}
          </p>
          {authError && <div role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{authError}</div>}
          <form onSubmit={handleAuthentication} className="space-y-5">
            {authMode === 'register' && <div>
              <label htmlFor="fullName" className="mb-2 block text-sm font-medium text-slate-700">Full name</label>
              <div className="relative"><User size={18} className="absolute left-3 top-3.5 text-slate-400" />
                <input id="fullName" type="text" required maxLength={150} value={fullName}
                  onChange={e => setFullName(e.target.value)} placeholder="Enter your full name"
                  className="w-full rounded-lg border border-slate-300 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
              </div>
            </div>}
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-700">Email address</label>
              <div className="relative"><Mail size={18} className="absolute left-3 top-3.5 text-slate-400" />
                <input id="email" type="email" required maxLength={255} value={email}
                  onChange={e => setEmail(e.target.value)} placeholder="Enter your email"
                  className="w-full rounded-lg border border-slate-300 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-700">Password</label>
              <div className="relative"><LockKeyhole size={18} className="absolute left-3 top-3.5 text-slate-400" />
                <input id="password" type="password" required minLength={authMode === 'register' ? 8 : 1}
                  maxLength={72} value={password} onChange={e => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-300 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
              </div>
              {authMode === 'register' && <p className="mt-2 text-xs text-slate-400">Password must contain at least 8 characters.</p>}
            </div>
            <button type="submit" disabled={authLoading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
              {authLoading ? <><RefreshCw size={18} className="animate-spin" />Please wait...</> : <><LogIn size={18} />{authMode === 'login' ? 'Sign In' : 'Create Account'}</>}
            </button>
          </form>
          <p className="mt-8 text-center text-xs text-slate-400">StockFlow</p>
        </div>
      </div>
    )
  }

  const pageTitle = activePage === 'Overview' ? 'Inventory Overview' : activePage
  const pageDescription = activePage === 'Overview'
    ? 'Intelligent inventory and order management.'
    : activePage === 'Products'
      ? 'View and manage products stored in your StockFlow database.'
      : activePage === 'Inventory'
        ? 'View stock quantities across your warehouses.'
        : activePage === 'Warehouses'
          ? 'View your registered warehouses.'
          : activePage === 'Analytics' ? 'Explore business performance and inventory insights.' : 'Manage your StockFlow workspace.'

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col bg-slate-950 p-5 text-white md:flex">
        <div className="mb-12 flex items-center gap-3">
          <div className="rounded-xl bg-blue-600 p-3"><Boxes size={26} /></div>
          <div><h1 className="text-xl font-bold">StockFlow</h1><p className="text-xs text-slate-400">Inventory Intelligence</p></div>
        </div>
        <p className="mb-4 text-xs font-semibold tracking-widest text-slate-500">WORKSPACE</p>
        <nav className="space-y-2">
          {navigation.map(item => {
            const Icon = item.icon
            const enabled = true
            return <button key={item.name} type="button" disabled={!enabled}
              onClick={() => { if (enabled) setActivePage(item.name as Page) }}
              className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm transition ${
                activePage === item.name ? 'bg-blue-600 text-white' : enabled ? 'text-slate-400 hover:bg-slate-800 hover:text-white' : 'cursor-not-allowed text-slate-600'
              }`}>
              <Icon size={19} />{item.name}{!enabled && <span className="ml-auto text-xs">Soon</span>}
            </button>
          })}
        </nav>
        <div className="mt-auto border-t border-slate-800 pt-5">
          <p className="text-sm font-medium">StockFlow v1.0.0</p><p className="mt-1 text-xs text-slate-500">Development Environment</p>
        </div>
      </aside>

      <main className="p-6 md:ml-64 md:p-10">
        <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-2 text-sm font-medium text-blue-600">STOCKFLOW / {activePage.toUpperCase()}</p>
            <h2 className="text-3xl font-bold">{pageTitle}</h2>
            <p className="mt-2 text-slate-500">{pageDescription}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {activePage === 'Products' && <button type="button" onClick={() => { setProductFormOpen(!productFormOpen); setProductError(''); setProductSuccess('') }}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium text-white hover:bg-blue-700"><Plus size={17} />Add Product</button>}
            {activePage === 'Orders' && <button type="button" onClick={() => { setOrderFormOpen(!orderFormOpen); setOrderError(''); setOrderSuccess('') }}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium text-white hover:bg-blue-700"><Plus size={17} />Create Order</button>}
            {activePage !== 'Overview' && activePage !== 'Analytics' && <button type="button" onClick={() => {
              if (activePage === 'Products') void productQuery.refetch()
              if (activePage === 'Inventory') void inventoryQuery.refetch()
              if (activePage === 'Warehouses') void warehouseQuery.refetch()
              if (activePage === 'Orders') void ordersQuery.refetch()
            }} disabled={productQuery.isFetching || inventoryQuery.isFetching || warehouseQuery.isFetching || ordersQuery.isFetching}
              className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
              <RefreshCw size={17} />Refresh {activePage}
            </button>}
            {activePage === 'Overview' && <button type="button" onClick={() => void statusQuery.refetch()} disabled={loading}
              className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
              <RefreshCw size={17} className={loading ? 'animate-spin' : ''} />Refresh Status
            </button>}
            <button type="button" onClick={() => void handleLogout()} disabled={logoutLoading}
              className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50">
              <LogOut size={17} />{logoutLoading ? 'Signing out...' : 'Logout'}
            </button>
          </div>
        </header>
        <nav className="mb-6 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-white p-2 md:hidden">
          {navigation.map(item => {
            const Icon = item.icon
            return (
              <button key={item.name} type="button"
                onClick={() => setActivePage(item.name)}
                className={`flex flex-col items-center gap-1 rounded-lg px-2 py-3 text-xs font-semibold ${
                  activePage === item.name
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}>
                <Icon size={19} />
                {item.name}
              </button>
            )
          })}
        </nav>

        {activePage === 'Products' && <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between"><div><h3 className="text-lg font-bold">Product Catalogue</h3><p className="mt-1 text-sm text-slate-500">Products retrieved from the backend API.</p></div><button type="button" onClick={() => { const name = window.prompt("Category name:")?.trim(); if (name) createCategoryMutation.mutate({ name, description: window.prompt("Description (optional):")?.trim() ?? "" }) }} disabled={createCategoryMutation.isPending} className="rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-blue-700">Add Category</button><Package className="text-blue-600" size={26} /></div>
          {productSuccess && <div className="mb-5 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{productSuccess}</div>}
          {productFormOpen && <form onSubmit={e => { e.preventDefault(); setProductError(''); createProductMutation.mutate({
            sku: productSku.trim(), name: productName.trim(), description: productDescription.trim() || null,
            categoryId: productCategoryId || null, unitPrice: Number(productUnitPrice),
            reorderLevel: Number(productReorderLevel),
            warehouseId: productWarehouseId, initialQuantity: Number(productInitialQuantity),
          }) }} className="mb-6 rounded-xl border border-blue-200 bg-blue-50/40 p-5">
            <h4 className="mb-5 text-lg font-bold">Add New Product</h4>
            {productError && <div role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{productError}</div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">SKU *<input required maxLength={100} value={productSku} onChange={e => setProductSku(e.target.value)} placeholder="e.g. ELEC-002" className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3" /></label>
              <label className="text-sm font-medium text-slate-700">Product Name *<input required maxLength={200} value={productName} onChange={e => setProductName(e.target.value)} placeholder="Enter product name" className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3" /></label>
              <label className="text-sm font-medium text-slate-700">Category<select value={productCategoryId} onChange={e => setProductCategoryId(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3"><option value="">No category</option>{categoriesQuery.data?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <label className="text-sm font-medium text-slate-700">Unit Price (₹) *<input required type="number" min="0" step="0.01" value={productUnitPrice} onChange={e => setProductUnitPrice(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3" /></label>
              <label className="text-sm font-medium text-slate-700">Reorder Level *<input required type="number" min="0" step="1" value={productReorderLevel} onChange={e => setProductReorderLevel(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3" /></label>
                            <label className="text-sm font-medium text-slate-700">Warehouse *
                <select required value={productWarehouseId} onChange={e => setProductWarehouseId(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3">
                  <option value="">Select warehouse</option>
                  {warehouseQuery.data?.filter(w => w.active).map(w => (
                    <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">Opening Stock Quantity *
                <input required type="number" min="0" step="1" value={productInitialQuantity} onChange={e => setProductInitialQuantity(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3" />
              </label><label className="text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea rows={3} value={productDescription} onChange={e => setProductDescription(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3" /></label>
            </div>
            <div className="mt-5 flex gap-3"><button type="submit" disabled={createProductMutation.isPending} className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{createProductMutation.isPending ? 'Saving...' : 'Save Product'}</button><button type="button" onClick={() => setProductFormOpen(false)} className="rounded-lg border px-5 py-3 text-sm">Cancel</button></div>
          </form>}
          {productQuery.isLoading && <p className="py-10 text-center text-slate-500">Loading products...</p>}
          {productQuery.isError && <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">Unable to load products. Check the backend and try refreshing.</div>}
          {productQuery.isSuccess && productQuery.data.length === 0 && <p className="py-10 text-center text-slate-500">No products found.</p>}
          {productQuery.data && productQuery.data.length > 0 && <div className="overflow-x-auto"><table className="w-full min-w-[750px] text-left text-sm">
            <thead><tr className="border-b text-xs uppercase text-slate-500"><th className="px-4 py-3">Product</th><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Unit Price</th><th className="px-4 py-3">Reorder Level</th><th className="px-4 py-3">Status</th></tr></thead>
            <tbody>{productQuery.data.map(p => <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
              <td className="px-4 py-4"><p className="font-semibold">{p.name}</p><p className="mt-1 max-w-xs truncate text-xs text-slate-500">{p.description || 'No description'}</p></td>
              <td className="px-4 py-4 font-mono">{p.sku}</td><td className="px-4 py-4">{p.categoryName || 'Uncategorised'}</td>
              <td className="px-4 py-4 font-medium">₹{Number(p.unitPrice).toFixed(2)}</td><td className="px-4 py-4">{p.reorderLevel}</td>
              <td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${p.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{p.active ? 'Active' : 'Inactive'}</span></td>
            </tr>)}</tbody></table></div>}
        </section>}

        {activePage === 'Inventory' && <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-bold">Inventory Stock</h3><p className="mt-1 mb-6 text-sm text-slate-500">Current product quantities in each warehouse.</p>
          <div className="mb-8 grid gap-6 xl:grid-cols-2">
            <form onSubmit={e => {
              e.preventDefault()
              setAdjustError('')
              setAdjustSuccess('')
              const delta = Number(adjustDelta)
              if (!Number.isInteger(delta) || delta === 0) {
                setAdjustError('Enter a non-zero whole-number adjustment.')
                return
              }
              adjustInventoryMutation.mutate({
                productId: adjustProductId,
                warehouseId: adjustWarehouseId,
                delta,
              })
            }} className="rounded-xl border border-blue-200 bg-blue-50/40 p-5">
              <h4 className="text-base font-bold">Adjust Stock</h4>
              <p className="mb-4 mt-1 text-sm text-slate-500">Increase or decrease a product's stock in a warehouse.</p>
              {adjustError && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{adjustError}</p>}
              {adjustSuccess && <p className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{adjustSuccess}</p>}
              <div className="space-y-3">
                <label className="block text-sm font-medium">Product
                  <select required value={adjustProductId} onChange={e => setAdjustProductId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-3">
                    <option value="">Select product</option>
                    {productQuery.data?.filter(p => p.active).map(p => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium">Warehouse
                  <select required value={adjustWarehouseId} onChange={e => setAdjustWarehouseId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-3">
                    <option value="">Select warehouse</option>
                    {warehouseQuery.data?.filter(w => w.active).map(w => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium">Quantity Change
                  <input required type="number" step="1" value={adjustDelta} onChange={e => setAdjustDelta(e.target.value)} placeholder="Positive to add, negative to remove" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-3" />
                </label>
                <button type="submit" disabled={adjustInventoryMutation.isPending || !productQuery.data?.length || !warehouseQuery.data?.length} className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
                  {adjustInventoryMutation.isPending ? 'Adjusting...' : 'Apply Adjustment'}
                </button>
              </div>
            </form>

            <form onSubmit={e => {
              e.preventDefault()
              setTransferError('')
              setTransferSuccess('')
              if (transferSourceId === transferTargetId) {
                setTransferError('Source and destination warehouses must be different.')
                return
              }
              const quantity = Number(transferQuantity)
              if (!Number.isInteger(quantity) || quantity < 1) {
                setTransferError('Transfer quantity must be a positive whole number.')
                return
              }
              transferInventoryMutation.mutate({
                productId: transferProductId,
                sourceWarehouseId: transferSourceId,
                targetWarehouseId: transferTargetId,
                quantity,
              })
            }} className="rounded-xl border border-violet-200 bg-violet-50/40 p-5">
              <h4 className="text-base font-bold">Transfer Stock</h4>
              <p className="mb-4 mt-1 text-sm text-slate-500">Move stock between two warehouses.</p>
              {transferError && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{transferError}</p>}
              {transferSuccess && <p className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{transferSuccess}</p>}
              <div className="space-y-3">
                <label className="block text-sm font-medium">Product
                  <select required value={transferProductId} onChange={e => setTransferProductId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-3">
                    <option value="">Select product</option>
                    {productQuery.data?.filter(p => p.active).map(p => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium">Source Warehouse
                  <select required value={transferSourceId} onChange={e => setTransferSourceId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-3">
                    <option value="">Select source</option>
                    {warehouseQuery.data?.filter(w => w.active).map(w => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium">Destination Warehouse
                  <select required value={transferTargetId} onChange={e => setTransferTargetId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-3">
                    <option value="">Select destination</option>
                    {warehouseQuery.data?.filter(w => w.active).map(w => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium">Quantity to Transfer
                  <input required type="number" min="1" step="1" value={transferQuantity} onChange={e => setTransferQuantity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-3" />
                </label>
                <button type="submit" disabled={transferInventoryMutation.isPending || !productQuery.data?.length || !warehouseQuery.data?.length} className="rounded-lg bg-violet-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
                  {transferInventoryMutation.isPending ? 'Transferring...' : 'Transfer Stock'}
                </button>
              </div>
            </form>
          </div>

          {inventoryQuery.isLoading && <p className="py-10 text-center text-slate-500">Loading inventory...</p>}
          {inventoryQuery.isError && <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">Unable to load inventory. Check the backend and try refreshing.</div>}
          {inventoryQuery.isSuccess && inventoryQuery.data.length === 0 && <p className="py-10 text-center text-slate-500">No inventory records found.</p>}
          {inventoryQuery.data && inventoryQuery.data.length > 0 && <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm">
            <thead><tr className="border-b text-xs uppercase text-slate-500"><th className="px-4 py-3">Product</th><th className="px-4 py-3">Warehouse</th><th className="px-4 py-3">Quantity</th><th className="px-4 py-3">Last Updated</th></tr></thead>
            <tbody>{inventoryQuery.data.map(i => <tr key={i.id} className="border-b border-slate-100"><td className="px-4 py-4 font-medium">{i.productName}</td><td className="px-4 py-4">{i.warehouseName}</td><td className="px-4 py-4 font-semibold">{i.quantity}</td><td className="px-4 py-4 text-slate-500">{new Date(i.updatedAt).toLocaleString()}</td></tr>)}</tbody>
          </table></div>}
        </section>}

        {activePage === 'Warehouses' && <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between"><h3 className="text-lg font-bold">Warehouse Directory</h3><button type="button" onClick={() => { const name = window.prompt("Warehouse name:")?.trim(); if (!name) return; const code = window.prompt("Unique warehouse code:")?.trim(); if (!code) return; const address = window.prompt("Warehouse address:")?.trim() ?? ""; createWarehouseMutation.mutate({ name, code: code.toUpperCase(), address }) }} disabled={createWarehouseMutation.isPending} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Add Warehouse</button></div><p className="mt-1 mb-6 text-sm text-slate-500">Warehouses registered in your StockFlow database.</p>
          {warehouseQuery.isLoading && <p className="py-10 text-center text-slate-500">Loading warehouses...</p>}
          {warehouseQuery.isError && <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">Unable to load warehouses. Check the backend and try refreshing.</div>}
          {warehouseQuery.isSuccess && warehouseQuery.data.length === 0 && <p className="py-10 text-center text-slate-500">No warehouses found.</p>}
          {warehouseQuery.data && warehouseQuery.data.length > 0 && <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm">
            <thead><tr className="border-b text-xs uppercase text-slate-500"><th className="px-4 py-3">Warehouse Name</th><th className="px-4 py-3">Code</th><th className="px-4 py-3">Address</th><th className="px-4 py-3">Status</th></tr></thead>
            <tbody>{warehouseQuery.data.map(w => <tr key={w.id} className="border-b border-slate-100"><td className="px-4 py-4 font-medium">{w.name}</td><td className="px-4 py-4">{w.code}</td><td className="px-4 py-4">{w.address || 'Ã¢â‚¬â€'}</td><td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${w.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{w.active ? 'Active' : 'Inactive'}</span></td></tr>)}</tbody>
          </table></div>}
        </section>}

        {activePage === 'Orders' && <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6"><h3 className="text-lg font-bold">Order Management</h3><p className="mt-1 text-sm text-slate-500">Create customer orders and review previous orders.</p></div>
          {orderSuccess && <div className="mb-5 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{orderSuccess}</div>}
          {orderStatusError && <div role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{orderStatusError}</div>}
          {orderFormOpen && <form onSubmit={e => {
            e.preventDefault()
            setOrderError('')
            createOrderMutation.mutate({
              customerName: orderCustomerName.trim(),
              customerEmail: orderCustomerEmail.trim() || null,
              warehouseId: orderWarehouseId,
              notes: orderNotes.trim() || null,
              items: [{ productId: orderProductId, quantity: Number(orderQuantity) }],
            })
          }} className="mb-7 rounded-xl border border-blue-200 bg-blue-50/40 p-5">
            <h4 className="mb-5 text-lg font-bold">Create New Order</h4>
            {orderError && <div role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{orderError}</div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">Customer Name *<input required maxLength={150} value={orderCustomerName} onChange={e => setOrderCustomerName(e.target.value)} placeholder="Customer name" className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3" /></label>
              <label className="text-sm font-medium text-slate-700">Customer Email<input type="email" maxLength={255} value={orderCustomerEmail} onChange={e => setOrderCustomerEmail(e.target.value)} placeholder="customer@example.com" className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3" /></label>
              <label className="text-sm font-medium text-slate-700">Warehouse *<select required value={orderWarehouseId} onChange={e => setOrderWarehouseId(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3"><option value="">Select warehouse</option>{warehouseQuery.data?.filter(w => w.active).map(w => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}</select></label>
              <label className="text-sm font-medium text-slate-700">Product *<select required value={orderProductId} onChange={e => setOrderProductId(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3"><option value="">Select product</option>{productQuery.data?.filter(p => p.active).map(p => <option key={p.id} value={p.id}>{p.name} - {p.sku}</option>)}</select></label>
              <label className="text-sm font-medium text-slate-700">Quantity *<input required type="number" min="1" step="1" value={orderQuantity} onChange={e => setOrderQuantity(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3" /></label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">Notes<textarea rows={2} value={orderNotes} onChange={e => setOrderNotes(e.target.value)} placeholder="Optional order notes" className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3" /></label>
            </div>
            {warehouseQuery.isError && <p className="mt-3 text-sm text-red-600">Unable to load warehouses for the order form.</p>}
            {productQuery.isError && <p className="mt-3 text-sm text-red-600">Unable to load products for the order form.</p>}
            <div className="mt-5 flex flex-wrap gap-3"><button type="submit" disabled={createOrderMutation.isPending || !warehouseQuery.data?.length || !productQuery.data?.length} className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{createOrderMutation.isPending ? 'Creating order...' : 'Create Order'}</button><button type="button" onClick={() => { setOrderFormOpen(false); setOrderError('') }} className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold">Cancel</button></div>
            <p className="mt-3 text-xs text-slate-500">Stock is checked and deducted by the backend when the order is successfully created.</p>
          </form>}
          {ordersQuery.isLoading && <p className="py-10 text-center text-slate-500">Loading orders...</p>}
          {ordersQuery.isError && <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">Unable to load orders. Check your access permissions and backend connection.</div>}
          {ordersQuery.isSuccess && ordersQuery.data.length === 0 && <div className="py-10 text-center"><ShoppingCart className="mx-auto mb-3 text-slate-300" size={40} /><p className="font-semibold">No orders found</p><p className="mt-1 text-sm text-slate-500">Create your first order using the button above.</p></div>}
          {ordersQuery.data && ordersQuery.data.length > 0 && <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm">
            <thead><tr className="border-b text-xs uppercase text-slate-500"><th className="px-4 py-3">Order</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Warehouse</th><th className="px-4 py-3">Items</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Created</th><th className="px-4 py-3">Actions</th></tr></thead>
            <tbody>{ordersQuery.data.map(o => <tr key={o.id} className="border-b border-slate-100 hover:bg-slate-50">
              <td className="px-4 py-4 font-mono font-semibold">{o.orderNumber}</td>
              <td className="px-4 py-4"><p className="font-medium">{o.customerName}</p><p className="text-xs text-slate-500">{o.customerEmail || 'No email'}</p></td>
              <td className="px-4 py-4">{o.warehouseName}</td>
              <td className="px-4 py-4">{o.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0}</td>
              <td className="px-4 py-4 font-semibold">₹{Number(o.totalAmount).toFixed(2)}</td>
              <td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${o.status === 'DELIVERED' ? 'bg-emerald-100 text-emerald-700' : o.status === 'CANCELLED' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>{o.status}</span></td>
              <td className="px-4 py-4 text-slate-500">{new Date(o.createdAt).toLocaleString()}</td>
              <td className="px-4 py-4"><div className="flex flex-wrap gap-2">
                {(orderStatusActions[o.status] ?? []).length === 0 ? <span className="text-xs text-slate-400">No actions</span> : (orderStatusActions[o.status] ?? []).map(action => <button key={action.status} type="button" disabled={updateOrderStatusMutation.isPending} onClick={() => {
                  if (action.status === 'CANCELLED' && !window.confirm(`Cancel order ${o.orderNumber}? The reserved stock will be restored.`)) return
                  setOrderStatusError('')
                  updateOrderStatusMutation.mutate({ id: o.id, status: action.status })
                }} className={`rounded-md px-3 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${action.status === 'CANCELLED' ? 'border border-red-200 text-red-700 hover:bg-red-50' : 'bg-blue-600 text-white hover:bg-blue-700'}`}>
                  {updateOrderStatusMutation.isPending && updateOrderStatusMutation.variables?.id === o.id && updateOrderStatusMutation.variables?.status === action.status ? 'Updating...' : action.label}
                </button>)}
              </div></td>
            </tr>)} </tbody>
          </table></div>}
        </section>}

        {activePage === 'Audit History' && <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <History className="text-blue-600" size={22} />
                <h3 className="text-lg font-bold">Inventory Movement Audit Trail</h3>
              </div>
              <p className="mt-1 text-sm text-slate-500">Immutable history of stock changes, order deductions, restorations and transfers.</p>
            </div>
            <button type="button" onClick={() => void movementQuery.refetch()} disabled={movementQuery.isFetching}
              className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50">
              <RefreshCw size={16} className={movementQuery.isFetching ? 'animate-spin' : ''} />
              {movementQuery.isFetching ? 'Refreshing...' : 'Refresh History'}
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Filter by product
              <select value={movementProductId} onChange={e => { setMovementProductId(e.target.value); setMovementPage(0) }}
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3">
                <option value="">All products</option>
                {productQuery.data?.map(product => <option key={product.id} value={product.id}>{product.name} ({product.sku})</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Filter by warehouse
              <select value={movementWarehouseId} onChange={e => { setMovementWarehouseId(e.target.value); setMovementPage(0) }}
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3">
                <option value="">All warehouses</option>
                {warehouseQuery.data?.map(warehouse => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
              </select>
            </label>
          </div>

          {movementQuery.isLoading && <p className="py-12 text-center text-slate-500">Loading inventory movement history...</p>}
          {movementQuery.isError && <div role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
            Unable to load audit history. Check your session, access permissions and backend connection.
          </div>}
          {movementQuery.isSuccess && movementQuery.data.content.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center">
            <History className="mx-auto mb-3 text-slate-300" size={38} />
            <p className="font-semibold">No inventory movements found</p>
            <p className="mt-1 text-sm text-slate-500">Stock changes will appear here when inventory operations or orders are recorded.</p>
          </div>}

          {movementQuery.isSuccess && movementQuery.data.content.length > 0 && <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
              <span>{movementQuery.data.totalElements} recorded movement{movementQuery.data.totalElements === 1 ? '' : 's'}</span>
              <span>Newest movements first</span>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date &amp; Time</th>
                    <th className="px-4 py-3">Product / Warehouse</th>
                    <th className="px-4 py-3">Movement</th>
                    <th className="px-4 py-3">Before</th>
                    <th className="px-4 py-3">Change</th>
                    <th className="px-4 py-3">After</th>
                    <th className="px-4 py-3">Performed By</th>
                    <th className="px-4 py-3">Reference / Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {movementQuery.data.content.map(movement => (
                    <tr key={movement.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-4 text-slate-500">{new Date(movement.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-4">
                        <p className="font-semibold">{movement.productName}</p>
                        <p className="mt-1 text-xs text-slate-500">{movement.warehouseName}</p>
                      </td>
                      <td className="px-4 py-4">
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">{movement.movementType.replaceAll('_', ' ')}</span>
                      </td>
                      <td className="px-4 py-4 tabular-nums">{movement.quantityBefore}</td>
                      <td className={`px-4 py-4 font-semibold tabular-nums ${movement.quantityDelta > 0 ? 'text-emerald-700' : movement.quantityDelta < 0 ? 'text-red-700' : 'text-slate-500'}`}>
                        {movement.quantityDelta > 0 ? '+' : ''}{movement.quantityDelta}
                      </td>
                      <td className="px-4 py-4 font-semibold tabular-nums">{movement.quantityAfter}</td>
                      <td className="px-4 py-4">{movement.performedBy}</td>
                      <td className="max-w-xs px-4 py-4">
                        <p>{movement.referenceType || '—'}</p>
                        <p className="mt-1 break-all text-xs text-slate-500">{movement.reason || movement.referenceId || '—'}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-500">Page {movementQuery.data.number + 1} of {Math.max(movementQuery.data.totalPages, 1)}</p>
              <div className="flex gap-2">
                <button type="button" disabled={movementPage === 0 || movementQuery.isFetching}
                  onClick={() => setMovementPage(page => Math.max(0, page - 1))}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
                <button type="button" disabled={movementPage + 1 >= movementQuery.data.totalPages || movementQuery.isFetching}
                  onClick={() => setMovementPage(page => page + 1)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40">Next</button>
              </div>
            </div>
          </>}
        </section>}
        {activePage === 'Analytics' && (() => {
          const products = productQuery.data ?? []
          const warehouses = warehouseQuery.data ?? []
          const inventory = inventoryQuery.data ?? []
          const orders = ordersQuery.data ?? []

          const stockByProduct = inventory.reduce((map, item) => {
            map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantity)
            return map
          }, new Map<string, number>())

          const lowStockProducts = products.filter(product =>
            product.active &&
            (stockByProduct.get(product.id) ?? 0) <= product.reorderLevel
          )

          const totalUnits = inventory.reduce((sum, item) => sum + item.quantity, 0)
          const activeOrders = orders.filter(order =>
            !['DELIVERED', 'CANCELLED'].includes(order.status)
          )
          const revenue = orders
            .filter(order => order.status !== 'CANCELLED')
            .reduce((sum, order) => sum + Number(order.totalAmount), 0)

          const statusCounts = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']
            .map(status => ({
              status,
              count: orders.filter(order => order.status === status).length
            }))

          // StockFlow Day 8 Advanced Analytics
          const productSales = new Map<string, { quantity: number; revenue: number }>()
          orders.filter(order => order.status !== 'CANCELLED').forEach(order => {
            order.items?.forEach(item => {
              const current = productSales.get(item.productId) ?? { quantity: 0, revenue: 0 }
              current.quantity += item.quantity
              current.revenue += Number(item.lineTotal)
              productSales.set(item.productId, current)
            })
          })

          const topSellingProducts = Array.from(productSales.entries())
            .map(([productId, sales]) => ({
              product: products.find(product => product.id === productId),
              ...sales,
            }))
            .filter(item => item.product)
            .sort((a, b) => b.quantity - a.quantity)
            .slice(0, 5)

          const warehouseRevenueMap = new Map(
            warehouses.map(warehouse => [warehouse.id, {
              name: warehouse.name,
              revenue: 0,
            }])
          )

          orders.filter(order => order.status !== 'CANCELLED').forEach(order => {
            const current = warehouseRevenueMap.get(order.warehouseId)
            if (current) current.revenue += Number(order.totalAmount)
          })

          const warehouseRevenue = Array.from(warehouseRevenueMap.values())
            .sort((a, b) => b.revenue - a.revenue)

          const monthlyRevenueMap = new Map<string, number>()
          orders.filter(order => order.status !== 'CANCELLED').forEach(order => {
            const month = order.createdAt.slice(0, 7)
            monthlyRevenueMap.set(
              month,
              (monthlyRevenueMap.get(month) ?? 0) + Number(order.totalAmount)
            )
          })

          const monthlyRevenue = Array.from(monthlyRevenueMap.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .slice(-6)
            .map(([month, amount]) => ({
              label: new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', {
                month: 'short',
                year: '2-digit',
              }),
              amount,
            }))

          const activeProducts = products.filter(product => product.active)
          const outOfStockCount = activeProducts.filter(product =>
            (stockByProduct.get(product.id) ?? 0) === 0
          ).length
          const lowStockCount = activeProducts.filter(product => {
            const quantity = stockByProduct.get(product.id) ?? 0
            return quantity > 0 && quantity <= product.reorderLevel
          }).length
          const healthyStockCount = activeProducts.filter(product =>
            (stockByProduct.get(product.id) ?? 0) > product.reorderLevel
          ).length

          const maxMonthlyRevenue = Math.max(
            ...monthlyRevenue.map(item => item.amount),
            1
          )
          const maxWarehouseRevenue = Math.max(
            ...warehouseRevenue.map(item => item.revenue),
            1
          )
          const totalActiveProducts = activeProducts.length || 1
          const loadingAnalytics = productQuery.isLoading ||
            warehouseQuery.isLoading ||
            inventoryQuery.isLoading ||
            ordersQuery.isLoading

          const analyticsError = productQuery.isError ||
            warehouseQuery.isError ||
            inventoryQuery.isError ||
            ordersQuery.isError

          return (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold">Business Analytics</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Live insights from your inventory and order records.
                  </p>
                </div>
                <button type="button"
                  onClick={() => {
                    void Promise.all([
                      productQuery.refetch(),
                      warehouseQuery.refetch(),
                      inventoryQuery.refetch(),
                      ordersQuery.refetch(),
                    ])
                  }}
                  disabled={productQuery.isFetching || warehouseQuery.isFetching || inventoryQuery.isFetching || ordersQuery.isFetching}
                  className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">
                  <RefreshCw size={16} className={loadingAnalytics ? 'animate-spin' : ''} />
                  {loadingAnalytics ? 'Refreshing...' : 'Refresh Analytics'}
                </button>
              </div>

              {loadingAnalytics && (
                <p className="rounded-lg border bg-white p-8 text-center text-slate-500">
                  Loading analytics...
                </p>
              )}

              {analyticsError && (
                <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">
                  Unable to load all analytics data. Check your backend connection and permissions, then refresh.
                </div>
              )}

              {!loadingAnalytics && !analyticsError && (
                <>
                  <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      { label: 'Total Products', value: products.length, icon: Package },
                      { label: 'Total Warehouses', value: warehouses.length, icon: Warehouse },
                      { label: 'Inventory Units', value: totalUnits.toLocaleString(), icon: Boxes },
                      { label: 'Active Orders', value: activeOrders.length, icon: ShoppingCart },
                    ].map(card => {
                      const Icon = card.icon
                      return (
                        <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                          <div className="mb-4 flex items-center justify-between">
                            <p className="text-sm text-slate-500">{card.label}</p>
                            <Icon className="text-blue-600" size={23} />
                          </div>
                          <p className="text-3xl font-bold">{card.value}</p>
                        </div>
                      )
                    })}
                  </section>

                  <section className="grid gap-5 lg:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h3 className="text-lg font-bold">Order Performance</h3>
                      <p className="mt-1 text-sm text-slate-500">Order value excluding cancelled orders.</p>
                      <p className="mt-5 text-3xl font-bold text-emerald-600">
                        ₹{revenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                      <p className="mt-2 text-sm text-slate-500">
                        {orders.length} total orders recorded
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h3 className="text-lg font-bold">Order Status Breakdown</h3>
                      <div className="mt-4 space-y-3">
                        {statusCounts.map(item => (
                          <div key={item.status} className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <span className="text-sm font-medium text-slate-600">{item.status}</span>
                            <span className="rounded-full bg-blue-50 px-3 py-1 text-sm font-bold text-blue-700">
                              {item.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>

                                    {/* StockFlow Day 8 Advanced Analytics */}
                  <div className="grid gap-5 xl:grid-cols-2">
                    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h3 className="text-lg font-bold">Top-Selling Products</h3>
                      <p className="mt-1 text-sm text-slate-500">Products ranked by quantity ordered, excluding cancelled orders.</p>
                      {topSellingProducts.length === 0 ? (
                        <p className="py-8 text-center text-slate-500">No sales data available yet.</p>
                      ) : (
                        <div className="mt-5 space-y-4">
                          {topSellingProducts.map((item, index) => (
                            <div key={item.product!.id} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                              <div className="flex min-w-0 items-center gap-3">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-sm font-bold text-blue-700">
                                  {index + 1}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate font-semibold">{item.product!.name}</p>
                                  <p className="text-xs text-slate-500">{item.quantity} units ordered</p>
                                </div>
                              </div>
                              <p className="shrink-0 text-sm font-bold text-emerald-700">
                                ₹{item.revenue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h3 className="text-lg font-bold">Revenue by Warehouse</h3>
                      <p className="mt-1 text-sm text-slate-500">Order value grouped by warehouse, excluding cancelled orders.</p>
                      {warehouseRevenue.length === 0 ? (
                        <p className="py-8 text-center text-slate-500">No warehouse data available.</p>
                      ) : (
                        <div className="mt-6 space-y-5">
                          {warehouseRevenue.map(warehouse => (
                            <div key={warehouse.name}>
                              <div className="mb-2 flex items-center justify-between gap-3">
                                <span className="text-sm font-medium">{warehouse.name}</span>
                                <span className="text-sm font-bold">
                                  ₹{warehouse.revenue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                </span>
                              </div>
                              <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-blue-600"
                                  style={{ width: `${(warehouse.revenue / maxWarehouseRevenue) * 100}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h3 className="text-lg font-bold">Monthly Order Revenue</h3>
                      <p className="mt-1 text-sm text-slate-500">Revenue grouped by order creation month.</p>
                      {monthlyRevenue.length === 0 ? (
                        <p className="py-8 text-center text-slate-500">No monthly revenue data available yet.</p>
                      ) : (
                        <div className="mt-6 space-y-5">
                          {monthlyRevenue.map(item => (
                            <div key={item.label}>
                              <div className="mb-2 flex items-center justify-between gap-3">
                                <span className="text-sm font-medium">{item.label}</span>
                                <span className="text-sm font-bold">
                                  ₹{item.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                </span>
                              </div>
                              <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-indigo-600"
                                  style={{ width: `${(item.amount / maxMonthlyRevenue) * 100}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h3 className="text-lg font-bold">Inventory Health</h3>
                      <p className="mt-1 text-sm text-slate-500">Stock condition across active products.</p>
                      <div className="mt-6 space-y-5">
                        {[
                          { label: 'Healthy Stock', count: healthyStockCount, color: 'bg-emerald-500', text: 'text-emerald-700' },
                          { label: 'Low Stock', count: lowStockCount, color: 'bg-amber-500', text: 'text-amber-700' },
                          { label: 'Out of Stock', count: outOfStockCount, color: 'bg-red-500', text: 'text-red-700' },
                        ].map(item => (
                          <div key={item.label}>
                            <div className="mb-2 flex items-center justify-between">
                              <span className="text-sm font-medium">{item.label}</span>
                              <span className={`text-sm font-bold ${item.text}`}>{item.count}</span>
                            </div>
                            <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${item.color}`}
                                style={{ width: `${(item.count / totalActiveProducts) * 100}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                      <p className="mt-5 text-xs text-slate-400">
                        Based on each active product's total stock across all warehouses.
                      </p>
                    </section>
                  </div>
<section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="mb-5 flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold">Low Stock Alerts</h3>
                        <p className="mt-1 text-sm text-slate-500">
                          Active products at or below their reorder level.
                        </p>
                      </div>
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800">
                        {lowStockProducts.length} Alerts
                      </span>
                    </div>

                    {lowStockProducts.length === 0 ? (
                      <p className="py-8 text-center text-emerald-700">
                        All active products are above their reorder levels.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[500px] text-left text-sm">
                          <thead>
                            <tr className="border-b text-xs uppercase text-slate-500">
                              <th className="px-4 py-3">Product</th>
                              <th className="px-4 py-3">SKU</th>
                              <th className="px-4 py-3">Available Stock</th>
                              <th className="px-4 py-3">Reorder Level</th>
                            </tr>
                          </thead>
                          <tbody>
                            {lowStockProducts.map(product => (
                              <tr key={product.id} className="border-b border-slate-100">
                                <td className="px-4 py-4 font-semibold">{product.name}</td>
                                <td className="px-4 py-4 font-mono">{product.sku}</td>
                                <td className="px-4 py-4 font-bold text-amber-700">
                                  {stockByProduct.get(product.id) ?? 0}
                                </td>
                                <td className="px-4 py-4">{product.reorderLevel}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h3 className="text-lg font-bold">Reports & CSV Export</h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Download your StockFlow business records as Excel-compatible CSV files.
                    </p>

                    <div className="mt-5 grid gap-4 md:grid-cols-3">
                      <div className="rounded-lg border border-slate-200 p-4">
                        <h4 className="font-semibold">Product Inventory Report</h4>
                        <p className="mt-2 text-sm text-slate-500">
                          Products, prices, warehouse stock and reorder levels.
                        </p>
                        <button
                          type="button"
                          onClick={() => exportProducts(products, inventory)}
                          className="mt-4 w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                          Download CSV
                        </button>
                      </div>

                      <div className="rounded-lg border border-slate-200 p-4">
                        <h4 className="font-semibold">Warehouse Stock Report</h4>
                        <p className="mt-2 text-sm text-slate-500">
                          Warehouse details and product quantities.
                        </p>
                        <button
                          type="button"
                          onClick={() => exportWarehouses(warehouses, inventory, products)}
                          className="mt-4 w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                          Download CSV
                        </button>
                      </div>

                      <div className="rounded-lg border border-slate-200 p-4">
                        <h4 className="font-semibold">Customer Orders Report</h4>
                        <p className="mt-2 text-sm text-slate-500">
                          Customer details, order items, amounts and statuses.
                        </p>
                        <button
                          type="button"
                          onClick={() => exportOrders(orders)}
                          className="mt-4 w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                          Download CSV
                        </button>
                      </div>
                    </div>
                  </section>
                </>
              )}
            </div>
          )
        })()}
                {/* StockFlow Day 7 UI Upgrade */}
        {activePage === 'Overview' && (() => {
          const products = productQuery.data ?? []
          const warehouses = warehouseQuery.data ?? []
          const inventory = inventoryQuery.data ?? []
          const orders = ordersQuery.data ?? []

          const stockByProduct = inventory.reduce((map, item) => {
            map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantity)
            return map
          }, new Map<string, number>())

          const totalUnits = inventory.reduce((sum, item) => sum + item.quantity, 0)

          const activeOrders = orders.filter(order =>
            !['DELIVERED', 'CANCELLED'].includes(order.status)
          )

          const revenue = orders
            .filter(order => order.status !== 'CANCELLED')
            .reduce((sum, order) => sum + Number(order.totalAmount), 0)

          const lowStock = products.filter(product =>
            product.active &&
            (stockByProduct.get(product.id) ?? 0) <= product.reorderLevel
          )

          // StockFlow Day 9 Dashboard Enhancements
          const recentOrders = [...orders]
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .slice(0, 5)

          const dashboardLoading = productQuery.isLoading ||
            warehouseQuery.isLoading ||
            inventoryQuery.isLoading ||
            ordersQuery.isLoading

          const dashboardError = productQuery.isError ||
            warehouseQuery.isError ||
            inventoryQuery.isError ||
            ordersQuery.isError

          return (
            <div className="space-y-8">
              <section className="overflow-hidden rounded-2xl bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 p-7 text-white shadow-lg">
                <div className="flex flex-wrap items-center justify-between gap-5">
                  <div>
                    <p className="text-sm font-semibold text-blue-100">STOCKFLOW DASHBOARD</p>
                    <h3 className="mt-2 text-3xl font-bold">Welcome to StockFlow</h3>
                    <p className="mt-3 max-w-xl text-sm text-blue-100">
                      Monitor inventory, manage customer orders and track business performance from one workspace.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/15 p-5">
                    <Boxes size={42} />
                  </div>
                </div>
              </section>

              {dashboardLoading && (
                <div className="rounded-xl border bg-white p-8 text-center text-slate-500">
                  Loading dashboard metrics...
                </div>
              )}

              {dashboardError && (
                <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
                  Some dashboard data could not be loaded. Check your backend connection and refresh.
                </div>
              )}

              {!dashboardLoading && !dashboardError && (
                <>
                  <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      { name: 'Total Products', value: products.length, icon: Package, color: 'text-blue-600', bg: 'bg-blue-50' },
                      { name: 'Warehouses', value: warehouses.length, icon: Warehouse, color: 'text-violet-600', bg: 'bg-violet-50' },
                      { name: 'Inventory Units', value: totalUnits.toLocaleString(), icon: Boxes, color: 'text-emerald-600', bg: 'bg-emerald-50' },
                      { name: 'Active Orders', value: activeOrders.length, icon: ShoppingCart, color: 'text-amber-600', bg: 'bg-amber-50' },
                    ].map(card => {
                      const Icon = card.icon
                      return (
                        <div key={card.name} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-slate-500">{card.name}</p>
                            <div className={`rounded-xl p-3 ${card.bg}`}>
                              <Icon className={card.color} size={22} />
                            </div>
                          </div>
                          <p className="mt-5 text-3xl font-bold text-slate-900">{card.value}</p>
                          <p className="mt-2 text-xs text-slate-400">Live database records</p>
                        </div>
                      )
                    })}
                  </section>

                  <section className="grid gap-5 lg:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-emerald-50 p-3">
                          <ChartNoAxesCombined className="text-emerald-600" size={24} />
                        </div>
                        <div>
                          <h3 className="font-bold">Order Revenue</h3>
                          <p className="text-sm text-slate-500">Excluding cancelled orders</p>
                        </div>
                      </div>
                      <p className="mt-6 text-3xl font-bold text-emerald-600">
                        ₹{revenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                      <p className="mt-2 text-sm text-slate-500">{orders.length} total orders recorded</p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-amber-50 p-3">
                          <Activity className="text-amber-600" size={24} />
                        </div>
                        <div>
                          <h3 className="font-bold">Inventory Alerts</h3>
                          <p className="text-sm text-slate-500">Products requiring attention</p>
                        </div>
                      </div>
                      <p className="mt-6 text-3xl font-bold text-amber-600">{lowStock.length}</p>
                      <p className="mt-2 text-sm text-slate-500">Products at or below reorder level</p>
                    </div>
                  </section>

                  <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold">Low Stock Overview</h3>
                        <p className="mt-1 text-sm text-slate-500">Products that need replenishment.</p>
                      </div>
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800">
                        {lowStock.length} Alerts
                      </span>
                    </div>

                    {lowStock.length === 0 ? (
                      <p className="py-6 text-center text-emerald-700">
                        All active products are above their reorder levels.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[500px] text-left text-sm">
                          <thead>
                            <tr className="border-b text-xs uppercase text-slate-500">
                              <th className="px-4 py-3">Product</th>
                              <th className="px-4 py-3">SKU</th>
                              <th className="px-4 py-3">Available Stock</th>
                              <th className="px-4 py-3">Reorder Level</th>
                            </tr>
                          </thead>
                          <tbody>
                            {lowStock.map(product => (
                              <tr key={product.id} className="border-b border-slate-100">
                                <td className="px-4 py-4 font-semibold">{product.name}</td>
                                <td className="px-4 py-4 font-mono">{product.sku}</td>
                                <td className="px-4 py-4 font-bold text-amber-700">
                                  {stockByProduct.get(product.id) ?? 0}
                                </td>
                                <td className="px-4 py-4">{product.reorderLevel}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </>
              )}

              {/* StockFlow Day 9 Dashboard Enhancements */}
              <section className="grid gap-5 lg:grid-cols-3">
                <button type="button" onClick={() => setActivePage('Products')}
                  className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-md">
                  <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                    <Package size={25} />
                  </div>
                  <div>
                    <p className="font-bold">Manage Products</p>
                    <p className="mt-1 text-xs text-slate-500">View and add products</p>
                  </div>
                </button>

                <button type="button" onClick={() => setActivePage('Orders')}
                  className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-md">
                  <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                    <ShoppingCart size={25} />
                  </div>
                  <div>
                    <p className="font-bold">Manage Orders</p>
                    <p className="mt-1 text-xs text-slate-500">Create and track orders</p>
                  </div>
                </button>

                <button type="button" onClick={() => setActivePage('Analytics')}
                  className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-md">
                  <div className="rounded-xl bg-violet-50 p-3 text-violet-600">
                    <ChartNoAxesCombined size={25} />
                  </div>
                  <div>
                    <p className="font-bold">View Analytics</p>
                    <p className="mt-1 text-xs text-slate-500">Explore business insights</p>
                  </div>
                </button>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold">Recent Orders</h3>
                    <p className="mt-1 text-sm text-slate-500">Your five most recently created orders.</p>
                  </div>
                  <button type="button" onClick={() => setActivePage('Orders')}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">
                    View All Orders
                  </button>
                </div>

                {recentOrders.length === 0 ? (
                  <p className="py-8 text-center text-slate-500">No orders have been created yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[650px] text-left text-sm">
                      <thead>
                        <tr className="border-b text-xs uppercase text-slate-500">
                          <th className="px-4 py-3">Order</th>
                          <th className="px-4 py-3">Customer</th>
                          <th className="px-4 py-3">Amount</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentOrders.map(order => (
                          <tr key={order.id} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="px-4 py-4 font-mono font-semibold">{order.orderNumber}</td>
                            <td className="px-4 py-4">{order.customerName}</td>
                            <td className="px-4 py-4 font-semibold">
                              ₹{Number(order.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="px-4 py-4">
                              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                order.status === 'DELIVERED' ? 'bg-emerald-100 text-emerald-700' :
                                order.status === 'CANCELLED' ? 'bg-red-100 text-red-700' :
                                'bg-blue-100 text-blue-700'
                              }`}>{order.status}</span>
                            </td>
                            <td className="px-4 py-4 text-slate-500">
                              {new Date(order.createdAt).toLocaleDateString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-6 flex items-center gap-3">
                  <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                    <Activity size={23} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold">System Health</h3>
                    <p className="text-sm text-slate-500">Live backend monitoring</p>
                  </div>
                </div>

                {statusQuery.isError && (
                  <div role="alert" className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
                    Unable to connect to the StockFlow backend.
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-5">
                    <Server className="mb-3 text-blue-600" size={22} />
                    <p className="text-sm text-slate-500">Backend API</p>
                    <p className={`mt-2 text-lg font-bold ${
                      status?.status === 'RUNNING' ? 'text-emerald-600' : statusQuery.isError ? 'text-red-600' : 'text-slate-600'
                    }`}>
                      {loading && !status ? 'Checking...' : status?.status ?? 'OFFLINE'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-5">
                    <Activity className="mb-3 text-blue-600" size={22} />
                    <p className="text-sm text-slate-500">Application Health</p>
                    <p className={`mt-2 text-lg font-bold ${
                      health === 'UP' ? 'text-emerald-600' : statusQuery.isError ? 'text-red-600' : 'text-slate-600'
                    }`}>
                      {loading && !status ? 'Checking...' : health}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-5">
                    <ShieldCheck className="mb-3 text-blue-600" size={22} />
                    <p className="text-sm text-slate-500">Application Version</p>
                    <p className="mt-2 text-lg font-bold text-slate-900">{status?.version ?? 'Unavailable'}</p>
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-5 text-sm text-slate-500">
                  <p>Last verified: {status ? new Date(status.timestamp).toLocaleString() : 'Not available'}</p>
                  <p className="mt-2 text-xs text-slate-400">
                    Automatically refreshes every 30 seconds while active.
                  </p>
                </div>
              </section>
            </div>
          )
        })()}

        <footer className="mt-10 text-center text-xs text-slate-400">StockFlow</footer>
      </main>
    </div>
  )
}
export default App
