
import Header from "@/components/header";
import { Sidebar } from '@/components/sidebar';
import { validateRequest } from "@/lib/auth/validate";
import { cn } from "@/lib/utils";
import { QonsolChat } from "@/components/qonsol-chat";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = await validateRequest();

  return (
    <div 
      className="grid min-h-screen w-full md:grid-cols-[var(--sidebar-width)_1fr] transition-[grid-template-columns] duration-300 ease-in-out"
    >
      <Sidebar user={user} />
      <div className="flex flex-col">
        <Header />
        <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6 bg-muted/20 dark:bg-muted/40">
          {children}
        </main>
      </div>
      <QonsolChat />
    </div>
  );
}
