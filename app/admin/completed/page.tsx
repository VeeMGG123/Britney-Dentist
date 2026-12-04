"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  CalendarDays,
  Clock3,
  CheckCircle2,
  RefreshCw,
  UserRound,
  Phone,
  Mail,
  Stethoscope,
  ClipboardList,
  Loader2,
  Activity,
  Users,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import AdminSidebar from "@/app/admin/components/adminsidebar";

type Appointment = {
  id: number;
  patient_name: string;
  phone: string;
  email: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
  service_id: number | null;
  service_name: string;
};

export default function CompletedPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAppointments = useCallback(async () => {
    setLoading(true);

    try {
      // Fetch appointments and services separately, then match by service_id.
      const { data: appointmentsData, error: appointmentsError } =
        await supabase
          .from("appointments")
          .select(`
            id,
            patient_name,
            phone,
            email,
            appointment_date,
            appointment_time,
            status,
            service_id
          `)
          .eq("status", "completed")
          .order("appointment_date", { ascending: false })
          .order("appointment_time", { ascending: false });

      if (appointmentsError) throw appointmentsError;

      const { data: servicesData, error: servicesError } = await supabase
        .from("services")
        .select("id, name");

      if (servicesError) throw servicesError;

      const servicesMap = new Map<number, string>(
        (servicesData ?? []).map((service) => [service.id, service.name])
      );

      const formattedAppointments: Appointment[] = (
        appointmentsData ?? []
      ).map((appointment) => ({
        ...appointment,
        service_name:
          appointment.service_id !== null
            ? servicesMap.get(appointment.service_id) ?? "Unknown service"
            : "Unknown service",
      }));

      setAppointments(formattedAppointments);
    } catch (error) {
      console.error("Error loading completed appointments:", error);
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  const checkAdmin = useCallback(async () => {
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

    await loadAppointments();
  }, [supabase, router, loadAppointments]);

  useEffect(() => {
    checkAdmin();
  }, [checkAdmin]);

  function formatDate(date: string) {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  const today = new Date();
  const localDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  const todayAppointments = appointments.filter(
    (appointment) => appointment.appointment_date === localDate
  ).length;

  const uniquePatients = new Set(
    appointments.map((appointment) => appointment.email)
  ).size;

  return (
    <div className="min-h-screen bg-[#0b1220] text-white">
      <AdminSidebar />

      <main className="min-h-screen px-5 py-8 sm:px-8 lg:ml-64 lg:px-10">
        <div className="mx-auto max-w-[1500px]">
          {/* Header */}
          <div className="mb-9 flex flex-col justify-between gap-5 border-b border-slate-700/60 pb-8 xl:flex-row xl:items-center">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <Activity size={17} className="text-cyan-400" />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">
                  Appointment Management
                </span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Completed Appointments
              </h1>

              <p className="mt-2 text-sm text-slate-400 sm:text-base">
                View and track all successfully completed appointments.
              </p>
            </div>

            <button
              onClick={loadAppointments}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-cyan-500 px-5 py-3 text-sm font-semibold text-[#07111e] shadow-lg shadow-cyan-500/10 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50 xl:self-center"
            >
              <RefreshCw
                size={17}
                className={loading ? "animate-spin" : ""}
              />
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {/* Overview */}
          <section className="mb-9">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">Overview</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Completed appointment statistics at a glance.
                </p>
              </div>

              <span className="hidden rounded-lg border border-slate-700 bg-[#111c2e] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-cyan-400 sm:block">
                Clinic Statistics
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-2xl border border-emerald-500/20 bg-[#142236] p-5 transition hover:border-emerald-500/40">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-400">
                    Total Completed
                  </p>
                  <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-400">
                    <CheckCircle2 size={21} />
                  </div>
                </div>

                <h3 className="mt-4 text-3xl font-bold">
                  {loading ? "—" : appointments.length}
                </h3>

                <p className="mt-2 text-xs text-slate-500">
                  Successfully completed bookings
                </p>
              </div>

              <div className="rounded-2xl border border-cyan-500/20 bg-[#142236] p-5 transition hover:border-cyan-500/40">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-400">
                    Completed Today
                  </p>
                  <div className="rounded-xl bg-cyan-500/10 p-3 text-cyan-400">
                    <CalendarDays size={21} />
                  </div>
                </div>

                <h3 className="mt-4 text-3xl font-bold">
                  {loading ? "—" : todayAppointments}
                </h3>

                <p className="mt-2 text-xs text-slate-500">
                  Appointments completed today
                </p>
              </div>

              <div className="rounded-2xl border border-blue-500/20 bg-[#142236] p-5 transition hover:border-blue-500/40">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-400">
                    Unique Patients
                  </p>
                  <div className="rounded-xl bg-blue-500/10 p-3 text-blue-400">
                    <Users size={21} />
                  </div>
                </div>

                <h3 className="mt-4 text-3xl font-bold">
                  {loading ? "—" : uniquePatients}
                </h3>

                <p className="mt-2 text-xs text-slate-500">
                  Patients with completed bookings
                </p>
              </div>
            </div>
          </section>

          {/* Table */}
          <section className="overflow-hidden rounded-2xl border border-slate-700/70 bg-[#121e30] shadow-xl shadow-black/10">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-700/70 p-5 sm:flex-row sm:items-center sm:p-6">
              <div>
                <div className="flex items-center gap-2">
                  <ClipboardList size={19} className="text-cyan-400" />
                  <h2 className="text-lg font-bold">Completed Bookings</h2>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  All appointments successfully completed by the clinic.
                </p>
              </div>

              <span className="w-fit rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-400">
                {appointments.length} Completed
              </span>
            </div>

            {loading ? (
              <div className="flex min-h-[300px] flex-col items-center justify-center gap-4">
                <Loader2 size={32} className="animate-spin text-cyan-400" />
                <p className="text-sm text-slate-400">
                  Loading completed appointments...
                </p>
              </div>
            ) : appointments.length === 0 ? (
              <div className="flex min-h-[350px] flex-col items-center justify-center px-6 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
                  <CalendarCheck size={35} />
                </div>

                <h3 className="mt-5 text-xl font-bold">
                  No completed appointments
                </h3>

                <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                  When an accepted appointment is marked as completed,
                  it will appear here.
                </p>

                <button
                  onClick={loadAppointments}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#19283d] px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:border-cyan-500/40 hover:text-cyan-400"
                >
                  <RefreshCw size={15} />
                  Refresh List
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left">
                  <thead className="border-b border-slate-700/70 bg-[#17253a]">
                    <tr>
                      {[
                        "Patient",
                        "Phone",
                        "Email",
                        "Service",
                        "Date",
                        "Time",
                        "Status",
                      ].map((heading) => (
                        <th
                          key={heading}
                          className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-slate-400"
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-700/50">
                    {appointments.map((appointment) => (
                      <tr
                        key={appointment.id}
                        className="transition hover:bg-[#19283d]/70"
                      >
                        <td className="px-5 py-5">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                              <UserRound size={19} />
                            </div>

                            <div>
                              <p className="font-semibold text-white">
                                {appointment.patient_name}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                Patient
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-5">
                          <div className="flex items-center gap-2 text-sm text-slate-300">
                            <Phone size={14} className="text-slate-500" />
                            {appointment.phone}
                          </div>
                        </td>

                        <td className="px-5 py-5">
                          <div className="flex items-center gap-2 text-sm text-slate-300">
                            <Mail size={14} className="text-slate-500" />
                            {appointment.email}
                          </div>
                        </td>

                        <td className="px-5 py-5">
                          <div className="flex items-center gap-2 text-sm text-slate-300">
                            <Stethoscope size={15} className="text-cyan-400" />
                            {appointment.service_name}
                          </div>
                        </td>

                        <td className="px-5 py-5">
                          <div className="flex items-center gap-2 text-sm text-slate-300">
                            <CalendarDays size={15} className="text-slate-500" />
                            {formatDate(appointment.appointment_date)}
                          </div>
                        </td>

                        <td className="px-5 py-5">
                          <div className="flex items-center gap-2 text-sm text-slate-300">
                            <Clock3 size={15} className="text-slate-500" />
                            {appointment.appointment_time}
                          </div>
                        </td>

                        <td className="px-5 py-5">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-400">
                            <CheckCircle2 size={13} />
                            Completed
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!loading && appointments.length > 0 && (
              <div className="flex flex-col justify-between gap-2 border-t border-slate-700/70 bg-[#101a2a] px-5 py-4 text-xs text-slate-500 sm:flex-row sm:items-center">
                <span>
                  Showing {appointments.length} completed appointments
                </span>

                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Completed appointments
                </span>
              </div>
            )}
          </section>

          <div className="mt-6 flex items-center gap-2 text-xs text-slate-600">
            <CheckCircle2 size={13} />
            <span>DR. BRITNEY Dental Clinic · Completed Appointments</span>
          </div>
        </div>
      </main>
    </div>
  );
}
