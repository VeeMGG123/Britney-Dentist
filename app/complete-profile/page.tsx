
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function CompleteProfilePage() {
  const router = useRouter();
  const supabase = createClient();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [next, setNext] = useState("/#booking");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadProfile() {
      const params = new URLSearchParams(window.location.search);
      const requestedNext = params.get("next");

      if (
        requestedNext?.startsWith("/") &&
        !requestedNext.startsWith("//")
      ) {
        setNext(requestedNext);
      }

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/log-in");
        return;
      }

      const { data: profile } = await supabase
        .from("users")
        .select("full_name, phone, age")
        .eq("id", user.id)
        .maybeSingle();

      const provider =
        user.app_metadata?.provider ||
        user.app_metadata?.providers?.[0] ||
        "email";

      // Google users must enter their details manually.
      if (provider !== "google") {
        setFullName(
          profile?.full_name || user.user_metadata?.full_name || ""
        );
        setPhone(profile?.phone || user.user_metadata?.phone || "");
        setAge(
          profile?.age?.toString() ||
            user.user_metadata?.age?.toString() ||
            ""
        );
      } else {
        setFullName(profile?.full_name || "");
        setPhone(profile?.phone || "");
        setAge(profile?.age?.toString() || "");
      }

      setLoading(false);
    }

    loadProfile();
  }, [router]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const numericAge = Number(age);

    if (!cleanName || !cleanPhone || !age) {
      setError("Please complete all fields.");
      return;
    }

    if (!Number.isInteger(numericAge) || numericAge < 1 || numericAge > 120) {
      setError("Please enter a valid age.");
      return;
    }

    setSaving(true);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setSaving(false);
      router.replace("/log-in");
      return;
    }

    const provider =
      user.app_metadata?.provider ||
      user.app_metadata?.providers?.[0] ||
      "email";

    const { error: saveError } = await supabase.from("users").upsert(
      {
        id: user.id,
        full_name: cleanName,
        phone: cleanPhone,
        age: numericAge,
        email: user.email || "",
        auth_provider: provider,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    if (saveError) {
      setError(saveError.message);
      setSaving(false);
      return;
    }

    router.replace(next);
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#0b1220] text-white">
        Loading your profile...
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#0b1220] px-5 py-12">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#121e30] p-7 shadow-2xl sm:p-9">
        <div className="mb-8 text-center">
          <p className="text-sm font-bold tracking-[0.25em] text-cyan-400">
            DR. BRITNEY.
          </p>

          <h1 className="mt-5 text-3xl font-bold text-white">
            Complete Your Profile
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-400">
            Please enter your personal details before booking an appointment.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your full name"
              required
              className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-white outline-none transition focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter your phone number"
              required
              className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-white outline-none transition focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Age
            </label>
            <input
              type="number"
              min="1"
              max="120"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="Enter your age"
              required
              className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-white outline-none transition focus:border-cyan-400"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-cyan-400 py-3.5 font-bold text-[#0b1220] transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : "SAVE AND CONTINUE"}
          </button>
        </form>
      </div>
    </main>
  );
}
