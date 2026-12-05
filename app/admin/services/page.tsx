
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Trash2,
  Power,
  Clock,
  DollarSign,
  BriefcaseBusiness,
  X,
  Save,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import AdminSidebar from "@/app/admin/components/AdminSidebar";

type Service = {
  id: number;
  name: string;
  description: string | null;
  price: number | null;
  duration: number | null;
  is_active: boolean;
  created_at?: string;
};

type FormData = {
  name: string;
  description: string;
  price: string;
  duration: string;
};

const emptyForm: FormData = {
  name: "",
  description: "",
  price: "",
  duration: "30",
};

export default function ServicesManagementPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());

  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data, error: fetchError } = await supabase
      .from("services")
      .select("id, name, description, price, duration, is_active, created_at")
      .order("id", { ascending: true });

    if (fetchError) {
      setError(fetchError.message);
      setServices([]);
    } else {
      setServices((data || []) as Service[]);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    let mounted = true;

    async function verifyAdmin() {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/admin/login");
        return;
      }

      const { data: admin, error: adminError } = await supabase
        .from("admins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (adminError || !admin) {
        router.replace("/");
        return;
      }

      if (mounted) {
        setCheckingAdmin(false);
      }
    }

    verifyAdmin();

    return () => {
      mounted = false;
    };
  }, [router, supabase]);

  useEffect(() => {
    if (!checkingAdmin) {
      loadServices();
    }
  }, [checkingAdmin, loadServices]);

  function openAddForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function openEditForm(service: Service) {
    setEditingId(service.id);
    setForm({
      name: service.name,
      description: service.description || "",
      price: service.price?.toString() || "",
      duration: (service.duration || 30).toString(),
    });
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setMessage("");

    const name = form.name.trim();
    const duration = Number(form.duration);
    const price =
      form.price.trim() === "" ? null : Number(form.price);

    if (!name) {
      setError("Please enter the service name.");
      return;
    }

    if (!Number.isInteger(duration) || duration <= 0) {
      setError("Duration must be a positive number of minutes.");
      return;
    }

    if (
      price !== null &&
      (!Number.isFinite(price) || price < 0)
    ) {
      setError("Please enter a valid price.");
      return;
    }

    setSaving(true);

    const serviceData = {
      name,
      description: form.description.trim() || null,
      price,
      duration,
    };

    const result = editingId
      ? await supabase
          .from("services")
          .update(serviceData)
          .eq("id", editingId)
      : await supabase
          .from("services")
          .insert(serviceData);

    setSaving(false);

    if (result.error) {
      setError(result.error.message);
      return;
    }

    setMessage(
      editingId
        ? "Service updated successfully."
        : "Service added successfully."
    );

    closeForm();
    await loadServices();
  }

  async function toggleService(service: Service) {
    setError("");
    setMessage("");

    const { error: updateError } = await supabase
      .from("services")
      .update({ is_active: !service.is_active })
      .eq("id", service.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setMessage(
      service.is_active
        ? "Service deactivated successfully."
        : "Service activated successfully."
    );

    await loadServices();
  }

  async function deleteService(service: Service) {
    setError("");
    setMessage("");

    const confirmed = window.confirm(
      `Are you sure you want to delete "${service.name}"?`
    );

    if (!confirmed) return;

    const { count, error: countError } = await supabase
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("service_id", service.id);

    if (countError) {
      setError(countError.message);
      return;
    }

    if ((count || 0) > 0) {
      setError(
        "This service has existing appointments. Deactivate it instead to preserve booking history."
      );
      return;
    }

    const { error: deleteError } = await supabase
      .from("services")
      .delete()
      .eq("id", service.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage("Service deleted successfully.");
    await loadServices();
  }

  const activeCount = services.filter(
    (service) => service.is_active
  ).length;

  const inactiveCount = services.length - activeCount;

  if (checkingAdmin) {
    return (
      <div className="min-h-screen bg-[#0b1220] flex items-center justify-center text-white">
        <RefreshCw className="animate-spin mr-3" size={22} />
        Checking admin access...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b1220] text-white">
      <AdminSidebar />

      <main className="min-h-screen lg:ml-[280px] p-5 md:p-8">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 mb-8">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-11 h-11 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                  <BriefcaseBusiness
                    className="text-cyan-400"
                    size={22}
                  />
                </div>

                <div>
                  <h1 className="text-2xl md:text-3xl font-bold">
                    Services Management
                  </h1>
                  <p className="text-sm text-slate-400 mt-1">
                    Manage clinic services, prices and durations
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={openAddForm}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#07111f] font-bold transition"
            >
              <Plus size={19} />
              Add New Service
            </button>
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-7">
            <div className="rounded-2xl border border-white/10 bg-[#111c2d] p-5">
              <p className="text-sm text-slate-400">Total Services</p>
              <p className="text-3xl font-bold mt-2">
                {services.length}
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-500/20 bg-[#111c2d] p-5">
              <p className="text-sm text-slate-400">Active Services</p>
              <p className="text-3xl font-bold text-emerald-400 mt-2">
                {activeCount}
              </p>
            </div>

            <div className="rounded-2xl border border-amber-500/20 bg-[#111c2d] p-5">
              <p className="text-sm text-slate-400">Inactive Services</p>
              <p className="text-3xl font-bold text-amber-400 mt-2">
                {inactiveCount}
              </p>
            </div>
          </div>

          {/* Messages */}
          {error && (
            <div className="mb-5 p-4 rounded-xl border border-red-500/20 bg-red-500/10 text-red-300 flex items-start gap-3">
              <AlertCircle size={20} className="shrink-0 mt-0.5" />
              <p className="text-sm">{error}</p>
            </div>
          )}

          {message && (
            <div className="mb-5 p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-300 flex items-center gap-3">
              <CheckCircle2 size={20} />
              <p className="text-sm">{message}</p>
            </div>
          )}

          {/* Add/Edit Form */}
          {showForm && (
            <div className="mb-7 rounded-2xl border border-cyan-500/20 bg-[#111c2d] p-5 md:p-7">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-bold">
                    {editingId ? "Edit Service" : "Add New Service"}
                  </h2>
                  <p className="text-sm text-slate-400 mt-1">
                    Enter the service information below
                  </p>
                </div>

                <button
                  onClick={closeForm}
                  className="w-9 h-9 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center"
                  aria-label="Close form"
                >
                  <X size={19} />
                </button>
              </div>

              <form onSubmit={handleSave}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm text-slate-300 mb-2">
                      Service Name *
                    </label>
                    <input
                      required
                      value={form.name}
                      onChange={(e) =>
                        setForm({ ...form, name: e.target.value })
                      }
                      placeholder="e.g. Teeth Cleaning"
                      className="w-full rounded-xl bg-[#0b1220] border border-white/10 px-4 py-3 outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-slate-300 mb-2">
                      Price
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.price}
                      onChange={(e) =>
                        setForm({ ...form, price: e.target.value })
                      }
                      placeholder="Enter price"
                      className="w-full rounded-xl bg-[#0b1220] border border-white/10 px-4 py-3 outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-slate-300 mb-2">
                      Duration (minutes) *
                    </label>
                    <input
                      required
                      type="number"
                      min="1"
                      step="1"
                      value={form.duration}
                      onChange={(e) =>
                        setForm({ ...form, duration: e.target.value })
                      }
                      placeholder="e.g. 60"
                      className="w-full rounded-xl bg-[#0b1220] border border-white/10 px-4 py-3 outline-none focus:border-cyan-400"
                    />
                    <p className="text-xs text-slate-500 mt-2">
                      You can set any duration in minutes.
                    </p>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm text-slate-300 mb-2">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={form.description}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          description: e.target.value,
                        })
                      }
                      placeholder="Describe this service..."
                      className="w-full rounded-xl bg-[#0b1220] border border-white/10 px-4 py-3 outline-none focus:border-cyan-400 resize-y"
                    />
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 mt-6">
                  <button
                    type="button"
                    onClick={closeForm}
                    className="px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 transition"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-[#07111f] font-bold flex items-center justify-center gap-2 transition"
                  >
                    {saving ? (
                      <RefreshCw size={18} className="animate-spin" />
                    ) : (
                      <Save size={18} />
                    )}
                    {saving ? "Saving..." : "Save Service"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Services List */}
          <div className="rounded-2xl border border-white/10 bg-[#111c2d] overflow-hidden">
            <div className="p-5 border-b border-white/10 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-lg">All Services</h2>
                <p className="text-xs text-slate-400 mt-1">
                  {services.length} services registered
                </p>
              </div>

              <button
                onClick={loadServices}
                disabled={loading}
                className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300"
                title="Refresh"
              >
                <RefreshCw
                  size={18}
                  className={loading ? "animate-spin" : ""}
                />
              </button>
            </div>

            {loading ? (
              <div className="py-16 flex items-center justify-center text-slate-400">
                <RefreshCw className="animate-spin mr-3" size={20} />
                Loading services...
              </div>
            ) : services.length === 0 ? (
              <div className="py-16 text-center">
                <BriefcaseBusiness
                  size={38}
                  className="mx-auto text-slate-600 mb-3"
                />
                <p className="text-slate-300 font-semibold">
                  No services yet
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  Add your first clinic service.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {services.map((service) => (
                  <div
                    key={service.id}
                    className="p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-5 hover:bg-white/[0.02] transition"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-3 mb-2">
                        <h3 className="font-bold text-lg">
                          {service.name}
                        </h3>

                        <span
                          className={`text-xs px-3 py-1 rounded-full border ${
                            service.is_active
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                              : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          }`}
                        >
                          {service.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <p className="text-sm text-slate-400 mb-3">
                        {service.description || "No description provided."}
                      </p>

                      <div className="flex flex-wrap items-center gap-5 text-sm">
                        <span className="flex items-center gap-2 text-cyan-300">
                          <DollarSign size={16} />
                          {service.price ?? "Not set"}
                        </span>

                        <span className="flex items-center gap-2 text-slate-300">
                          <Clock size={16} />
                          {service.duration || 30} minutes
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => openEditForm(service)}
                        className="px-4 py-2.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border border-blue-500/20 flex items-center gap-2 text-sm transition"
                      >
                        <Pencil size={16} />
                        Edit
                      </button>

                      <button
                        onClick={() => toggleService(service)}
                        className={`px-4 py-2.5 rounded-xl border flex items-center gap-2 text-sm transition ${
                          service.is_active
                            ? "bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/20"
                            : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/20"
                        }`}
                      >
                        <Power size={16} />
                        {service.is_active ? "Deactivate" : "Activate"}
                      </button>

                      <button
                        onClick={() => deleteService(service)}
                        className="px-4 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/20 flex items-center gap-2 text-sm transition"
                      >
                        <Trash2 size={16} />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
