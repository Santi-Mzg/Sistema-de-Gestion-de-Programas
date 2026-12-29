"use client"

import { LoadingButton } from "@/components/ui/loading-button";

import type React from "react"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowLeft, Mail, CheckCircle, User } from "lucide-react"
import { useForgotPasswordFlow } from "@/hooks/use-forgot-password"
import { AboutDialog } from "@/components/modals/about-dialog"

export default function ForgotPasswordPage() {
  const [legajo, setLegajo] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const { forgotPassword, success, setSuccess } = useForgotPasswordFlow()
  const [isAboutDialogOpen, setIsAboutDialogOpen] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    if (isLoading) return
    if (!/^[0-9]+$/.test(legajo.trim())) { setError("Ingrese un legajo válido, solo con números."); return }
    setIsLoading(true)

    try {
      await forgotPassword({ legajo: legajo.trim() })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al procesar la solicitud. Intenta de nuevo.")
    } finally {
      setIsLoading(false)
    }
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <AboutDialog
          open={isAboutDialogOpen}
          onOpenChange={setIsAboutDialogOpen}
        />
        <div className="w-full max-w-md">
          {/* Success State */}
          <Card className="border-2 border-primary/20 text-center">
            <CardHeader>
              <div className="flex justify-center mb-4">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100">
                  <CheckCircle size={32} className="text-green-600" />
                </div>
              </div>
              <CardTitle className="text-2xl">Correo enviado</CardTitle>
              <CardDescription>Verifica tu bandeja de entrada</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Hemos enviado un mail de recuperación con un link a sus mails asociados al sistema.
              </p>

              <div className="space-y-3 pt-4">
                <Button asChild className="w-full bg-transparent" variant="outline">
                  <Link href="/login">Volver a iniciar sesión</Link>
                </Button>
                <Button
                  onClick={() => {
                    setLegajo("")
                    setSuccess(false)
                  }}
                  variant="ghost"
                  className="w-full"
                >
                  Mandar otro mail
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Footer */}
          <p className="text-center text-xs text-muted-foreground mt-6">
            © 2026 Universidad Nacional del Sur

            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <span>Sílabus-UNS</span>

              <span>·</span>

              <button
                type="button"
                onClick={() => setIsAboutDialogOpen(true)}
                className="hover:text-foreground transition-colors"
              >
                Acerca del sistema
              </button>
            </div>
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
        <AboutDialog
          open={isAboutDialogOpen}
          onOpenChange={setIsAboutDialogOpen}
        />
      <div className="w-full max-w-md">
        {/* Back Button */}
        <div className="mb-6">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 text-primary hover:text-primary/80 text-sm font-medium"
          >
            <ArrowLeft size={18} />
            Volver
          </Link>
        </div>

        {/* Recovery Card */}
        <Card className="border-2 border-primary/20">
          <CardHeader>
            <CardTitle className="text-2xl">Recuperar contraseña</CardTitle>
            <CardDescription>Ingrese su legajo para recibir un link de recuperación en sus mails asociados al sistema</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="legajo" className="text-sm font-medium text-foreground">
                  Legajo
                </label>
                <div className="relative">
                  <Input
                    id="legajo"
                    type="text"
                    placeholder="123456"
                    value={legajo}
                    onChange={(e) => setLegajo(e.target.value)}
                    disabled={isLoading}
                    required
                    className="border-2 pl-10"
                  />
                  <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>

              {/* Error Message */}
              {error && (
                <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md border border-destructive/20">
                  {error}
                </div>
              )}

              {/* Info Message */}
              <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                <p className="text-xs text-blue-900 dark:text-blue-100">
                  Recibirás un correo electrónico con un link de recuperación.
                </p>
              </div>

              {/* Submit Button */}
              <LoadingButton
                type="submit"
                className="w-full"
                disabled={isLoading}
                size="lg"
                loading={isLoading}
                loadingText="Enviando..."
              >
                Enviar mail de recuperación
              </LoadingButton>
            </form>
          </CardContent>
        </Card>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground mt-6">
          © 2026 Universidad Nacional del Sur

          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <span>Sílabus-UNS</span>

            <span>·</span>

            <button
              type="button"
              onClick={() => setIsAboutDialogOpen(true)}
              className="hover:text-foreground transition-colors"
            >
              Acerca del sistema
            </button>
          </div>
        </p>
      </div>
    </div>
  )
}
