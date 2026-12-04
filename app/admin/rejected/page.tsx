
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarX,
  RefreshCw,
  UserRound,
  Phone,
  CalendarDays,
  Clock3,
  XCircle,
  ClipboardList,
  Stethoscope,
  Mail,
  ShieldCheck,
  Ban,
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

type Service = {
  id: number;
  name: string;
};

export default function RejectedPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAppointments = useCallback(async () => {
    setLoading(true);

    try {
      // Fetch appointments and services separately.
      const [
        { data: appointmentData, error: appointmentsError },
        { data: serviceData, error: servicesError },
      ] = await Promise.all([
        supabase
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
          .eq("status", "cancelled")
          .order("appointment_date", { ascending: false })
          .order("appointment_time", { ascending: false }),

        supabase
          .from("services")
          .select("id, name"),
      ]);

      if (appointmentsError) {
        console.error(
          "Error loading rejected appointments:",
          appointmentsError
        );
        setAppointments([]);
        return;
      }

      if (servicesError) {
        console.error("Error loading services:", servicesError);
      }

      const serviceNames = new Map<number, string>(
        (serviceData || []).map((service: Service) => [
          Number(service.id),
          service.name,
        ])
      );

      const formattedAppointments: Appointment[] = (
        appointmentData || []
      ).map((appointment) => ({
        ...appointment,
        service_name:
          appointment.service_id !== null
            ? serviceNames.get(Number(appointment.service_id)) ||
              "Unknown service"
            : "Unknown service",
      }));

      setAppointments(formattedAppointments);
    } catch (error) {
      console.error(
        "Unexpected error loading rejected appointments:",
        error
      );
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  const checkAdmin = useCallback(async () => {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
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
    void checkAdmin();
  }, [checkAdmin]);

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
              <CalendarX size={16} />
              Appointment Management
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Rejected Appointments
            </h1>

            <p className="mt-3 text-sm text-slate-400">
              Manage and review all cancelled appointment requests.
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

          <div className="group rounded-2xl border border-red-500/20 bg-[#172438] p-6 transition hover:border-red-500/40">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-400">
                  Total Rejected
                </p>
                <p className="mt-4 text-3xl font-extrabold">
                  {appointments.length}
                </p>
              </div>

              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/10 text-red-400 transition group-hover:bg-red-500/20">
                <XCircle size={23} />
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Cancelled appointment requests
            </p>
          </div>

          <div className="group rounded-2xl border border-cyan-500/20 bg-[#172438] p-6 transition hover:border-cyan-500/40">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-400">
                  Appointment Records
                </p>
                <p className="mt-4 text-3xl font-extrabold">
                  {appointments.length}
                </p>
              </div>

              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400 transition group-hover:bg-cyan-500/20">
                <ClipboardList size={23} />
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Records available in this section
            </p>
          </div>

          <div className="group rounded-2xl border border-blue-500/20 bg-[#172438] p-6 transition hover:border-blue-500/40 sm:col-span-2 xl:col-span-1">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-400">
                  Clinic Records
                </p>
                <p className="mt-4 text-xl font-bold text-cyan-400">
                  Available
                </p>
              </div>

              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400 transition group-hover:bg-blue-500/20">
                <Stethoscope size={23} />
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Historical appointment records
            </p>
          </div>
        </div>

        {/* Main Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-700/70 bg-[#121e30] shadow-xl shadow-black/10">

          {/* Card Header */}
          <div className="flex flex-col justify-between gap-4 border-b border-slate-700/70 px-6 py-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-500/10 text-red-400">
                  <Ban size={18} />
                </div>

                <h2 className="text-lg font-bold">
                  Cancelled Bookings
                </h2>
              </div>

              <p className="mt-2 text-xs text-slate-500">
                Patient information and cancelled appointment details.
              </p>
            </div>

            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-400">
              <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
              {appointments.length} Rejected
            </span>
          </div>

          {/* Loading */}
          {loading ? (
            <div className="flex min-h-[350px] flex-col items-center justify-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/20 bg-cyan-500/10">
                <RefreshCw
                  size={26}
                  className="animate-spin text-cyan-400"
                />
              </div>

              <p className="mt-5 text-sm font-medium text-slate-300">
                Loading rejected appointments...
              </p>

              <p className="mt-2 text-xs text-slate-500">
                Please wait while we fetch your records.
              </p>
            </div>

          ) : appointments.length === 0 ? (

            /* Empty State */
            <div className="flex min-h-[380px] flex-col items-center justify-center px-6 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
                <CalendarX size={34} />
              </div>

              <h3 className="mt-6 text-xl font-bold">
                No Rejected Appointments
              </h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">
                There are no cancelled appointment requests at the moment.
                Rejected bookings will appear here.
              </p>

              <button
                onClick={loadAppointments}
                className="mt-6 flex items-center gap-2 rounded-xl border border-slate-700 bg-[#172438] px-5 py-3 text-sm font-semibold text-cyan-400 transition hover:border-cyan-500/40 hover:bg-[#1c3049]"
              >
                <RefreshCw size={16} />
                Check Again
              </button>
            </div>

          ) : (

            /* Table */
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px]">

                <thead>
                  <tr className="border-b border-slate-700/70 bg-[#172438]/70">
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

                      {/* Patient */}
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                            <UserRound size={19} />
                          </div>

                          <div>
                            <p className="font-semibold text-white">
                              {appointment.patient_name}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">
                              Patient ID: #{appointment.id}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Phone */}
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2 text-sm text-slate-300">
                          <Phone size={14} className="text-slate-500" />
                          {appointment.phone}
                        </div>
                      </td>

                      {/* Email */}
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2 text-sm text-slate-300">
                          <Mail size={14} className="text-slate-500" />
                          {appointment.email}
                        </div>
                      </td>

                      {/* Service */}
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2 text-sm text-slate-300">
                          <Stethoscope size={15} className="text-cyan-400" />
                          {appointment.service_name}
                        </div>
                      </td>

                      {/* Date */}
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2 text-sm text-slate-300">
                          <CalendarDays size={15} className="text-slate-500" />
                          {formatDate(appointment.appointment_date)}
                        </div>
                      </td>

                      {/* Time */}
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-300">
                          <Clock3 size={15} className="text-slate-500" />
                          {appointment.appointment_time}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-5">
                        <span className="inline-flex items-center gap-2 rounded-full border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                          Rejected
                        </span>
                      </td>

                    </tr>
                  ))}
                </tbody>

              </table>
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
              Database Information
            </p>
            <p className="mt-1">
              This page displays appointments with cancelled status.
              Records remain safely stored in your database and are not deleted.
            </p>
          </div>
        </div>

      </main>
    </div>
  );
}
