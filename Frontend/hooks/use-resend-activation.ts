"use client";

import { useRef, useState } from "react";

export function useResendActivationFlow() {
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const inFlight = useRef<Promise<void> | null>(null);

  const resendActivation = (legajo: string): Promise<void> => {
    if (inFlight.current) return inFlight.current;
    setSuccess(false);
    setIsLoading(true);
    inFlight.current = (async () => {
      const response = await fetch("/api/auth/resend-activation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ legajo: legajo.trim() }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(typeof body?.message === "string" ? body.message : "No se pudo solicitar el enlace. Intente nuevamente.");
      }
      setSuccess(true);
    })().finally(() => {
      inFlight.current = null;
      setIsLoading(false);
    });
    return inFlight.current;
  };

  return { resendActivation, success, isLoading };
}
