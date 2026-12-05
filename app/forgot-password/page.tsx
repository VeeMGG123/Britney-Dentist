
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const supabase = createClient();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const normalizedEmail = email.trim().toLowerCase();

    const { error } = await supabase.auth.resetPasswordForEmail(
      normalizedEmail
    );

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    router.push(
      `/reset-password?email=${encodeURIComponent(normalizedEmail)}`
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#0b1220] px-5 py-12">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#121e30] p-7 shadow-2xl sm:p-9">
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="text-sm font-bold tracking-[0.25em] text-cyan-400"
          >
            DR. BRITNEY.
          </Link>

          <h1 className="mt-5 text-3xl font-bold text-white">
            Forgot Password?
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-400">
            Enter your email address and we'll send you a verification code
            to reset your password.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Email Address
            </label>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
              autoComplete="email"
              className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-white outline-none focus:border-cyan-400"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-cyan-400 py-3.5 font-bold text-[#0b1220] transition hover:bg-cyan-300 disabled:opacity-60"
          >
            {loading ? "Sending..." : "SEND VERIFICATION CODE"}
          </button>
        </form>

        <p className="mt-7 text-center text-sm text-slate-400">
          Remember your password?{" "}
          <Link
            href="/log-in"
            className="font-semibold text-cyan-400 hover:underline"
          >
            Log In
          </Link>
        </p>
      </div>
    </main>
  );
}
