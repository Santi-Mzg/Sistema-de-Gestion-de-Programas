import { afterEach, describe, expect, it, vi } from 'vitest'
import { POST as setPassword } from '@/app/api/auth/set-password/route'
import { POST as resendActivation } from '@/app/api/auth/resend-activation/route'
import { proxy } from '@/proxy'
import type { NextRequest } from 'next/server'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function request(body = JSON.stringify({ legajo: '100' })) {
  return new Request('http://localhost/api/auth/test', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
  })
}

describe('rutas de activación sin llamadas reales', () => {
  it('reenvía la solicitud al endpoint de activación y devuelve una respuesta general', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://backend.example.invalid')
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const response = await resendActivation(request())
    expect(fetchMock).toHaveBeenCalledWith('https://backend.example.invalid/api/auth/resend-activation',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ legajo: '100' }) }))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ message: expect.stringContaining('Si la cuenta está pendiente') })
  })

  it.each([400, 404, 500])('set-password conserva el rechazo HTTP %s sin exponer el cuerpo interno', async status => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('detalle interno sintético', { status })))
    const response = await setPassword(request(JSON.stringify({ token: 'token-sintetico', password: 'dato-sintetico' })))
    expect(response.status).toBe(status)
    const body = await response.json()
    expect(body.ok).toBeUndefined()
    expect(body.message).not.toContain('detalle interno')
    expect(body.message).toContain(status === 500 ? 'No se pudo establecer' : 'El enlace no es válido')
  })

  it('set-password solo confirma cuando el backend acepta', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Contraseña actualizada.', { status: 200 })))
    const response = await setPassword(request('{}'))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
  })

  it.each([400, 500])('reenvío conserva el error HTTP %s', async status => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status })))
    const response = await resendActivation(request())
    expect(response.status).toBe(status)
    expect(await response.json()).toEqual({ message: expect.stringContaining(status === 400 ? 'legajo válido' : 'No se pudo solicitar') })
  })

  it.each([setPassword, resendActivation])('un error de conexión no produce confirmación de éxito', async handler => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('fallo de red sintético')))
    const response = await handler(request())
    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ message: expect.stringContaining('No se pudo conectar') })
  })

  it.each([setPassword, resendActivation])('rechaza JSON inválido antes de llamar al backend', async handler => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const response = await handler(request('{'))
    expect(response.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('la página de reenvío permite acceso sin sesión', async () => {
    const req = { nextUrl: { pathname: '/resend-activation' }, cookies: { get: () => undefined }, url: 'http://localhost/resend-activation' } as unknown as NextRequest
    const response = await proxy(req)
    expect(response?.headers.get('x-middleware-next')).toBe('1')
    expect(response?.headers.get('location')).toBeNull()
  })
})
