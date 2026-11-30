
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Clock3,
  RefreshCw,
  CalendarDays,
  CheckCircle2,
  XCircle,
  Save,
  Stethoscope,
  AlertCircle,
  ShieldCheck,
  Timer,
  Sunrise,
  Sunset,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import AdminSidebar from "@/app/admin/components/adminsidebar";

type WorkingHour = {
  id: number;
  day_of_week: number;
  day_name: string;
  is_open: boolean;
  start_time: string;
  end_time: string;
  slot_duration: number;
};

export default function WorkingHoursPage() {
  const router = useRouter();
  const supabase = createClient();

  const [workingHours, setWorkingHours] = useState<WorkingHour[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    checkAdmin();
  }, []);

  async function checkAdmin() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/admin/login");
      return;
    }

    const { data: admin, error } = await supabase
      .from("admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error || !admin) {
      router.replace("/admin/login");
      return;
    }

    await loadWorkingHours();
  }

  async function loadWorkingHours() {
    setLoading(true);
    setErrorMessage("");
    setMessage("");

    const { data, error } = await supabase
      .from("working_hours")
      .select(`
        id,
        day_of_week,
        day_name,
        is_open,
        start_time,
        end_time,
        slot_duration
      `)
      .order("day_of_week", { ascending: true });

    if (error) {
      console.error("Error loading working hours:", error);
      setErrorMessage("Failed to load working hours.");
      setWorkingHours([]);
    } else {
      setWorkingHours((data || []) as WorkingHour[]);
    }

    setLoading(false);
  }

  function updateLocal(
    id: number,
    field: keyof WorkingHour,
    value: string | boolean | number
  ) {
    setWorkingHours((current) =>
      current.map((day) =>
        day.id === id
          ? {
              ...day,
              [field]: value,
            }
          : day
      )
    );

    setMessage("");
    setErrorMessage("");
  }

  async function saveDay(day: WorkingHour) {
    setMessage("");
    setErrorMessage("");

    if (day.is_open) {
      if (!day.start_time || !day.end_time) {
        setErrorMessage(
          `Please set opening and closing times for ${day.day_name}.`
        );
        return;
      }

      if (day.start_time >= day.end_time) {
        setErrorMessage(
          `Closing time must be later than opening time for ${day.day_name}.`
        );
        return;
      }

      if (day.slot_duration <= 0) {
        setErrorMessage("Slot duration must be greater than zero.");
        return;
      }
    }

    setSaving(day.id);

    const { error } = await supabase
      .from("working_hours")
      .update({
        is_open: day.is_open,
        start_time: day.start_time,
        end_time: day.end_time,
        slot_duration: day.slot_duration,
      })
      .eq("id", day.id);

    if (error) {
      console.error("Error saving working hours:", error);
      setErrorMessage(
        `Failed to save ${day.day_name}. Please try again.`
      );
    } else {
      setMessage(`${day.day_name} working hours saved successfully.`);
    }

    setSaving(null);
  }

  const openDays = workingHours.filter((day) => day.is_open).length;
  const closedDays = workingHours.length - openDays;

  return (
    <div className="min-h-screen bg-[#0b1220] text-white">
      <AdminSidebar />

      <main className="ml-64 min-h-screen p-6 sm:p-8 lg:p-10">

        {/* Header */}
        <div className="mb-8 flex flex-col justify-between gap-5 border-b border-slate-700/70 pb-8 xl:flex-row xl:items-center">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">
              <Clock3 size={16} />
              Clinic Settings
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Working Hours
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
              Manage clinic working days, opening hours and appointment
              slot duration.
            </p>
          </div>

          <button
            onClick={loadWorkingHours}
            disabled={loading}
            className="flex items-center justify-center gap-2 self-start rounded-xl border border-slate-700 bg-[#172438] px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-cyan-500/50 hover:bg-[#1c3049] disabled:cursor-not-allowed disabled:opacity-50 xl:self-auto"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {/* Statistics */}
        <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-3">

          <div className="group rounded-2xl border border-cyan-500/20 bg-[#172438] p-6 transition hover:border-cyan-500/40">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">
                Total Days
              </p>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                <CalendarDays size={21} />
              </div>
            </div>

            <p className="mt-4 text-3xl font-extrabold">
              {workingHours.length}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Configured clinic days
            </p>
          </div>

          <div className="group rounded-2xl border border-emerald-500/20 bg-[#172438] p-6 transition hover:border-emerald-500/40">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">
                Open Days
              </p>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
                <CheckCircle2 size={21} />
              </div>
            </div>

            <p className="mt-4 text-3xl font-extrabold">
              {openDays}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Days accepting appointments
            </p>
          </div>

          <div className="group rounded-2xl border border-red-500/20 bg-[#172438] p-6 transition hover:border-red-500/40">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">
                Closed Days
              </p>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/10 text-red-400">
                <XCircle size={21} />
              </div>
            </div>

            <p className="mt-4 text-3xl font-extrabold">
              {closedDays}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Days unavailable for booking
            </p>
          </div>
        </div>

        {/* Messages */}
        {errorMessage && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-5 py-4 text-sm text-red-400">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <p>{errorMessage}</p>
          </div>
        )}

        {message && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-5 py-4 text-sm text-emerald-400">
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
            <p>{message}</p>
          </div>
        )}

        {/* Working Hours */}
        <div className="overflow-hidden rounded-2xl border border-slate-700/70 bg-[#121e30] shadow-xl shadow-black/10">

          <div className="flex flex-col justify-between gap-3 border-b border-slate-700/70 px-6 py-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400">
                  <Clock3 size={18} />
                </div>

                <h2 className="text-lg font-bold">
                  Weekly Schedule
                </h2>
              </div>

              <p className="mt-2 text-xs text-slate-500">
                Configure each day separately and save your changes.
              </p>
            </div>

            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-400">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
              {workingHours.length} Days Configured
            </span>
          </div>

          {/* Loading */}
          {loading ? (
            <div className="flex min-h-[350px] flex-col items-center justify-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/20 bg-cyan-500/10">
                <RefreshCw
                  size={27}
                  className="animate-spin text-cyan-400"
                />
              </div>

              <p className="mt-5 text-sm font-semibold text-slate-300">
                Loading working hours...
              </p>

              <p className="mt-2 text-xs text-slate-500">
                Please wait while we fetch your schedule.
              </p>
            </div>

          ) : workingHours.length === 0 ? (

            /* Empty State */
            <div className="flex min-h-[350px] flex-col items-center justify-center px-6 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-cyan-500/20 bg-cyan-500/10 text-cyan-400">
                <Clock3 size={34} />
              </div>

              <h3 className="mt-6 text-xl font-bold">
                No Working Hours Found
              </h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">
                Working hours have not been configured yet.
                Please check your database records.
              </p>

              <button
                onClick={loadWorkingHours}
                className="mt-6 flex items-center gap-2 rounded-xl border border-slate-700 bg-[#172438] px-5 py-3 text-sm font-semibold text-cyan-400 transition hover:border-cyan-500/40"
              >
                <RefreshCw size={16} />
                Check Again
              </button>
            </div>

          ) : (

            /* Schedule List */
            <div className="divide-y divide-slate-700/50">
              {workingHours.map((day) => (
                <div
                  key={day.id}
                  className="p-6 transition hover:bg-[#172438]/30 sm:p-7"
                >
                  <div className="flex flex-col gap-6">

                    {/* Day Header */}
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                          <CalendarDays size={21} />
                        </div>

                        <div>
                          <h3 className="text-lg font-bold text-white">
                            {day.day_name}
                          </h3>

                          <p className="mt-1 text-xs text-slate-500">
                            Weekly schedule
                          </p>
                        </div>
                      </div>

                      {/* Open / Closed */}
                      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-700 bg-[#0b1220] px-4 py-3">
                        <input
                          type="checkbox"
                          checked={day.is_open}
                          onChange={(e) =>
                            updateLocal(
                              day.id,
                              "is_open",
                              e.target.checked
                            )
                          }
                          className="h-4 w-4 cursor-pointer accent-cyan-500"
                        />

                        <span
                          className={`text-sm font-semibold ${
                            day.is_open
                              ? "text-emerald-400"
                              : "text-slate-400"
                          }`}
                        >
                          {day.is_open ? "Open" : "Closed"}
                        </span>

                        <span
                          className={`h-2 w-2 rounded-full ${
                            day.is_open
                              ? "bg-emerald-400"
                              : "bg-slate-500"
                          }`}
                        />
                      </label>
                    </div>

                    {/* Day Settings */}
                    <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 ${
                      !day.is_open ? "opacity-50" : ""
                    }`}>

                      {/* Start */}
                      <div>
                        <label className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                          <Sunrise size={14} className="text-cyan-400" />
                          Opening Time
                        </label>

                        <input
                          type="time"
                          value={day.start_time?.slice(0, 5) || ""}
                          disabled={!day.is_open}
                          onChange={(e) =>
                            updateLocal(
                              day.id,
                              "start_time",
                              e.target.value
                            )
                          }
                          className="w-full rounded-xl border border-slate-700 bg-[#0b1220] px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/10 disabled:cursor-not-allowed disabled:text-slate-500"
                        />
                      </div>

                      {/* End */}
                      <div>
                        <label className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                          <Sunset size={14} className="text-cyan-400" />
                          Closing Time
                        </label>

                        <input
                          type="time"
                          value={day.end_time?.slice(0, 5) || ""}
                          disabled={!day.is_open}
                          onChange={(e) =>
                            updateLocal(
                              day.id,
                              "end_time",
                              e.target.value
                            )
                          }
                          className="w-full rounded-xl border border-slate-700 bg-[#0b1220] px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/10 disabled:cursor-not-allowed disabled:text-slate-500"
                        />
                      </div>

                      {/* Duration */}
                      <div>
                        <label className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                          <Timer size={14} className="text-cyan-400" />
                          Slot Duration
                        </label>

                        <select
                          value={day.slot_duration}
                          disabled={!day.is_open}
                          onChange={(e) =>
                            updateLocal(
                              day.id,
                              "slot_duration",
                              Number(e.target.value)
                            )
                          }
                          className="w-full rounded-xl border border-slate-700 bg-[#0b1220] px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/10 disabled:cursor-not-allowed disabled:text-slate-500"
                        >
                          <option value={15}>15 minutes</option>
                          <option value={20}>20 minutes</option>
                          <option value={30}>30 minutes</option>
                          <option value={45}>45 minutes</option>
                          <option value={60}>60 minutes</option>
                        </select>
                      </div>

                      {/* Save */}
                      <div className="flex items-end">
                        <button
                          onClick={() => saveDay(day)}
                          disabled={saving === day.id}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 text-sm font-bold text-[#07111f] transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {saving === day.id ? (
                            <>
                              <RefreshCw
                                size={16}
                                className="animate-spin"
                              />
                              Saving...
                            </>
                          ) : (
                            <>
                              <Save size={16} />
                              Save Changes
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Closed Day Notice */}
                    {!day.is_open && (
                      <div className="flex items-center gap-2 rounded-xl border border-red-500/10 bg-red-500/5 px-4 py-3 text-xs text-slate-400">
                        <XCircle
                          size={15}
                          className="shrink-0 text-red-400"
                        />
                        This clinic is closed on {day.day_name}.
                        No appointments should be available for this day.
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-slate-700/50 bg-[#121e30] p-4 text-xs leading-5 text-slate-400">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400">
            <ShieldCheck size={15} />
          </div>

          <div>
            <p className="font-semibold text-slate-300">
              Schedule Information
            </p>

            <p className="mt-1">
              Changes are saved separately for each day.
              Updated working hours are used by the appointment booking system.
            </p>
          </div>
        </div>

      </main>
    </div>
  );
}
