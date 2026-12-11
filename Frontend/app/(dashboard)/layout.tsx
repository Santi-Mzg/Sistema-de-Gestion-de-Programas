// app/(dashboard)/layout.tsx
import { Header } from "@/components/nav/header"
import { Sidebar } from "@/components/nav/sidebar"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <Sidebar />
      <div className="flex min-w-0 flex-col lg:ml-64">
        
        <Header />
        <main className="relative min-w-0 flex-1 p-3 sm:p-5 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
