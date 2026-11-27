"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { AuthError } from "@/services/auth";

export function LoginForm() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await signIn({ email, password });
      router.replace("/");
    } catch (caught) {
      setError(
        caught instanceof AuthError
          ? caught.message
          : "Tidak dapat masuk saat ini. Coba lagi.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="w-full rounded-xl border border-deep-burgundy/20 bg-white/70 px-4 py-3 font-sans text-midnight-ink outline-none transition focus:border-dusty-rose focus:ring-2 focus:ring-dusty-rose/30"
          placeholder="••••••••"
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
        {isSubmitting ? "Memeriksa…" : "Masuk"}
      </button>
    </form>
  );
}
