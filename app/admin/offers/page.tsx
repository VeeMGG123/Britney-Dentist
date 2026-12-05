
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import AdminSidebar from "@/app/admin/components/adminsidebar";
import {
  Tag,
  Plus,
  Pencil,
  Trash2,
  Power,
  RefreshCw,
  X,
  Save,
  AlertCircle,
  CheckCircle2,
  Percent,
  DollarSign,
  CalendarDays,
  Clock,
  Gift,
  Layers,
  Search,
} from "lucide-react";

type Service = {
  id: number;
  name: string;
  price: number;
  is_active: boolean;
};

type Offer = {
  id: number;
  title: string;
  description: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  applies_to_all: boolean;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  service_ids: number[];
};

type OfferForm = {
  title: string;
  description: string;
  discount_type: "percentage" | "fixed";
  discount_value: string;
  applies_to_all: boolean;
  is_active: boolean;
  starts_at: string;
  ends_at: string;
  service_ids: number[];
};

const emptyForm: OfferForm = {
  title: "",
  description: "",
  discount_type: "percentage",
  discount_value: "",
  applies_to_all: true,
  is_active: true,
  starts_at: "",
  ends_at: "",
  service_ids: [],
};

function toLocalDateTime(value: string | null) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16);
}

function formatDate(value: string | null) {
  if (!value) return "Not specified";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Invalid date";

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function OffersPage() {
  const router = useRouter();

  const [supabase] = useState(() => createClient());

  const [offers, setOffers] = useState<Offer[]>([]);
  const [services, setServices] = useState<Service[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);
  const [form, setForm] = useState<OfferForm>(emptyForm);

  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [authorized, setAuthorized] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");

    try {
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

      setAuthorized(true);

      const [
        { data: offersData, error: offersError },
        { data: servicesData, error: servicesError },
        { data: relationsData, error: relationsError },
      ] = await Promise.all([
        supabase
          .from("offers")
          .select("*")
          .order("created_at", { ascending: false }),

        supabase
          .from("services")
          .select("id, name, price, is_active")
          .order("id", { ascending: true }),

        supabase
          .from("offer_services")
          .select("offer_id, service_id"),
      ]);

      if (offersError) throw offersError;
      if (servicesError) throw servicesError;
      if (relationsError) throw relationsError;

      const mappedOffers: Offer[] = (offersData || []).map((offer) => ({
        ...offer,
        discount_value: Number(offer.discount_value),
        service_ids: (relationsData || [])
          .filter((relation) => relation.offer_id === offer.id)
          .map((relation) => relation.service_id),
      }));

      setOffers(mappedOffers);
      setServices(servicesData || []);
    } catch (error) {
      console.error("Offers loading error:", error);
      setErrorMessage("Failed to load offers. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openAddModal() {
    setEditingOffer(null);
    setForm(emptyForm);
    setMessage("");
    setErrorMessage("");
    setShowModal(true);
  }

  function openEditModal(offer: Offer) {
    setEditingOffer(offer);

    setForm({
      title: offer.title,
      description: offer.description,
      discount_type: offer.discount_type,
      discount_value: String(offer.discount_value),
      applies_to_all: offer.applies_to_all,
      is_active: offer.is_active,
      starts_at: toLocalDateTime(offer.starts_at),
      ends_at: toLocalDateTime(offer.ends_at),
      service_ids: offer.service_ids,
    });

    setMessage("");
    setErrorMessage("");
    setShowModal(true);
  }

  function closeModal() {
    if (saving) return;

    setShowModal(false);
    setEditingOffer(null);
    setForm(emptyForm);
    setErrorMessage("");
  }

  function updateForm<K extends keyof OfferForm>(
    key: K,
    value: OfferForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function toggleService(serviceId: number) {
    setForm((previous) => {
      const exists = previous.service_ids.includes(serviceId);

      return {
        ...previous,
        service_ids: exists
          ? previous.service_ids.filter((id) => id !== serviceId)
          : [...previous.service_ids, serviceId],
      };
    });
  }

  async function saveOffer() {
    setErrorMessage("");
    setMessage("");

    const title = form.title.trim();
    const description = form.description.trim();
    const discountValue = Number(form.discount_value);

    if (!title) {
      setErrorMessage("Please enter an offer title.");
      return;
    }

    if (!description) {
      setErrorMessage("Please enter an offer description.");
      return;
    }

    if (
      !form.discount_value.trim() ||
      !Number.isFinite(discountValue) ||
      discountValue <= 0
    ) {
      setErrorMessage("Please enter a valid discount value.");
      return;
    }

    if (
      form.discount_type === "percentage" &&
      discountValue > 100
    ) {
      setErrorMessage("Percentage discount cannot exceed 100%.");
      return;
    }

    if (!form.applies_to_all && form.service_ids.length === 0) {
      setErrorMessage("Please select at least one service.");
      return;
    }

    const startsAt = form.starts_at
      ? new Date(form.starts_at)
      : null;

    const endsAt = form.ends_at
      ? new Date(form.ends_at)
      : null;

    if (
      startsAt &&
      Number.isNaN(startsAt.getTime())
    ) {
      setErrorMessage("Invalid start date.");
      return;
    }

    if (
      endsAt &&
      Number.isNaN(endsAt.getTime())
    ) {
      setErrorMessage("Invalid end date.");
      return;
    }

    if (
      startsAt &&
      endsAt &&
      endsAt.getTime() <= startsAt.getTime()
    ) {
      setErrorMessage("End date must be after start date.");
      return;
    }

    setSaving(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/admin/login");
        return;
      }

      const { data: admin } = await supabase
        .from("admins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!admin) {
        router.replace("/");
        return;
      }

      const offerPayload = {
        title,
        description,
        discount_type: form.discount_type,
        discount_value: discountValue,
        applies_to_all: form.applies_to_all,
        is_active: form.is_active,
        starts_at: startsAt ? startsAt.toISOString() : null,
        ends_at: endsAt ? endsAt.toISOString() : null,
      };

      let offerId: number;

      if (editingOffer) {
        const { error: updateError } = await supabase
          .from("offers")
          .update(offerPayload)
          .eq("id", editingOffer.id);

        if (updateError) throw updateError;

        offerId = editingOffer.id;
      } else {
        const { data: newOffer, error: insertError } = await supabase
          .from("offers")
          .insert(offerPayload)
          .select("id")
          .single();

        if (insertError) throw insertError;
        if (!newOffer) throw new Error("Offer was not created.");

        offerId = newOffer.id;
      }

      const { error: deleteRelationsError } = await supabase
        .from("offer_services")
        .delete()
        .eq("offer_id", offerId);

      if (deleteRelationsError) throw deleteRelationsError;

      if (!form.applies_to_all) {
        const relations = form.service_ids.map((serviceId) => ({
          offer_id: offerId,
          service_id: serviceId,
        }));

        const { error: relationsError } = await supabase
          .from("offer_services")
          .insert(relations);

        if (relationsError) throw relationsError;
      }

      setShowModal(false);
      setEditingOffer(null);
      setForm(emptyForm);

      setMessage(
        editingOffer
          ? "Offer updated successfully."
          : "Offer created successfully."
      );

      await loadData();
    } catch (error) {
      console.error("Save offer error:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Failed to save offer."
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleOffer(offer: Offer) {
    setTogglingId(offer.id);
    setErrorMessage("");
    setMessage("");

    try {
      const { error } = await supabase
        .from("offers")
        .update({ is_active: !offer.is_active })
        .eq("id", offer.id);

      if (error) throw error;

      setMessage(
        offer.is_active
          ? "Offer deactivated successfully."
          : "Offer activated successfully."
      );

      await loadData();
    } catch (error) {
      console.error("Toggle offer error:", error);
      setErrorMessage("Failed to change offer status.");
    } finally {
      setTogglingId(null);
    }
  }

  async function deleteOffer(offer: Offer) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${offer.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(offer.id);
    setErrorMessage("");
    setMessage("");

    try {
      const { error } = await supabase
        .from("offers")
        .delete()
        .eq("id", offer.id);

      if (error) throw error;

      setMessage("Offer deleted successfully.");
      await loadData();
    } catch (error) {
      console.error("Delete offer error:", error);
      setErrorMessage("Failed to delete offer.");
    } finally {
      setDeletingId(null);
    }
  }

  function getOfferStatus(offer: Offer) {
    const now = Date.now();

    if (!offer.is_active) {
      return {
        label: "Inactive",
        style: "bg-slate-500/15 text-slate-400 border-slate-500/20",
      };
    }

    if (
      offer.starts_at &&
      new Date(offer.starts_at).getTime() > now
    ) {
      return {
        label: "Scheduled",
        style: "bg-blue-500/15 text-blue-300 border-blue-500/20",
      };
    }

    if (
      offer.ends_at &&
      new Date(offer.ends_at).getTime() <= now
    ) {
      return {
        label: "Expired",
        style: "bg-rose-500/15 text-rose-300 border-rose-500/20",
      };
    }

    return {
      label: "Active",
      style: "bg-emerald-500/15 text-emerald-300 border-emerald-500/20",
    };
  }

  const now = Date.now();

  const activeCount = offers.filter(
    (offer) =>
      offer.is_active &&
      (!offer.starts_at ||
        new Date(offer.starts_at).getTime() <= now) &&
      (!offer.ends_at ||
        new Date(offer.ends_at).getTime() > now)
  ).length;

  const scheduledCount = offers.filter(
    (offer) =>
      offer.is_active &&
      offer.starts_at &&
      new Date(offer.starts_at).getTime() > now
  ).length;

  const expiredCount = offers.filter(
    (offer) =>
      offer.ends_at &&
      new Date(offer.ends_at).getTime() <= now
  ).length;

  const filteredOffers = offers.filter((offer) => {
    const query = search.toLowerCase().trim();

    return (
      offer.title.toLowerCase().includes(query) ||
      offer.description.toLowerCase().includes(query)
    );
  });

  if (loading && !authorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b1220] text-white">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="h-8 w-8 animate-spin text-cyan-400" />
          <p className="text-sm text-slate-400">
            Loading offers...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b1220] text-white">
      <AdminSidebar />

      <main className="min-h-screen p-5 pt-8 md:ml-64 md:p-8">
        <div className="mx-auto max-w-7xl">
          {/* Header */}
          <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm text-cyan-400">
                <Tag size={16} />
                <span className="font-semibold">
                  Clinic Management
                </span>
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight">
                Offers & Discounts
              </h1>

              <p className="mt-2 text-sm text-slate-400">
                Create and manage special offers for your clinic services.
              </p>
            </div>

            <button
              onClick={openAddModal}
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-cyan-500/20 transition hover:scale-[1.02] hover:shadow-cyan-500/30"
            >
              <Plus size={19} />
              Create New Offer
            </button>
          </div>

          {/* Messages */}
          {message && (
            <div className="mb-5 flex items-center gap-3 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-300">
              <CheckCircle2 size={19} />
              {message}
              <button
                onClick={() => setMessage("")}
                className="ml-auto"
              >
                <X size={17} />
              </button>
            </div>
          )}

          {errorMessage && !showModal && (
            <div className="mb-5 flex items-center gap-3 rounded-xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-300">
              <AlertCircle size={19} />
              {errorMessage}
              <button
                onClick={() => setErrorMessage("")}
                className="ml-auto"
              >
                <X size={17} />
              </button>
            </div>
          )}

          {/* Statistics */}
          <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-white/[0.07] bg-[#111c2d] p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-400">
                    Total Offers
                  </p>
                  <h2 className="mt-2 text-3xl font-extrabold">
                    {offers.length}
                  </h2>
                </div>
                <div className="rounded-xl bg-cyan-400/10 p-3 text-cyan-300">
                  <Layers size={23} />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.07] bg-[#111c2d] p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-400">
                    Active Offers
                  </p>
                  <h2 className="mt-2 text-3xl font-extrabold text-emerald-300">
                    {activeCount}
                  </h2>
                </div>
                <div className="rounded-xl bg-emerald-400/10 p-3 text-emerald-300">
                  <CheckCircle2 size={23} />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.07] bg-[#111c2d] p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-400">
                    Scheduled
                  </p>
                  <h2 className="mt-2 text-3xl font-extrabold text-blue-300">
                    {scheduledCount}
                  </h2>
                </div>
                <div className="rounded-xl bg-blue-400/10 p-3 text-blue-300">
                  <CalendarDays size={23} />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.07] bg-[#111c2d] p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-400">
                    Expired
                  </p>
                  <h2 className="mt-2 text-3xl font-extrabold text-rose-300">
                    {expiredCount}
                  </h2>
                </div>
                <div className="rounded-xl bg-rose-400/10 p-3 text-rose-300">
                  <Clock size={23} />
                </div>
              </div>
            </div>
          </div>

          {/* Search and list */}
          <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#111c2d]">
            <div className="flex flex-col justify-between gap-4 border-b border-white/[0.07] p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-bold">
                  All Offers
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  {filteredOffers.length} offers found
                </p>
              </div>

              <div className="flex gap-2">
                <div className="relative flex-1 sm:w-64">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search offers..."
                    className="w-full rounded-xl border border-white/10 bg-[#0b1220] py-2.5 pl-10 pr-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400/50"
                  />
                </div>

                <button
                  onClick={loadData}
                  disabled={loading}
                  className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5 text-slate-300 transition hover:bg-white/10 disabled:opacity-50"
                  title="Refresh"
                >
                  <RefreshCw
                    size={18}
                    className={loading ? "animate-spin" : ""}
                  />
                </button>
              </div>
            </div>

            {loading ? (
              <div className="flex justify-center py-16">
                <RefreshCw className="h-7 w-7 animate-spin text-cyan-400" />
              </div>
            ) : filteredOffers.length === 0 ? (
              <div className="flex flex-col items-center px-5 py-16 text-center">
                <div className="mb-4 rounded-2xl bg-cyan-400/10 p-5 text-cyan-300">
                  <Gift size={32} />
                </div>
                <h3 className="text-lg font-bold">
                  No offers found
                </h3>
                <p className="mt-2 max-w-sm text-sm text-slate-400">
                  {search
                    ? "Try searching with another title."
                    : "Create your first offer to start giving discounts to your patients."}
                </p>

                {!search && (
                  <button
                    onClick={openAddModal}
                    className="mt-5 flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-cyan-400"
                  >
                    <Plus size={17} />
                    Create Offer
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {filteredOffers.map((offer) => {
                  const status = getOfferStatus(offer);

                  const assignedServices = offer.applies_to_all
                    ? "All services"
                    : services
                        .filter((service) =>
                          offer.service_ids.includes(service.id)
                        )
                        .map((service) => service.name)
                        .join(", ");

                  return (
                    <div
                      key={offer.id}
                      className="p-5 transition hover:bg-white/[0.02] md:p-6"
                    >
                      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                        <div className="flex min-w-0 flex-1 gap-4">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-400/10 text-orange-300">
                            {offer.discount_type === "percentage" ? (
                              <Percent size={23} />
                            ) : (
                              <DollarSign size={23} />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="break-words text-base font-bold text-white">
                                {offer.title}
                              </h3>

                              <span
                                className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${status.style}`}
                              >
                                {status.label}
                              </span>
                            </div>

                            <p className="mt-1 text-sm leading-relaxed text-slate-400">
                              {offer.description}
                            </p>

                            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-400">
                              <span className="flex items-center gap-1.5">
                                <Tag size={14} className="text-orange-300" />
                                {offer.discount_type === "percentage"
                                  ? `${offer.discount_value}% discount`
                                  : `${offer.discount_value} EGP discount`}
                              </span>

                              <span className="flex items-center gap-1.5">
                                <Layers size={14} className="text-cyan-300" />
                                {assignedServices || "No services assigned"}
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-500">
                              <span>
                                Starts: {formatDate(offer.starts_at)}
                              </span>
                              <span>
                                Ends: {formatDate(offer.ends_at)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 border-t border-white/[0.06] pt-4 lg:border-0 lg:pt-0">
                          <button
                            onClick={() => toggleOffer(offer)}
                            disabled={
                              togglingId === offer.id ||
                              deletingId === offer.id
                            }
                            title={
                              offer.is_active
                                ? "Deactivate offer"
                                : "Activate offer"
                            }
                            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition disabled:opacity-50 ${
                              offer.is_active
                                ? "border-amber-400/20 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20"
                                : "border-emerald-400/20 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20"
                            }`}
                          >
                            {togglingId === offer.id ? (
                              <RefreshCw size={15} className="animate-spin" />
                            ) : (
                              <Power size={15} />
                            )}
                            {offer.is_active ? "Disable" : "Enable"}
                          </button>

                          <button
                            onClick={() => openEditModal(offer)}
                            disabled={deletingId === offer.id}
                            className="rounded-lg border border-cyan-400/20 bg-cyan-400/10 p-2 text-cyan-300 transition hover:bg-cyan-400/20 disabled:opacity-50"
                            title="Edit offer"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            onClick={() => deleteOffer(offer)}
                            disabled={
                              deletingId === offer.id ||
                              togglingId === offer.id
                            }
                            className="rounded-lg border border-rose-400/20 bg-rose-400/10 p-2 text-rose-300 transition hover:bg-rose-400/20 disabled:opacity-50"
                            title="Delete offer"
                          >
                            {deletingId === offer.id ? (
                              <RefreshCw
                                size={17}
                                className="animate-spin"
                              />
                            ) : (
                              <Trash2 size={17} />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/70 p-3 backdrop-blur-sm sm:p-5">
          <div className="my-auto max-h-[95vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#111c2d] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#111c2d] px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-xl font-extrabold">
                  {editingOffer ? "Edit Offer" : "Create New Offer"}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Configure your clinic discount.
                </p>
              </div>

              <button
                onClick={closeModal}
                disabled={saving}
                className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              {errorMessage && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-sm text-rose-300">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Title */}
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-300">
                  Offer Title *
                </label>
                <input
                  value={form.title}
                  onChange={(e) => updateForm("title", e.target.value)}
                  placeholder="Example: Summer Special"
                  maxLength={100}
                  className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400/50"
                />
              </div>

              {/* Description */}
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-300">
                  Description *
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    updateForm("description", e.target.value)
                  }
                  placeholder="Describe the offer..."
                  rows={3}
                  maxLength={500}
                  className="w-full resize-none rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400/50"
                />
              </div>

              {/* Discount */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-bold text-slate-300">
                    Discount Type *
                  </label>
                  <select
                    value={form.discount_type}
                    onChange={(e) =>
                      updateForm(
                        "discount_type",
                        e.target.value as "percentage" | "fixed"
                      )
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-sm text-white outline-none focus:border-cyan-400/50"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (EGP)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-bold text-slate-300">
                    Discount Value *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0.01"
                      max={
                        form.discount_type === "percentage"
                          ? 100
                          : undefined
                      }
                      step="0.01"
                      value={form.discount_value}
                      onChange={(e) =>
                        updateForm("discount_value", e.target.value)
                      }
                      placeholder="Enter discount"
                      className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 pr-14 text-sm text-white outline-none focus:border-cyan-400/50"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                      {form.discount_type === "percentage" ? "%" : "EGP"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Applies to */}
              <div>
                <label className="mb-3 block text-xs font-bold text-slate-300">
                  Apply Offer To *
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => updateForm("applies_to_all", true)}
                    className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                      form.applies_to_all
                        ? "border-cyan-400/50 bg-cyan-400/10"
                        : "border-white/10 bg-[#0b1220] hover:border-white/20"
                    }`}
                  >
                    <div className="rounded-lg bg-cyan-400/10 p-2 text-cyan-300">
                      <Layers size={19} />
                    </div>
                    <div>
                      <p className="text-sm font-bold">All Services</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Apply to every service
                      </p>
                    </div>
                    <div className="ml-auto">
                      <div
                        className={`h-4 w-4 rounded-full border-2 ${
                          form.applies_to_all
                            ? "border-cyan-400 bg-cyan-400"
                            : "border-slate-500"
                        }`}
                      />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateForm("applies_to_all", false)}
                    className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                      !form.applies_to_all
                        ? "border-cyan-400/50 bg-cyan-400/10"
                        : "border-white/10 bg-[#0b1220] hover:border-white/20"
                    }`}
                  >
                    <div className="rounded-lg bg-indigo-400/10 p-2 text-indigo-300">
                      <Tag size={19} />
                    </div>
                    <div>
                      <p className="text-sm font-bold">Selected Services</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Choose specific services
                      </p>
                    </div>
                    <div className="ml-auto">
                      <div
                        className={`h-4 w-4 rounded-full border-2 ${
                          !form.applies_to_all
                            ? "border-cyan-400 bg-cyan-400"
                            : "border-slate-500"
                        }`}
                      />
                    </div>
                  </button>
                </div>

                {!form.applies_to_all && (
                  <div className="mt-4 rounded-xl border border-white/10 bg-[#0b1220] p-4">
                    <p className="mb-3 text-xs font-bold text-slate-300">
                      Select Services
                    </p>

                    {services.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No services found.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {services.map((service) => {
                          const selected =
                            form.service_ids.includes(service.id);

                          return (
                            <button
                              key={service.id}
                              type="button"
                              onClick={() => toggleService(service.id)}
                              className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-3 text-left transition ${
                                selected
                                  ? "border-cyan-400/40 bg-cyan-400/10"
                                  : "border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]"
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-white">
                                  {service.name}
                                </p>
                                <p className="mt-1 text-[11px] text-slate-400">
                                  {Number(service.price).toFixed(2)} EGP
                                  {!service.is_active && " • Unavailable"}
                                </p>
                              </div>

                              <div
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                                  selected
                                    ? "border-cyan-400 bg-cyan-400 text-slate-950"
                                    : "border-slate-600"
                                }`}
                              >
                                {selected && (
                                  <CheckCircle2 size={14} />
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <p className="mt-3 text-[11px] text-slate-500">
                      {form.service_ids.length} service(s) selected
                    </p>
                  </div>
                )}
              </div>

              {/* Dates */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-bold text-slate-300">
                    Start Date (Optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={form.starts_at}
                    onChange={(e) =>
                      updateForm("starts_at", e.target.value)
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-3 py-3 text-sm text-white outline-none [color-scheme:dark] focus:border-cyan-400/50"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-bold text-slate-300">
                    End Date (Optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={form.ends_at}
                    onChange={(e) =>
                      updateForm("ends_at", e.target.value)
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-3 py-3 text-sm text-white outline-none [color-scheme:dark] focus:border-cyan-400/50"
                  />
                </div>
              </div>

              {/* Active */}
              <button
                type="button"
                onClick={() =>
                  updateForm("is_active", !form.is_active)
                }
                className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-[#0b1220] p-4 text-left"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    Activate Offer
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Allow this offer to be used when active and within its dates.
                  </p>
                </div>

                <div
                  className={`relative h-6 w-11 rounded-full transition ${
                    form.is_active ? "bg-emerald-500" : "bg-slate-600"
                  }`}
                >
                  <span
                    className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                      form.is_active ? "left-6" : "left-1"
                    }`}
                  />
                </div>
              </button>
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 flex flex-col-reverse gap-3 border-t border-white/10 bg-[#111c2d] p-5 sm:flex-row sm:justify-end sm:px-6">
              <button
                onClick={closeModal}
                disabled={saving}
                className="rounded-xl border border-white/10 px-5 py-3 text-sm font-bold text-slate-300 transition hover:bg-white/[0.05] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                onClick={saveOffer}
                disabled={saving}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-cyan-500/20 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? (
                  <RefreshCw size={17} className="animate-spin" />
                ) : (
                  <Save size={17} />
                )}
                {saving
                  ? "Saving..."
                  : editingOffer
                    ? "Save Changes"
                    : "Create Offer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
