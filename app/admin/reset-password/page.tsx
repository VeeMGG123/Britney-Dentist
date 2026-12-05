"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  LockKeyhole,
  ShieldCheck,
  Eye,
  EyeOff,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Stethoscope,
  Mail,
  KeyRound,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

function AdminResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = (searchParams.get("email") || "").trim().toLowerCase();

  const [otp, setOtp] = useState("");
  const [verified, setVerified] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const inputClass =
    "w-full rounded-xl border border-slate-700 bg-[#0b1220] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/10";

  const handleVerifyCode = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!email) {
      setError("The email address is missing. Please request a new reset code.");
      return;
    }

    const token = otp.trim();
    if (!token) {
      setError("Please enter the verification code from your email.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token,
        type: "recovery",
      });

      if (verifyError) throw verifyError;
      if (!data.user) {
        throw new Error("The verification code could not be confirmed. Please request a new one.");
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
        throw new Error("This account is not authorized as an admin.");
      }

      setVerified(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "The verification code is invalid or expired."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: FormEvent<HTMLFormElement>) => {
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

    setLoading(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Your verification session has expired. Please request a new reset code.");
      }

      const { data: admin, error: adminError } = await supabase
        .from("admins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (adminError || !admin) {
        await supabase.auth.signOut();
        throw new Error("This account is not authorized as an admin.");
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) throw updateError;

      setSuccess("Your password has been updated successfully.");
      await supabase.auth.signOut();

      window.setTimeout(() => {
        router.replace("/admin/login");
      }, 1800);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update your password."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0b1220] px-4 py-10 text-white">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-cyan-500/5 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-blue-500/5 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-500/20 bg-cyan-500/10 text-cyan-400 shadow-lg shadow-cyan-500/5">
            <Stethoscope size={30} />
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-400">
            Dental Clinic Administration
          </p>

          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
            DR. BRITNEY
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Secure Admin Account Recovery
          </p>
        </div>

        <div className="rounded-3xl border border-slate-700/70 bg-[#121e30] p-7 shadow-2xl shadow-black/20 sm:p-9">
          <div className="mb-7 flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/10 text-cyan-400">
              {verified ? <LockKeyhole size={22} /> : <KeyRound size={22} />}
            </div>

            <div>
              <h2 className="text-xl font-bold">
                {verified ? "Create New Password" : "Verify Reset Code"}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                {verified
                  ? "Enter a new password for your admin account."
                  : "Enter the verification code sent to your email."}
              </p>
            </div>
          </div>

          {!email && (
            <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm leading-6 text-red-400">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <p>Email address is missing. Return to admin login and request a new reset code.</p>
            </div>
          )}

          {!verified ? (
            <form onSubmit={handleVerifyCode} className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  Admin Email
                </label>
                <div className="relative">
                  <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="email"
                    value={email}
                    readOnly
                    className={`${inputClass} pl-12 opacity-80`}
                    placeholder="admin@example.com"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  Verification Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))}
                  required
                  className={inputClass}
                  placeholder="Enter the code from your email"
                />
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-slate-700/60 bg-[#0b1220]/70 p-3">
                <ShieldCheck size={17} className="mt-0.5 shrink-0 text-cyan-400" />
                <p className="text-xs leading-5 text-slate-400">
                  Your account will be checked against the administrators list before you can change its password.
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm leading-6 text-red-400">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !email}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-3.5 text-sm font-bold text-[#07111f] shadow-lg shadow-cyan-500/10 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <RefreshCw size={18} className="animate-spin" />
                    Verifying Code...
                  </>
                ) : (
                  <>
                    <ShieldCheck size={18} />
                    Verify Code
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className={`${inputClass} pr-12`}
                    placeholder="At least 8 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-cyan-400"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className={`${inputClass} pr-12`}
                    placeholder="Enter your password again"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-cyan-400"
                    aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-slate-700/60 bg-[#0b1220]/70 p-3">
                <ShieldCheck size={17} className="mt-0.5 shrink-0 text-cyan-400" />
                <p className="text-xs leading-5 text-slate-400">
                  Choose a strong password with at least 8 characters to help protect your admin account.
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm leading-6 text-red-400">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              {success && (
                <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm leading-6 text-emerald-400">
                  <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold">{success}</p>
                    <p className="mt-1 text-xs text-emerald-400/80">
                      Redirecting you to the admin login page...
                    </p>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !!success}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-3.5 text-sm font-bold text-[#07111f] shadow-lg shadow-cyan-500/10 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <RefreshCw size={18} className="animate-spin" />
                    Updating Password...
                  </>
                ) : (
                  <>
                    <LockKeyhole size={18} />
                    Update Password
                  </>
                )}
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={() => router.push("/admin/login")}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#172438] px-4 py-3 text-sm font-semibold text-slate-300 transition hover:border-cyan-500/40 hover:text-cyan-400"
          >
            <ArrowLeft size={16} />
            Back to Sign In
          </button>
        </div>

        <div className="mt-7 text-center">
          <div className="mb-4 flex items-center justify-center gap-2 text-xs text-slate-500">
            <ShieldCheck size={14} className="text-cyan-500" />
            Secure Admin Password Recovery
          </div>
          <p className="text-[11px] tracking-wider text-slate-600">
            © 2026 DR. BRITNEY DENTAL CLINIC
          </p>
        </div>
      </div>
    </main>
  );
}

export default function AdminResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#0b1220] text-white">
          Loading...
        </main>
      }
    >
      <AdminResetPasswordForm />
    </Suspense>
  );
}
