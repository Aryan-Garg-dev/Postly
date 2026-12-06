import { Suspense } from "react";
import Navbar from "@/components/web/navbar";
import Footer from "@/components/web/footer";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      {/* The navbar reads the pathname, which is request-time data on dynamic routes. */}
      <Suspense fallback={<div className="h-16" />}>
        <Navbar />
      </Suspense>
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
