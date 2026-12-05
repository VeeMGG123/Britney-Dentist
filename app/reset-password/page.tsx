
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const supabase = createClient();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [verified, setVerified] = useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const emailFromUrl = params.get("email") || "";

    setEmail(emailFromUrl);
    setLoading(false);
  }, []);

  async function handleVerifyOtp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!email) {
      setError("Email address is missing. Please request a new code.");
      return;
    }

    if (!otp.trim()) {
      setError("Please enter the verification code.");
      return;
    }

    setVerifying(true);

    const { error: verifyError } = await supabase.auth.verifyOtp({
      email,
      token: otp.trim(),
      type: "recovery",
    });

    if (verifyError) {
      setError("Invalid or expired code. Please check the code and try again.");
      setVerifying(false);
      return;
    }

    setVerified(true);
    setError("");
    setVerifying(false);
  }

  async function handleUpdatePassword(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);

    const { error: updateError } = await supabase.auth.updateUser({
      password,
    });

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    setSuccess("Your password has been updated successfully.");

    await supabase.auth.signOut();

    setTimeout(() => {
      router.replace("/log-in");
    }, 1800);
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#0b1220] text-white">
        Loading...
      </main>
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
            Reset Password
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-400">
            {verified
              ? "Your email has been verified. Choose a new password."
              : "Enter the verification code sent to your email address."}
          </p>
        </div>

        {!verified ? (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Email Address
              </label>

              <input
                type="email"
                value={email}
                readOnly
                className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-slate-400 outline-none"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Verification Code
              </label>

              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))
                }
                placeholder="Enter the code from your email"
                required
                className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-center text-xl tracking-[0.35em] text-white outline-none focus:border-cyan-400"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={verifying || !email}
              className="w-full rounded-xl bg-cyan-400 py-3.5 font-bold text-[#0b1220] transition hover:bg-cyan-300 disabled:opacity-60"
            >
              {verifying ? "Verifying..." : "VERIFY CODE"}
            </button>

            <p className="text-center text-sm text-slate-400">
              Didn't receive a code?{" "}
              <Link
                href="/forgot-password"
                className="font-semibold text-cyan-400 hover:underline"
              >
                Request a new one
              </Link>
            </p>
          </form>
        ) : (
          <form onSubmit={handleUpdatePassword} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm text-slate-300">
                New Password
              </label>

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                minLength={8}
                required
                autoComplete="new-password"
                className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Confirm New Password
              </label>

              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Enter password again"
                minLength={8}
                required
                autoComplete="new-password"
                className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-white outline-none focus:border-cyan-400"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-400">
                {error}
              </p>
            )}

            {success && (
              <p className="rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-400">
                {success}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-cyan-400 py-3.5 font-bold text-[#0b1220] transition hover:bg-cyan-300 disabled:opacity-60"
            >
              {saving ? "Updating..." : "UPDATE PASSWORD"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [validSession, setValidSession] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function checkSession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      setValidSession(!!session);
      setLoading(false);
    }

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        setValidSession(true);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);

    const { error: updateError } = await supabase.auth.updateUser({
      password,
    });

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    setSuccess("Your password has been updated successfully.");

    await supabase.auth.signOut();

    setTimeout(() => {
      router.replace("/log-in");
    }, 1800);
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#0b1220] text-white">
        Checking reset link...
      </main>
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
            Reset Password
          </h1>

          <p className="mt-3 text-sm text-slate-400">
            Choose a new password for your account.
          </p>
        </div>

        {!validSession ? (
          <div className="space-y-5 text-center">
            <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-400">
              This reset link is invalid or expired. Please request a new one.
            </p>

            <Link
              href="/forgot-password"
              className="block w-full rounded-xl bg-cyan-400 py-3.5 font-bold text-[#0b1220] hover:bg-cyan-300"
            >
              REQUEST NEW LINK
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm text-slate-300">
                New Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                minLength={8}
                required
                className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Enter password again"
                minLength={8}
                required
                className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-white outline-none focus:border-cyan-400"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-400">
                {error}
              </p>
            )}

            {success && (
              <p className="rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-400">
                {success}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-cyan-400 py-3.5 font-bold text-[#0b1220] transition hover:bg-cyan-300 disabled:opacity-60"
            >
              {saving ? "Updating..." : "UPDATE PASSWORD"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
