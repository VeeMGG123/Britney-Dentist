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
  CircleCheck,
  CircleX,
  ClipboardList,
  ArrowRight,
  Loader2,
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
  services: { name: string } | null;
};

export default function AcceptedPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<number | null>(null);

  const loadAppointments = useCallback(async () => {
    setLoading(true);

    try {
      // Load appointment rows first, then match each service using service_id.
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
          .eq("status", "confirmed")
          .order("appointment_date", { ascending: true })
          .order("appointment_time", { ascending: true });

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
        services:
          appointment.service_id !== null
            ? {
                name:
                  servicesMap.get(appointment.service_id) ??
                  "Unknown service",
              }
            : null,
      }));

      setAppointments(formattedAppointments);
    } catch (error) {
      console.error("Error loading accepted appointments:", error);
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

  async function updateStatus(
    appointment: Appointment,
    newStatus: "completed" | "cancelled"
  ) {
    setUpdating(appointment.id);

    const { error } = await supabase
      .from("appointments")
      .update({ status: newStatus })
      .eq("id", appointment.id);

    if (error) {
      console.error("Error updating appointment:", error);
      alert("Failed to update appointment.");
      setUpdating(null);
      return;
    }

    try {
      const response = await fetch("/api/send-appointment-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: appointment.email,
          patientName: appointment.patient_name,
          serviceName: appointment.services?.name || "Unknown service",
          appointmentDate: appointment.appointment_date,
          appointmentTime: appointment.appointment_time,
          status: newStatus,
        }),
      });

      if (!response.ok) {
        console.error("Email notification request failed.");
      }
    } catch (emailError) {
      console.error("Email notification failed:", emailError);
    }

    await loadAppointments();
    setUpdating(null);
  }

  const totalAppointments = appointments.length;

  const todayAppointments = appointments.filter((appointment) => {
    const today = new Date();
    const localDate = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");

    return appointment.appointment_date === localDate;
  }).length;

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
                <CalendarCheck size={17} className="text-cyan-400" />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">
                  Appointment Management
                </span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Accepted Appointments
              </h1>

              <p className="mt-2 text-sm text-slate-400 sm:text-base">
                Manage and track all confirmed dental appointments.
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

          {/* Statistics */}
          <section className="mb-9">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">Overview</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Your confirmed appointments at a glance.
                </p>
              </div>

              <span className="hidden rounded-lg border border-slate-700 bg-[#111c2e] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-cyan-400 sm:block">
                Live Statistics
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-2xl border border-cyan-500/20 bg-[#142236] p-5 transition hover:border-cyan-500/40">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-400">
                    Total Accepted
                  </p>
                  <div className="rounded-xl bg-cyan-500/10 p-3 text-cyan-400">
                    <CalendarCheck size={21} />
                  </div>
                </div>
                <h3 className="mt-4 text-3xl font-bold">
                  {loading ? "—" : totalAppointments}
                </h3>
                <p className="mt-2 text-xs text-slate-500">
                  All confirmed bookings
                </p>
              </div>

              <div className="rounded-2xl border border-blue-500/20 bg-[#142236] p-5 transition hover:border-blue-500/40">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-400">
                    Today's Appointments
                  </p>
                  <div className="rounded-xl bg-blue-500/10 p-3 text-blue-400">
                    <CalendarDays size={21} />
                  </div>
                </div>
                <h3 className="mt-4 text-3xl font-bold">
                  {loading ? "—" : todayAppointments}
                </h3>
                <p className="mt-2 text-xs text-slate-500">
                  Scheduled for today
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-500/20 bg-[#142236] p-5 transition hover:border-emerald-500/40">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-400">
                    Unique Patients
                  </p>
                  <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-400">
                    <UserRound size={21} />
                  </div>
                </div>
                <h3 className="mt-4 text-3xl font-bold">
                  {loading ? "—" : uniquePatients}
                </h3>
                <p className="mt-2 text-xs text-slate-500">
                  Patients with confirmed bookings
                </p>
              </div>
            </div>
          </section>

          {/* Appointments Table */}
          <section className="overflow-hidden rounded-2xl border border-slate-700/70 bg-[#121e30] shadow-xl shadow-black/10">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-700/70 p-5 sm:flex-row sm:items-center sm:p-6">
              <div>
                <div className="flex items-center gap-2">
                  <ClipboardList size={19} className="text-cyan-400" />
                  <h2 className="text-lg font-bold">Confirmed Bookings</h2>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  Review patient details and update appointment status.
                </p>
              </div>

              <span className="w-fit rounded-lg border border-cyan-500/20 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-400">
                {totalAppointments} Appointments
              </span>
            </div>

            {loading ? (
              <div className="flex min-h-[280px] flex-col items-center justify-center gap-4">
                <Loader2 size={32} className="animate-spin text-cyan-400" />
                <p className="text-sm text-slate-400">
                  Loading accepted appointments...
                </p>
              </div>
            ) : appointments.length === 0 ? (
              <div className="flex min-h-[350px] flex-col items-center justify-center px-6 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
                  <CalendarCheck size={35} />
                </div>

                <h3 className="mt-5 text-xl font-bold">
                  No accepted appointments
                </h3>

                <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                  Confirmed appointments will appear here once you accept
                  booking requests.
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
                        "Service",
                        "Date",
                        "Time",
                        "Status",
                        "Actions",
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
                              <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                                <Mail size={12} />
                                {appointment.email}
                              </div>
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
                            <Stethoscope size={15} className="text-cyan-400" />
                            {appointment.services?.name ?? "Unknown service"}
                          </div>
                        </td>

                        <td className="px-5 py-5">
                          <div className="flex items-center gap-2 text-sm text-slate-300">
                            <CalendarDays size={15} className="text-slate-500" />
                            {appointment.appointment_date}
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
                            <CircleCheck size={13} />
                            Accepted
                          </span>
                        </td>

                        <td className="px-5 py-5">
                          <div className="flex items-center gap-2">
                            <button
                              disabled={updating === appointment.id}
                              onClick={() =>
                                updateStatus(appointment, "completed")
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-[#07111e] transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {updating === appointment.id ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <CheckCircle2 size={14} />
                              )}
                              Complete
                            </button>

                            <button
                              disabled={updating === appointment.id}
                              onClick={() =>
                                updateStatus(appointment, "cancelled")
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-400 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <CircleX size={14} />
                              Cancel
                            </button>
                          </div>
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
                  Showing {appointments.length} confirmed appointments
                </span>
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Appointment data is up to date
                </span>
              </div>
            )}
          </section>

          <div className="mt-6 flex items-center gap-2 text-xs text-slate-600">
            <ArrowRight size={13} />
            <span>DR. BRITNEY Dental Clinic · Appointment Management</span>
          </div>
        </div>
      </main>
    </div>
  );
}
