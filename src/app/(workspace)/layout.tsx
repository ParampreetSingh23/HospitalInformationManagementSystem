import { LogOut } from "lucide-react";
import { signOut } from "@/auth";
import { requireUser } from "@/lib/access";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { QueryProvider } from "@/components/query-provider";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await requireUser();
  async function logout() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }
  return (
    <QueryProvider key={actor.id}>
      <header className="border-b border-line">
        <div className="mx-auto flex min-h-18 max-w-[1344px] items-center justify-between gap-1 px-4 sm:px-8">
          <Brand />
          <form action={logout}>
            <Button
              variant="outline"
              className="px-3 py-2 sm:px-5"
              type="submit"
            >
              <LogOut size={16} />
              Sign out
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-[1344px] px-4 py-10 sm:px-8">
        {children}
      </main>
    </QueryProvider>
  );
}
