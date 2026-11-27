import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Masuk — Our Little Universe",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="font-hand text-2xl text-dusty-rose">Our Little Universe</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-deep-burgundy">
            Masuk ke ruang kita
          </h1>
          <p className="mt-2 font-sans text-sm text-midnight-ink/70">
            Ruang ini privat. Hanya kamu dan pasanganmu yang bisa masuk.
          </p>
        </div>

        <div className="rounded-2xl border border-deep-burgundy/10 bg-white/60 p-6 shadow-sm backdrop-blur">
          <LoginForm />
        </div>

        <p className="mt-6 text-center font-sans text-xs text-midnight-ink/50">
          Belum punya akun?{" "}
          <a
            href="/register"
            className="font-medium text-deep-burgundy underline decoration-dusty-rose/40 underline-offset-2 hover:decoration-dusty-rose"
          >
            Daftar sekarang
          </a>
        </p>
      </div>
    </main>
  );
}
