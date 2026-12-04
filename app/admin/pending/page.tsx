"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  RefreshCw,
  UserRound,
  Phone,
  Mail,
  Clock3,
  CheckCircle2,
  XCircle,
  CalendarDays,
  ClipboardList,
  AlertCircle,
  Stethoscope,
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

export default function PendingAppointmentsPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<number | null>(null);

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
          .eq("status", "pending")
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
        service_name:
          appointment.service_id !== null
            ? servicesMap.get(appointment.service_id) ?? "Unknown service"
            : "Unknown service",
      }));

      setAppointments(formattedAppointments);
    } catch (error) {
      console.error("Error loading pending appointments:", error);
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
    newStatus: "confirmed" | "cancelled"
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
          serviceName: appointment.service_name,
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

  function formatDate(date: string) {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  return (
    <div className="min-h-screen bg-[#0b1220] text-white">
      <AdminSidebar />

      <main className="min-h-screen p-6 sm:p-8 lg:ml-64 lg:p-10">
        {/* Header */}
        <div className="mb-8 flex flex-col justify-between gap-5 border-b border-slate-700/70 pb-8 xl:flex-row xl:items-center">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">
              <CalendarClock size={16} />
              Appointment Management
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Pending Appointments
            </h1>

            <p className="mt-3 text-sm text-slate-400">
              Review new booking requests and manage your clinic schedule.
            </p>
          </div>

          <button
            onClick={loadAppointments}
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
        <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-2xl border border-amber-500/20 bg-[#172438] p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">
                Pending Requests
              </p>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
                <Clock3 size={21} />
              </div>
            </div>

            <p className="mt-4 text-3xl font-extrabold">
              {loading ? "—" : appointments.length}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Waiting for your confirmation
            </p>
          </div>

          <div className="rounded-2xl border border-cyan-500/20 bg-[#172438] p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">
                Appointment Queue
              </p>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                <ClipboardList size={21} />
              </div>
            </div>

            <p className="mt-4 text-3xl font-extrabold">
              {loading ? "—" : appointments.length}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Requests requiring attention
            </p>
          </div>

          <div className="rounded-2xl border border-blue-500/20 bg-[#172438] p-6 sm:col-span-2 xl:col-span-1">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">
                Clinic Status
              </p>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
                <Stethoscope size={21} />
              </div>
            </div>

            <p className="mt-4 text-xl font-bold text-emerald-400">Active</p>

            <p className="mt-2 text-xs text-slate-500">
              Appointment management is available
            </p>
          </div>
        </div>

        {/* Appointments Section */}
        <div className="overflow-hidden rounded-2xl border border-slate-700/70 bg-[#121e30] shadow-xl shadow-black/10">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-700/70 px-6 py-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold">Booking Requests</h2>
              <p className="mt-1 text-xs text-slate-500">
                Review patient information and appointment details.
              </p>
            </div>

            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-400">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              {appointments.length} Pending
            </span>
          </div>

          {loading ? (
            <div className="flex min-h-[320px] flex-col items-center justify-center">
              <RefreshCw size={30} className="animate-spin text-cyan-400" />
              <p className="mt-4 text-sm text-slate-400">
                Loading appointments...
              </p>
            </div>
          ) : appointments.length === 0 ? (
            <div className="flex min-h-[350px] flex-col items-center justify-center px-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
                <CheckCircle2 size={30} />
              </div>

              <h3 className="mt-5 text-xl font-bold">All Caught Up!</h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">
                There are no pending appointment requests right now.
                New bookings will appear here.
              </p>

              <button
                onClick={loadAppointments}
                className="mt-6 flex items-center gap-2 rounded-xl border border-slate-700 bg-[#172438] px-5 py-3 text-sm font-semibold text-cyan-400 transition hover:border-cyan-500/40"
              >
                <RefreshCw size={16} />
                Check Again
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px]">
                <thead>
                  <tr className="border-b border-slate-700/70 bg-[#172438]/70">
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
                        className="px-6 py-5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {appointments.map((appointment) => (
                    <tr
                      key={appointment.id}
                      className="border-b border-slate-700/40 transition last:border-0 hover:bg-[#19283d]/60"
                    >
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                            <UserRound size={19} />
                          </div>

                          <div>
                            <p className="font-semibold text-white">
                              {appointment.patient_name}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {appointment.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2 text-sm text-slate-300">
                          <Phone size={14} className="text-slate-500" />
                          {appointment.phone}
                        </div>
                      </td>

                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2 text-sm text-slate-300">
                          <Stethoscope size={15} className="text-cyan-400" />
                          {appointment.service_name}
                        </div>
                      </td>

                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2 text-sm text-slate-300">
                          <CalendarDays size={15} className="text-slate-500" />
                          {formatDate(appointment.appointment_date)}
                        </div>
                      </td>

                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-300">
                          <Clock3 size={15} className="text-slate-500" />
                          {appointment.appointment_time}
                        </div>
                      </td>

                      <td className="px-6 py-5">
                        <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                          Pending
                        </span>
                      </td>

                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2">
                          <button
                            disabled={updating === appointment.id}
                            onClick={() =>
                              updateStatus(appointment, "confirmed")
                            }
                            className="flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-400 transition hover:bg-emerald-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {updating === appointment.id ? (
                              <RefreshCw size={14} className="animate-spin" />
                            ) : (
                              <CheckCircle2 size={14} />
                            )}
                            Approve
                          </button>

                          <button
                            disabled={updating === appointment.id}
                            onClick={() =>
                              updateStatus(appointment, "cancelled")
                            }
                            className="flex items-center gap-1.5 rounded-lg bg-red-500/10 px-3 py-2 text-xs font-bold text-red-400 transition hover:bg-red-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <XCircle size={14} />
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-start gap-2 text-xs leading-5 text-slate-500">
          <AlertCircle size={15} className="mt-0.5 shrink-0 text-cyan-500" />
          Approving or rejecting a request will update its status and attempt to
          send an email notification.
        </div>
      </main>
    </div>
  );
}
