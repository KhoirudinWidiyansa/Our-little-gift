"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { AuthError, register } from "@/services/auth";

export function SignupForm() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (displayName.trim().length < 2) {
      setError("Nama panggilan minimal 2 karakter.");
      return;
    }
    if (password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak sama.");
      return;
    }

    setIsSubmitting(true);
    try {
      // Daftar; bila langsung dapat sesi, masuk juga.
      await register({ displayName, email, password });
      // Bila belum (email verifikasi aktif), coba masuk supaya pesan jelas.
      try {
        await signIn({ email, password });
      } catch {
        // Tanpa sesi: tetap di halaman ini, arahkan ke login dengan pesan.
        router.replace("/login");
        return;
      }
      router.replace("/pairing");
    } catch (caught) {
      setError(
        caught instanceof AuthError
          ? caught.message
          : "Tidak dapat mendaftar saat ini. Coba lagi.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <label
          htmlFor="displayName"
          className="block font-sans text-sm font-medium text-deep-burgundy"
        >
          Nama panggilan
        </label>
        <input
          id="displayName"
          name="displayName"
          type="text"
          autoComplete="nickname"
          required
          minLength={2}
          maxLength={40}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          className="w-full rounded-xl border border-deep-burgundy/20 bg-white/70 px-4 py-3 font-sans text-midnight-ink outline-none transition focus:border-dusty-rose focus:ring-2 focus:ring-dusty-rose/30"
          placeholder="Nama yang dipanggil pasanganmu"
        />
      </div>

      <div className="space-y-2">
        <label
          htmlFor="email"
          className="block font-sans text-sm font-medium text-deep-burgundy"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="w-full rounded-xl border border-deep-burgundy/20 bg-white/70 px-4 py-3 font-sans text-midnight-ink outline-none transition focus:border-dusty-rose focus:ring-2 focus:ring-dusty-rose/30"
          placeholder="nama@contoh.dev"
        />
      </div>

      <div className="space-y-2">
        <label
          htmlFor="password"
          className="block font-sans text-sm font-medium text-deep-burgundy"
        >
          Kata sandi
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="w-full rounded-xl border border-deep-burgundy/20 bg-white/70 px-4 py-3 font-sans text-midnight-ink outline-none transition focus:border-dusty-rose focus:ring-2 focus:ring-dusty-rose/30"
          placeholder="Minimal 8 karakter"
        />
      </div>

      <div className="space-y-2">
        <label
          htmlFor="confirmPassword"
          className="block font-sans text-sm font-medium text-deep-burgundy"
        >
          Konfirmasi kata sandi
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          className="w-full rounded-xl border border-deep-burgundy/20 bg-white/70 px-4 py-3 font-sans text-midnight-ink outline-none transition focus:border-dusty-rose focus:ring-2 focus:ring-dusty-rose/30"
          placeholder="Ulangi kata sandi"
        />
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-dusty-rose/40 bg-blush-pink/40 px-3 py-2 font-sans text-sm text-deep-burgundy"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-xl bg-dusty-rose px-4 py-3 font-sans font-medium text-cosmic-cream transition hover:bg-deep-burgundy disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? "Mendaftarkan…" : "Buat akun"}
      </button>
    </form>
  );
}
