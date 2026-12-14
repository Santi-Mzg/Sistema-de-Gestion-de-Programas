import React from 'react'
import { renderHook, act, cleanup, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useLoginFlow } from '@/hooks/use-login'
import { useAuth } from '@/context/auth-context'
import { useDept } from '@/context/dept-context'
import { useRole } from '@/context/role-context'
import { SessionProvider } from '@/providers/session-provider'
import { getMeQueryKey } from '@/app/api/generated/client'
import type { UserResponseDTO } from '@/app/api/generated/model'
import { customInstance } from '@/app/api/custom-instance'

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@/app/api/custom-instance', () => ({ customInstance: vi.fn() }))

const previousUser: UserResponseDTO = { id: 1, nombre: 'Usuario anterior', departamentos: [{ departamentoId: 4, departamentoNombre: 'Anterior', roles: ['ADMINISTRACION'] }] }
const currentUser: UserResponseDTO = { id: 2, nombre: 'Usuario sintético', departamentos: [{ departamentoId: 6, departamentoNombre: 'Nuevo', roles: ['DOCENTE'] }] }
const credentials = { legajo: '100', password: 'dato-sintetico' }
const request = vi.mocked(customInstance)
const clients: QueryClient[] = []

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  clients.push(client)
  client.setQueryData(getMeQueryKey(), previousUser)
  const wrapper = ({ children }: { children: React.ReactNode }) => React.createElement(QueryClientProvider, { client },
    React.createElement(SessionProvider, null, children))
  return { client, wrapper }
}

function useFlowWithContext() {
  const flow = useLoginFlow()
  const { user } = useAuth()
  const { activeDepartamento } = useDept()
  const { activeRole } = useRole()
  return { ...flow, user, activeDepartamento, activeRole }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  request.mockReset()
  request.mockResolvedValue(currentUser)
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
})
afterEach(() => {
  cleanup()
  clients.splice(0).forEach(client => client.clear())
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('useLoginFlow', () => {
  it('espera /me, actualiza los proveedores y navega una sola vez sin recargar', async () => {
    const profile = deferred<UserResponseDTO>()
    request.mockReturnValueOnce(Object.assign(profile.promise, { cancel: vi.fn() }))
    const { client, wrapper } = createWrapper()
    client.setQueryData(['programas-anteriores'], ['dato-anterior'])
    client.getMutationCache().build(client, { mutationKey: ['mutacion-anterior'] })
    const authQuery = client.getQueryCache().find({ queryKey: getMeQueryKey(), exact: true })
    const { result } = renderHook(useFlowWithContext, { wrapper })
    let attempt!: Promise<void>

    act(() => { attempt = result.current.login(credentials) })
    await waitFor(() => expect(request).toHaveBeenCalledOnce())
    expect(result.current.isLoading).toBe(true)
    expect(router.replace).not.toHaveBeenCalled()
    expect(client.getQueryData(['programas-anteriores'])).toBeUndefined()
    expect(client.getMutationCache().getAll()).toHaveLength(0)
    expect(client.getQueryData(getMeQueryKey())).toBeUndefined()
    expect(client.getQueryCache().find({ queryKey: getMeQueryKey(), exact: true })).toBe(authQuery)

    await act(async () => { profile.resolve(currentUser); await attempt })
    await waitFor(() => expect(router.replace).toHaveBeenCalledOnce())
    expect(router.replace).toHaveBeenCalledWith('/')
    expect(result.current.user).toEqual(currentUser)
    expect(result.current.activeDepartamento?.departamentoId).toBe(6)
    expect(result.current.activeRole).toBe('DOCENTE')
    expect(localStorage.getItem('activeDeptId')).toBe('6')
    expect(localStorage.getItem('activeRole')).toBe('DOCENTE')
    expect(request).toHaveBeenCalledOnce()
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: '/api/auth/me', method: 'GET' }))
    expect(router.push).not.toHaveBeenCalled()
    expect(result.current.isLoading).toBe(true)
    expect(result.current.error).toBeNull()
    expect(fetch).toHaveBeenCalledOnce()
    expect(fetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({ method: 'POST' }))
  })

  it('rechaza credenciales inválidas sin eliminar datos ni navegar', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: false } as Response)
    const { client, wrapper } = createWrapper()
    client.setQueryData(['consulta-anterior'], ['dato'])
    const { result } = renderHook(useFlowWithContext, { wrapper })

    await act(async () => { await expect(result.current.login(credentials)).rejects.toThrow('Login inválido') })

    expect(result.current.isLoading).toBe(false)
    expect(result.current.error).toBeInstanceOf(Error)
    expect(client.getQueryData(['consulta-anterior'])).toEqual(['dato'])
    expect(request).not.toHaveBeenCalled()
    expect(router.replace).not.toHaveBeenCalled()
  })

  it('si falla /me no navega ni conserva el usuario anterior y permite reintentar', async () => {
    request.mockRejectedValueOnce(new Error('Fallo sintético de perfil'))
    const { wrapper } = createWrapper()
    const { result } = renderHook(useFlowWithContext, { wrapper })

    await act(async () => { await expect(result.current.login(credentials)).rejects.toThrow('Fallo sintético de perfil') })
    await waitFor(() => expect(result.current.user).toBeNull())
    expect(result.current.isLoading).toBe(false)
    expect(request).toHaveBeenCalledOnce()
    expect(router.replace).not.toHaveBeenCalled()

    await act(async () => { await result.current.login(credentials) })
    await waitFor(() => expect(router.replace).toHaveBeenCalledOnce())
    expect(router.replace).toHaveBeenCalledWith('/')
    expect(result.current.error).toBeNull()
    expect(result.current.activeRole).toBe('DOCENTE')
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('un error de red en el login libera el botón y permite reintentar', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error('Fallo sintético de red'))
    const { wrapper } = createWrapper()
    const { result } = renderHook(useFlowWithContext, { wrapper })

    await act(async () => { await expect(result.current.login(credentials)).rejects.toThrow('Fallo sintético de red') })
    expect(result.current.isLoading).toBe(false)
    expect(router.replace).not.toHaveBeenCalled()

    await act(async () => { await result.current.login(credentials) })
    await waitFor(() => expect(router.replace).toHaveBeenCalledOnce())
  })

  it('dos intentos simultáneos comparten la petición y no repiten la navegación', async () => {
    const response = deferred<Response>()
    vi.mocked(fetch).mockReturnValueOnce(response.promise)
    const { wrapper } = createWrapper()
    const { result } = renderHook(useFlowWithContext, { wrapper })
    let first!: Promise<void>
    let second!: Promise<void>
    act(() => { first = result.current.login(credentials); second = result.current.login(credentials) })
    expect(first).toBe(second)
    expect(fetch).toHaveBeenCalledOnce()

    await act(async () => { response.resolve({ ok: true } as Response); await first })
    await waitFor(() => expect(router.replace).toHaveBeenCalledOnce())
    expect(request).toHaveBeenCalledOnce()
  })

  it('una respuesta anterior pendiente no puede sobrescribir el perfil nuevo', async () => {
    const previousProfile = deferred<UserResponseDTO>()
    request.mockReturnValueOnce(Object.assign(previousProfile.promise, { cancel: vi.fn() }))
    const { client, wrapper } = createWrapper()
    const { result } = renderHook(useFlowWithContext, { wrapper })
    let previousRequest!: Promise<void>
    act(() => { previousRequest = client.refetchQueries({ queryKey: getMeQueryKey(), exact: true }) })
    await waitFor(() => expect(request).toHaveBeenCalledOnce())

    await act(async () => { await result.current.login(credentials) })
    await waitFor(() => expect(router.replace).toHaveBeenCalledOnce())
    await act(async () => { previousProfile.resolve(previousUser); await previousRequest })

    expect(client.getQueryData(getMeQueryKey())).toEqual(currentUser)
    expect(result.current.user).toEqual(currentUser)
    expect(result.current.activeRole).toBe('DOCENTE')
    expect(router.replace).toHaveBeenCalledOnce()
  })
})
