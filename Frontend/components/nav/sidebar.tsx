"use client"

import { LogOut, Menu, ChevronRight, Building2, UserRoundCog, Home, FileText, GraduationCap, Layers, University, Users, BookOpenText, User, ChevronDown, ChevronUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRole } from "@/context/role-context"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useDept } from "@/context/dept-context"
import { DepartamentoSelectorDialog } from "@/components/modals/departamento-selector-dialog"
import { Rol } from "@/app/api/generated/model"
import { useLogoutFlow } from "@/hooks/use-logout"
import { RoleSelectorDialog } from "../modals/role-selector-dialog copy"
import { cn, getRoleLabel } from "@/lib/utils"
import { AboutDialog } from "../modals/about-dialog"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../ui/dialog"

const subscribeToHydration = () => () => {}
const clientSnapshot = () => true
const serverSnapshot = () => false

function SidebarPanel({ mobile = false, onNavigate }: {
  mobile?: boolean
  onNavigate?: () => void
}) {
  const { logout } = useLogoutFlow()
  const pathname = usePathname()
  const { availableRoles, activeRole, setActiveRole } = useRole()
  const { availableDepartamentos, activeDepartamento, setActiveDepartamento } = useDept()
  const [isLoading, setIsLoading] = useState(false)
  const [isDeptDialogOpen, setIsDeptDialogOpen] = useState(false)
  const [isRoleDialogOpen, setIsRoleDialogOpen] = useState(false)
  const [isAboutDialogOpen, setIsAboutDialogOpen] = useState(false)
  const mounted = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot)


  const menuConfig = {
    SYSTEM_ADMIN: [
      { label: "Inicio", icon: <Home size={18}/>, href: "/" },
      { label: "Mi perfil", icon: <User size={18}/>, href: `/mi-perfil` },
      { label: "Mi departamento", icon: <University size={18}/>, href: `/departamentos/${activeDepartamento?.departamentoId}` },
      { label: "Programas", icon: <FileText size={18}/>, href: "/programas" },
      { label: "Departamentos", icon: <Building2 size={18}/>, href: "/departamentos" },
      { label: "Areas", icon: <Layers size={18}/>, href: "/areas" },
      { label: "Carreras", icon: <GraduationCap size={18}/>, href: "/carreras" },
      { label: "Materias", icon: <BookOpenText size={18}/>, href: "/materias" },
      { label: "Usuarios", icon: <Users size={18}/>, href: "/usuarios" },
    ],
    DIRECCION_ADMINISTRATIVA: [
      { label: "Inicio", icon: <Home size={18}/>, href: "/" },
      { label: "Mi perfil", icon: <User size={18}/>, href: `/mi-perfil` },
      { label: "Mi departamento", icon: <University size={18}/>, href: `/departamentos/${activeDepartamento?.departamentoId}` },
      { label: "Programas", icon: <FileText size={18}/>, href: "/programas" },
      { label: "Areas", icon: <Layers size={18}/>, href: "/areas" },
      { label: "Carreras", icon: <GraduationCap size={18}/>, href: "/carreras" },
      { label: "Materias", icon: <BookOpenText size={18}/>, href: "/materias" },
      { label: "Usuarios", icon: <Users size={18}/>, href: "/usuarios" },
    ],
    SECRETARIA: [
      { label: "Inicio", icon: <Home size={18}/>, href: "/" },
      { label: "Mi perfil", icon: <User size={18}/>, href: `/mi-perfil` },
      { label: "Mi departamento", icon: <University size={18}/>, href: `/departamentos/${activeDepartamento?.departamentoId}` },
      { label: "Programas", icon: <FileText size={18}/>, href: "/programas" },
      { label: "Areas", icon: <Layers size={18}/>, href: "/areas" },
      { label: "Carreras", icon: <GraduationCap size={18}/>, href: "/carreras" },
      { label: "Materias", icon: <BookOpenText size={18}/>, href: "/materias" },
      { label: "Usuarios", icon: <Users size={18}/>, href: "/usuarios" },
    ],
    ADMINISTRACION: [
      { label: "Inicio", icon: <Home size={18}/>, href: "/" },
      { label: "Mi perfil", icon: <User size={18}/>, href: `/mi-perfil` },
      { label: "Mi departamento", icon: <University size={18}/>, href: `/departamentos/${activeDepartamento?.departamentoId}` },
      { label: "Programas", icon: <FileText size={18}/>, href: "/programas" },
      { label: "Carreras", icon: <GraduationCap size={18}/>, href: "/carreras" },
      { label: "Usuarios", icon: <Users size={18}/>, href: "/usuarios" },
      { label: "Materias", icon: <BookOpenText size={18}/>, href: "/materias" },
    ],
    COORDINACION_COMISION_CURRICULAR: [
      { label: "Inicio", icon: <Home size={18}/>, href: "/" },
      { label: "Mi perfil", icon: <User size={18}/>, href: `/mi-perfil` },
      { label: "Mi departamento", icon: <University size={18}/>, href: `/departamentos/${activeDepartamento?.departamentoId}` },
      { label: "Mis carreras", icon: <GraduationCap size={18}/>, href: "/carreras" },
      { label: "Programas", icon: <FileText size={18}/>, href: "/programas" },
    ],
    COORDINADOR_AREA: [
      { label: "Inicio", icon: <Home size={18}/>, href: "/" },
      { label: "Mi perfil", icon: <User size={18}/>, href: "/mi-perfil" },
      { label: "Mi departamento", icon: <University size={18}/>, href: `/departamentos/${activeDepartamento?.departamentoId}` },
      { label: "Mis áreas", icon: <Layers size={18}/>, href: "/areas" },
      { label: "Programas", icon: <FileText size={18}/>, href: "/programas" },
    ],
    DOCENTE: [
      { label: "Inicio", icon: <Home size={18}/>, href: "/" },
      { label: "Mi perfil", icon: <User size={18}/>, href: `/mi-perfil` },
      { label: "Mi departamento", icon: <University size={18}/>, href: `/departamentos/${activeDepartamento?.departamentoId}` },
      { label: "Programas", icon: <FileText size={18}/>, href: "/programas" },
    ],
  }

  const options = mounted
    ? menuConfig[activeRole as keyof typeof menuConfig] ?? []
    : []

    const resourcesRef = useRef<HTMLDivElement>(null)
  const [canScrollDown, setCanScrollDown] = useState(false)
  const [canScrollUp, setCanScrollUp] = useState(false)

  useEffect(() => {
    const element = resourcesRef.current
    if (!element) return

    const updateScrollState = () => {
      const hasMoreContentDown =
        element.scrollTop + element.clientHeight < element.scrollHeight - 2

        const hasMoreContentUp =
        element.scrollTop > 2

      setCanScrollDown(hasMoreContentDown)
      setCanScrollUp(hasMoreContentUp)
    }

    updateScrollState()

    element.addEventListener("scroll", updateScrollState)

    const resizeObserver = new ResizeObserver(updateScrollState)
    resizeObserver.observe(element)

    return () => {
      element.removeEventListener("scroll", updateScrollState)
      resizeObserver.disconnect()
    }
  }, [options])

  const handleDptoChange = (deptName: string) => {
    if (deptName)
      setActiveDepartamento(deptName)
  }

  const handleRoleChange = (role: Rol) => {
    if (role)
      setActiveRole(role)
  }

  const handleLogout = () => {
    setIsLoading(true)
    try {
      logout()
    } catch (err) {
      console.error("Error al cerrar sesión:", err)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      {isDeptDialogOpen && <DepartamentoSelectorDialog
        open={isDeptDialogOpen}
        onOpenChange={setIsDeptDialogOpen}
        availableDepartamentos={availableDepartamentos}
        activeDepartamento={activeDepartamento}
        onSelectDepartamento={handleDptoChange}
      />}
      {isRoleDialogOpen && <RoleSelectorDialog
        activeDeptName={activeDepartamento?.departamentoNombre}
        open={isRoleDialogOpen}
        onOpenChange={setIsRoleDialogOpen}
        availableRoles={availableRoles}
        activeRole={activeRole}
        onSelectRole={handleRoleChange}
      />}
      <AboutDialog
        open={isAboutDialogOpen}
        onOpenChange={setIsAboutDialogOpen}
      />

      <div className={cn('flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground', mobile ? 'overflow-y-auto' : 'overflow-hidden')}>
        {/* Header */}
        <div className="shrink-0 p-4 border-b border-blue-200/50">
          <Link href="/" onClick={onNavigate}>
            <div className="flex items-center justify-center">
              <h1 className="text-2xl font-bold italic">Sílabus-</h1>
              <h1 className="text-2xl font-bold">UNS</h1>
              <img src="/uns_pluma_v3.png" alt="Logo UNS" className="h-9 ml-1" />
            </div>
          </Link>
          <p className="text-xs text-sidebar-foreground/60 text-center mt-1">Sistema de gestión de programas</p>
        </div>

        <div className={cn('shrink-0', !mobile && 'max-h-[45dvh] overflow-y-auto')} style={{ msOverflowStyle: 'none', scrollbarWidth: 'none' }}>
          <div className="p-4">
            <h2 className="text-xs font-semibold text-sidebar-foreground/70 uppercase tracking-wide mb-3">
              Departamento
            </h2>
            <button
              type="button"
              aria-label="Seleccionar departamento"
              aria-haspopup="dialog"
              disabled={!availableDepartamentos.length}
              onClick={() => setIsDeptDialogOpen(true)}
              className="w-full p-3 rounded-lg border border-sidebar-border bg-sidebar-accent/10 hover:bg-sidebar-accent/20 transition-colors flex items-center gap-3"
            >
              <Building2 size={22} className="text-sidebar-foreground/70 shrink-0" />
              <div className="flex-1 text-left min-w-0">
                <p className="text-xs text-sidebar-foreground/60">Departamento activo</p>
                <p className="text-sm font-medium text-sidebar-foreground">
                  {mounted
                  ? activeDepartamento?.departamentoNombre || "Seleccionar"
                  : "Seleccionar"}
                </p>
              </div>
              <ChevronRight size={16} className="text-sidebar-foreground/50 shrink-0" />
            </button>
          </div>

          {/* Role Selector */}
          <div className="shrink-0 p-4">
            <h2 className="text-xs font-semibold text-sidebar-foreground/70 uppercase tracking-wide mb-3">
              Rol
            </h2>
            <button
              type="button"
              aria-label="Seleccionar rol"
              aria-haspopup="dialog"
              disabled={!availableRoles.length}
              onClick={() => setIsRoleDialogOpen(true)}
              className="w-full p-3 rounded-lg border border-sidebar-border bg-sidebar-accent/10 hover:bg-sidebar-accent/20 transition-colors flex items-center gap-3"
            >
              <UserRoundCog size={22} className="text-sidebar-foreground/70 shrink-0" />
              <div className="flex-1 text-left min-w-0">
                <p className="text-xs text-sidebar-foreground/60">Rol activo</p>
                <p className="text-sm font-medium text-sidebar-foreground">
                  {mounted
                  ? getRoleLabel(activeRole as Rol) || "Seleccionar"
                  : "Seleccionar"}
                </p>
              </div>
              <ChevronRight size={16} className="text-sidebar-foreground/50 shrink-0" />
            </button>
          </div>
        </div>

        {/* Actions Menu */}
        <div className="shrink-0 px-4 border-t border-blue-200/50">
          <h2 className="text-xs font-semibold text-sidebar-foreground/70 uppercase tracking-wide mb-3 mt-4">
            Recursos
          </h2>
        </div>

        <div className={cn('relative flex-1', mobile ? 'min-h-36 shrink-0' : 'min-h-0')}>
          {/* Contenido que scrollea */}
          {canScrollUp && (
            <div
              className="
                pointer-events-none
                absolute top-0 left-0 right-0
                z-10 h-10
                flex items-start justify-center
                bg-linear-to-b from-sidebar to-transparent
              "
            >
              <ChevronUp
                size={18}
                className="mb-1 text-sidebar-foreground/60 animate-bounce"
              />
            </div>
          )}

          <nav
            ref={resourcesRef}
            aria-label="Recursos"
            className="h-full overflow-y-auto overflow-x-hidden pb-6 space-y-1"
            style={{
              scrollbarWidth: "none",
              msOverflowStyle: "none",
            }}
          >
            {options.map((item) => (
              <Link href={item.href} key={item.href} onClick={onNavigate}
                aria-current={pathname === item.href ? 'page' : undefined}
                className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-sidebar-foreground transition-all hover:bg-sidebar-accent/20 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sidebar-foreground group lg:min-h-0">
                  <span className="text-sidebar-foreground/70 group-hover:text-sidebar-foreground transition-colors">
                    {item.icon}
                  </span>
                  <span className="min-w-0 flex-1 text-left">{item.label}</span>
              </Link>
            ))}
          </nav>

          {canScrollDown && (
            <div
              className="
                pointer-events-none
                absolute bottom-0 left-0 right-0
                h-10
                flex items-end justify-center
                bg-linear-to-t from-sidebar to-transparent
              "
            >
              <ChevronDown
                size={18}
                className="mb-1 text-sidebar-foreground/60 animate-bounce"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-1 border-t border-b border-blue-200/50 shrink-0">
          <Button
            variant="ghost"
            size="default"
            className="w-full justify-start h-auto px-4 py-3 rounded-lg flex items-center gap-4 transition-all text-sidebar-foreground hover:bg-red-500/10 hover:text-red-500 group"
            onClick={handleLogout}
            disabled={isLoading}
          >
            <LogOut size={18} className="shrink-0 transition-transform group-hover:scale-110"/>
            <span className="text-sm font-bold">
              {isLoading ? "Cerrando sesión..." : "Cerrar sesión"}
            </span>
          </Button>
        </div>

        <div className="px-4 py-2 flex justify-between text-center shrink-0">
          <p className="text-[11px] text-sidebar-foreground/50">
            Sílabus-UNS · v{process.env.NEXT_PUBLIC_APP_VERSION}
          </p>

          <button
            type="button"
            onClick={() => setIsAboutDialogOpen(true)}
            className="text-[11px] text-sidebar-foreground/50 hover:text-sidebar-foreground transition-colors"
          >
            Acerca del sistema
          </button>
        </div>
      </div>
    </>
  )
}

/** El contexto y los destinos son los mismos en escritorio y en el menú móvil. */
export function Sidebar() {
  const { activeDepartamento } = useDept()
  const { activeRole } = useRole()
  const mounted = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot)
  const [isMobileOpen, setIsMobileOpen] = useState(false)

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)')
    const closeOnDesktop = () => { if (desktop.matches) setIsMobileOpen(false) }
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  }, [])

  const departamento = mounted ? activeDepartamento?.departamentoNombre ?? 'Seleccionar departamento' : 'Seleccionar departamento'
  const rol = mounted && activeRole ? getRoleLabel(activeRole) : 'Seleccionar rol'

  return <>
    <aside className="fixed inset-y-0 left-0 z-30 hidden h-dvh w-64 border-r border-sidebar-border lg:block" aria-label="Navegación principal">
      <SidebarPanel />
    </aside>
    <Dialog open={isMobileOpen} onOpenChange={setIsMobileOpen}>
      <div className="sticky top-0 z-30 flex h-[var(--mobile-topbar-height)] min-w-0 items-center gap-2 border-b border-sidebar-border bg-sidebar px-3 py-2 text-sidebar-foreground lg:hidden">
        <DialogTrigger asChild>
          <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Abrir menú principal">
            <Menu size={22} />
          </Button>
        </DialogTrigger>
        <Link href="/" className="shrink-0 text-sm font-bold" aria-label="Sílabus, ir a Inicio">Sílabus</Link>
        <div role="group" aria-label="Contexto activo"
          className="ml-auto min-w-0 flex-1 px-2 text-right">
          <span className="min-w-0 max-w-80">
            <span className="block truncate text-xs font-medium" title={departamento}>{departamento}</span>
            <span className="block truncate text-xs text-sidebar-foreground/70" title={rol}>{rol}</span>
          </span>
        </div>
      </div>
      <DialogContent
        className="inset-y-0 left-0 flex h-dvh max-h-dvh w-[min(20rem,calc(100vw-2rem))] max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-y-0 border-l-0 bg-sidebar p-0 text-sidebar-foreground data-[state=open]:animate-none data-[state=closed]:animate-none sm:rounded-none sm:p-0">
        <DialogTitle className="sr-only">Menú principal</DialogTitle>
        <DialogDescription className="sr-only">Accedé a los recursos disponibles para tu departamento y rol activos.</DialogDescription>
        <SidebarPanel mobile onNavigate={() => setIsMobileOpen(false)} />
      </DialogContent>
    </Dialog>
  </>
}
