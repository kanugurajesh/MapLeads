import type { ReactNode } from "react";
import { MotionProvider } from "@/components/MotionProvider";
import { Nav } from "@/components/Nav";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <MotionProvider>
      <div className="min-h-screen lg:flex">
        <Nav />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </MotionProvider>
  );
}
