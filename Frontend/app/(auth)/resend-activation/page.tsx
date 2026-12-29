"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingButton } from "@/components/ui/loading-button";
import { useResendActivationFlow } from "@/hooks/use-resend-activation";

export default function ResendActivationPage() {
  const [legajo, setLegajo] = useState("");
  const [error, setError] = useState("");
  const { resendActivation, success, isLoading } = useResendActivationFlow();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading) return;
    setError("");
    if (!/^\d+$/.test(legajo.trim())) {
      setError("Ingrese un legajo válido, solo con números.");
      return;
    }
    try {
      await resendActivation(legajo);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo solicitar el enlace. Intente nuevamente.");
    }
  };

  return <div className="w-full max-w-md p-4">
    <Card>
      <CardHeader>
        <CardTitle>{success ? "Solicitud recibida" : "Solicitar un nuevo enlace de activación"}</CardTitle>
        <CardDescription>
          {success
            ? "Si la cuenta está pendiente de activación y tiene un acceso activo, recibirá un nuevo enlace en sus correos registrados. Revise también el correo no deseado."
            : "Si el enlace de creación de su cuenta venció o ya no es válido, ingrese su legajo. El nuevo enlace se envía a los correos registrados en el sistema."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {success ? <p role="status" className="text-sm text-muted-foreground">
          El nuevo enlace tiene una vigencia de una hora y reemplaza los anteriores. Si ya activó su cuenta, puede iniciar sesión o recuperar su contraseña.
        </p> : <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="activation-legajo" className="text-sm font-medium">Número de legajo</label>
            <Input id="activation-legajo" inputMode="numeric" autoComplete="username"
              value={legajo} onChange={event => setLegajo(event.target.value)} required disabled={isLoading} />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <LoadingButton type="submit" className="w-full" disabled={isLoading} loading={isLoading} loadingText="Solicitando...">
            Solicitar enlace de activación
          </LoadingButton>
        </form>}
        <div className="flex flex-col gap-3 text-center text-sm">
          <Button asChild variant="outline"><Link href="/login">Volver a iniciar sesión</Link></Button>
          <Link href="/forgot-password" className="text-primary underline">Ya activé mi cuenta y olvidé mi contraseña</Link>
        </div>
      </CardContent>
    </Card>
  </div>;
}
