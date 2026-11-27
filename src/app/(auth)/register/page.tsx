import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Daftar — Our Little Universe",
};

export default function RegisterPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="font-hand text-2xl text-dusty-rose">Our Little Universe</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-deep-burgundy">
            Buat akunmu
          </h1>
          <p className="mt-2 font-sans text-sm text-midnight-ink/70">
            Satu akun untuk satu orang. Ruang hubungan menampung tepat dua
            orang.
          </p>
        </div>

        <div className="rounded-2xl border border-deep-burgundy/10 bg-white/60 p-6 shadow-sm backdrop-blur">
          <SignupForm />
        </div>

        <p className="mt-6 text-center font-sans text-xs text-midnight-ink/50">
          Sudah punya akun?{" "}
          <a
            href="/login"
            className="font-medium text-deep-burgundy underline decoration-dusty-rose/40 underline-offset-2 hover:decoration-dusty-rose"
          >
            Masuk di sini
          </a>
        </p>
      </div>
    </main>
  );
}
