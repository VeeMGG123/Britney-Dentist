"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Stethoscope,
  ShieldCheck,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Activity,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<"login" | "forgot">("login");

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const supabase = createClient();

      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

      if (loginError) {
        throw new Error(
          loginError.message === "Invalid login credentials"
            ? "Invalid email or password."
            : loginError.message
        );
      }

      if (!data.user) {
        throw new Error("Login failed. Please try again.");
      }

      const { data: admin, error: adminError } = await supabase
        .from("admins")
        .select("user_id")
        .eq("user_id", data.user.id)
        .maybeSingle();

      if (adminError) {
        await supabase.auth.signOut();
        throw new Error("Could not verify administrator access. Please try again.");
      }

      if (!admin) {
        await supabase.auth.signOut();
        throw new Error("You are not authorized as an admin.");
      }

      // A normal email/password login already created the Supabase session.
      // Navigate directly to the dashboard; do not send it through the OAuth callback.
      window.location.href = "/admin";
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
      setLoading(false);
    }
  };

  const handleForgotPassword = async (
    e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError("Please enter your admin email first.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      // Supabase sends the recovery token using the Reset Password email template.
      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(normalizedEmail);

      if (resetError) throw resetError;

      router.push(
        `/admin/reset-password?email=${encodeURIComponent(normalizedEmail)}`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not send the reset code."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0b1220] px-4 py-10 text-white">
      {/* Background Effects */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-cyan-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-32 h-96 w-96 rounded-full bg-blue-600/10 blur-[120px]" />

      <div className="relative z-10 w-full max-w-[460px]">
        {/* Brand */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 shadow-lg shadow-cyan-500/20">
            <Stethoscope size={31} className="text-white" />
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            DR. <span className="text-cyan-400">BRITNEY</span>
          </h1>

          <p className="mt-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
            Dental Clinic
          </p>
        </div>

        {/* Login Card */}
        <div className="overflow-hidden rounded-3xl border border-slate-700/70 bg-[#121e30]/95 shadow-2xl shadow-black/30 backdrop-blur-xl">
          {/* Card Header */}
          <div className="border-b border-slate-700/60 bg-[#17253a]/70 px-7 py-7 sm:px-9">
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                {mode === "login" ? (
                  <ShieldCheck size={19} />
                ) : (
                  <KeyRound size={19} />
                )}
              </div>

              <span className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-400">
                {mode === "login" ? "Secure Access" : "Account Recovery"}
              </span>
            </div>

            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {mode === "login" ? "Welcome Back" : "Reset Password"}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-400">
              {mode === "login"
                ? "Sign in to access your clinic administration dashboard."
                : "Enter your admin email to receive a password reset code."}
            </p>
          </div>

          {/* Forms */}
          <div className="px-7 py-8 sm:px-9">
            {mode === "login" ? (
              <form onSubmit={handleLogin} className="space-y-5">
                {/* Email */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-300">
                    Email Address
                  </label>

                  <div className="relative">
                    <Mail
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                    />

                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="email"
                      placeholder="admin@example.com"
                      className="w-full rounded-xl border border-slate-700 bg-[#0b1627] py-3.5 pl-12 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/10"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-300">
                    Password
                  </label>

                  <div className="relative">
                    <LockKeyhole
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                    />

                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-slate-700 bg-[#0b1627] py-3.5 pl-12 pr-12 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/10"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-cyan-400"
                    >
                      {showPassword ? (
                        <EyeOff size={18} />
                      ) : (
                        <Eye size={18} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Forgot Password */}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setError("");
                      setSuccess("");
                    }}
                    className="text-sm font-medium text-cyan-400 transition hover:text-cyan-300"
                  >
                    Forgot Password?
                  </button>
                </div>

                {/* Error */}
                {error && (
                  <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm leading-6 text-red-400">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    {error}
                  </div>
                )}

                {/* Submit */}
                <button
                  type="submit"
                  disabled={loading}
                  className="group flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-4 font-bold text-[#07111e] shadow-lg shadow-cyan-500/10 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={18} className="animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      Sign In to Dashboard
                      <ArrowRight
                        size={18}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleForgotPassword} className="space-y-5">
                <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4">
                  <div className="flex gap-3">
                    <Mail size={20} className="mt-0.5 shrink-0 text-cyan-400" />
                    <p className="text-sm leading-6 text-slate-400">
                      Enter your admin email address. We will send you a
                      verification code to create a new password.
                    </p>
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-300">
                    Admin Email
                  </label>

                  <div className="relative">
                    <Mail
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                    />

                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="email"
                      placeholder="admin@example.com"
                      className="w-full rounded-xl border border-slate-700 bg-[#0b1627] py-3.5 pl-12 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/10"
                    />
                  </div>
                </div>

                {/* Error */}
                {error && (
                  <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm leading-6 text-red-400">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    {error}
                  </div>
                )}

                {/* Success */}
                {success && (
                  <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm leading-6 text-emerald-400">
                    <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-4 font-bold text-[#07111e] shadow-lg shadow-cyan-500/10 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={18} className="animate-spin" />
                      Sending Code...
                    </>
                  ) : (
                    <>
                      <Mail size={18} />
                      Send Verification Code
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError("");
                    setSuccess("");
                  }}
                  className="w-full rounded-xl border border-slate-700 py-3 text-sm font-semibold text-slate-400 transition hover:border-cyan-500/40 hover:text-cyan-400"
                >
                  Back to Sign In
                </button>
              </form>
            )}
          </div>

          {/* Card Footer */}
          <div className="border-t border-slate-700/60 bg-[#101a2a] px-7 py-5 sm:px-9">
            <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
              <ShieldCheck size={15} className="text-emerald-400" />
              Secure Administrator Access
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-7 flex flex-col items-center gap-3 text-center">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-600">
            <Activity size={13} className="text-cyan-500" />
            DR. BRITNEY DENTAL CLINIC
          </div>

          <p className="text-xs text-slate-600">
            © 2026 All rights reserved.
          </p>
        </div>
      </div>
    </main>
  );
}
