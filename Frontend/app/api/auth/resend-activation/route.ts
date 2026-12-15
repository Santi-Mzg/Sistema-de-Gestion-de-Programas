export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ message: "La solicitud no es válida." }, { status: 400 });
  }
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/resend-activation`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const message = response.status === 400
        ? "Ingrese un legajo válido."
        : "No se pudo solicitar el enlace. Intente nuevamente.";
      return Response.json({ message }, { status: response.status });
    }
    return Response.json({ message: "Si la cuenta está pendiente de activación y tiene un acceso activo, recibirá un nuevo enlace en sus correos registrados." });
  } catch {
    return Response.json({ message: "No se pudo conectar con el sistema. Intente nuevamente." }, { status: 502 });
  }
}
