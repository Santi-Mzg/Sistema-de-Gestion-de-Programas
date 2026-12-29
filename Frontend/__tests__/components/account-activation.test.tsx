import React from 'react'
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSearchParams } from 'next/navigation'
import ResendActivationPage from '@/app/(auth)/resend-activation/page'
import SetPasswordPage from '@/app/(auth)/set-password/page'
import LoginPage from '@/app/(auth)/login/page'
import { useResendActivationFlow } from '@/hooks/use-resend-activation'

vi.mock('@/components/modals/about-dialog', () => ({ AboutDialog: () => null }))
vi.mock('@/hooks/use-login', () => ({ useLoginFlow: () => ({ login: vi.fn(), isLoading: false, error: null }) }))

beforeEach(() => {
  vi.mocked(useSearchParams).mockReturnValue(new URLSearchParams() as ReturnType<typeof useSearchParams>)
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('recuperación de la activación', () => {
  it('Login conserva la recuperación de contraseña sin ofrecer reenvío de activación', () => {
    render(<LoginPage />)
    expect(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' })).toHaveAttribute('href', '/forgot-password')
    expect(screen.queryByRole('link', { name: 'Solicitar un nuevo enlace de activación' })).not.toBeInTheDocument()
  })

  it('permite solicitar por legajo y muestra la confirmación general', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('{}', { status: 200 }))
    render(<ResendActivationPage />)
    fireEvent.change(screen.getByLabelText('Número de legajo'), { target: { value: '100' } })
    fireEvent.click(screen.getByRole('button', { name: 'Solicitar enlace de activación' }))
    await waitFor(() => expect(screen.getByText('Solicitud recibida')).toBeInTheDocument())
    expect(fetch).toHaveBeenCalledWith('/api/auth/resend-activation', expect.objectContaining({ body: JSON.stringify({ legajo: '100' }) }))
    expect(screen.getByText(/Si la cuenta está pendiente de activación/)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('una hora')
  })

  it('un legajo inválido no envía una solicitud', async () => {
    render(<ResendActivationPage />)
    fireEvent.change(screen.getByLabelText('Número de legajo'), { target: { value: 'abc' } })
    fireEvent.click(screen.getByRole('button', { name: 'Solicitar enlace de activación' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('legajo válido')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('un error permite reintentar sin mostrar éxito', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error('No se pudo conectar.'))
      .mockResolvedValueOnce(new Response('{}', { status: 200 }))
    render(<ResendActivationPage />)
    fireEvent.change(screen.getByLabelText('Número de legajo'), { target: { value: '100' } })
    fireEvent.click(screen.getByRole('button', { name: 'Solicitar enlace de activación' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar')
    expect(screen.queryByText('Solicitud recibida')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Solicitar enlace de activación' }))
    await waitFor(() => expect(screen.getByText('Solicitud recibida')).toBeInTheDocument())
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('dos solicitudes simultáneas comparten una petición y liberan la espera al terminar', async () => {
    let resolve!: (response: Response) => void
    vi.mocked(fetch).mockReturnValue(new Promise<Response>(done => { resolve = done }))
    const { result } = renderHook(useResendActivationFlow)
    let first!: Promise<void>
    let second!: Promise<void>
    act(() => {
      first = result.current.resendActivation('100')
      second = result.current.resendActivation('100')
    })
    expect(first).toBe(second)
    expect(fetch).toHaveBeenCalledOnce()
    expect(result.current.isLoading).toBe(true)
    await act(async () => { resolve(new Response('{}', { status: 200 })); await first })
    expect(result.current.isLoading).toBe(false)
    expect(result.current.success).toBe(true)
  })

  it('sin token ofrece solicitar un nuevo enlace', () => {
    render(<SetPasswordPage />)
    expect(screen.getByRole('link', { name: 'Solicitar un nuevo enlace de activación' })).toHaveAttribute('href', '/resend-activation')
  })

  it('un enlace rechazado muestra el error y la salida de activación sin éxito falso', async () => {
    vi.mocked(useSearchParams).mockReturnValue(new URLSearchParams('token=token-sintetico') as ReturnType<typeof useSearchParams>)
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ message: 'El enlace no es válido, venció o ya fue utilizado.' }), { status: 400 }))
    render(<SetPasswordPage />)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Nueva contraseña'), 'Sintetica123!')
    await user.type(screen.getByLabelText('Confirmar contraseña'), 'Sintetica123!')
    await user.click(screen.getByRole('button', { name: 'Establecer contraseña' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('venció o ya fue utilizado')
    expect(screen.queryByText('Contraseña establecida')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Solicitar un nuevo enlace de activación' })).toHaveAttribute('href', '/resend-activation')
    expect(screen.getByRole('link', { name: 'Recuperar contraseña de una cuenta ya activada' })).toHaveAttribute('href', '/forgot-password')
  })

  it('solo muestra contraseña establecida después de una respuesta aceptada', async () => {
    vi.mocked(useSearchParams).mockReturnValue(new URLSearchParams('token=token-sintetico') as ReturnType<typeof useSearchParams>)
    vi.mocked(fetch).mockResolvedValue(new Response('{}', { status: 200 }))
    render(<SetPasswordPage />)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Nueva contraseña'), 'Sintetica123!')
    await user.type(screen.getByLabelText('Confirmar contraseña'), 'Sintetica123!')
    await user.click(screen.getByRole('button', { name: 'Establecer contraseña' }))
    expect(await screen.findByText('Contraseña establecida')).toBeInTheDocument()
  })
})
