"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { LoginRequest, UserResponseDTO } from "@/app/api/generated/model";
import { getMeQueryKey, me } from "@/app/api/generated/client";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/auth-context";

export function useLoginFlow() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [authenticatedUser, setAuthenticatedUser] = useState<UserResponseDTO | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const redirectStarted = useRef(false);

  useEffect(() => {
    // Esperamos a que los proveedores hayan recibido el usuario y derivado su contexto.
    if (!authenticatedUser || user !== authenticatedUser || redirectStarted.current) return;
    redirectStarted.current = true;
    router.replace("/");
  }, [authenticatedUser, user, router]);

  const login = (data: LoginRequest): Promise<void> => {
    if (inFlight.current) return inFlight.current;
    setIsLoading(true);
    setError(null);

    const attempt = async () => {
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });

        if (!res.ok) throw new Error("Login inválido");

        await queryClient.cancelQueries();
        // Conservamos el observador de AuthProvider y eliminamos los datos de la sesión anterior.
        const authQuery = queryClient.getQueryCache().find({ queryKey: getMeQueryKey(), exact: true });
        queryClient.removeQueries({ predicate: query => query !== authQuery });
        queryClient.getMutationCache().clear();
        await queryClient.resetQueries({ queryKey: getMeQueryKey(), exact: true }, { throwOnError: true });

        const currentUser = await queryClient.ensureQueryData({
          queryKey: getMeQueryKey(),
          queryFn: ({ signal }) => me(signal),
          staleTime: 5 * 60 * 1000,
          retry: false,
        });
        setAuthenticatedUser(currentUser);
        // El botón permanece pendiente hasta que la navegación desmonte el login.
      } catch (cause) {
        inFlight.current = null;
        setError(cause);
        setIsLoading(false);
        throw cause;
      }
    };

    inFlight.current = attempt();
    return inFlight.current;
  };

  return {
    login,
    isLoading,
    error,
  };
}
