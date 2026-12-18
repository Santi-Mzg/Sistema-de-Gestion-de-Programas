/** Requisitos compartidos por el establecimiento de contraseña y Mi perfil. */
export const passwordRequirements = [
  { label: "Mínimo 8 caracteres", test: (password: string) => password.length >= 8 },
  { label: "Al menos una mayúscula", test: (password: string) => /[A-Z]/.test(password) },
  { label: "Al menos una minúscula", test: (password: string) => /[a-z]/.test(password) },
  { label: "Al menos un número", test: (password: string) => /[0-9]/.test(password) },
  { label: "Al menos un carácter especial", test: (password: string) => /[!@#$%^&*(),.?":{}|<>]/.test(password) },
];
