export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ message: "La solicitud no es válida." }, { status: 400 });
  }
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/set-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const message = response.status === 400 || response.status === 404
        ? "El enlace no es válido, venció o ya fue utilizado."
        : "No se pudo establecer la contraseña. Intente nuevamente.";
      return Response.json({ message }, { status: response.status });
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json({ message: "No se pudo conectar con el sistema. Intente nuevamente." }, { status: 502 });
  }
}
