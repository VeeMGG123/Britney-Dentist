
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Star,
  RefreshCw,
  MessageSquare,
  CheckCircle2,
  Clock3,
  XCircle,
  Trash2,
  ShieldCheck,
  AlertCircle,
  UserRound,
  CalendarDays,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import AdminSidebar from "@/app/admin/components/adminsidebar";

type ReviewStatus = "pending" | "approved" | "rejected";

type Review = {
  id: number;
  patient_name: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  approved: boolean | null;
  created_at: string | null;
};

export default function AdminReviewsPage() {
  const router = useRouter();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [error, setError] = useState("");

  const loadReviews = async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      // Check login
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/admin/login");
        return;
      }

      // Check admin
      const { data: admin, error: adminError } = await supabase
        .from("admins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (adminError) {
        console.error("Admin verification error:", {
          message: adminError.message,
          details: adminError.details,
          hint: adminError.hint,
          code: adminError.code,
        });

        setError("Unable to verify admin access.");
        return;
      }

      if (!admin) {
        router.replace("/admin/login");
        return;
      }

      // Load reviews
      const { data, error: reviewsError } = await supabase
        .from("reviews")
        .select(
          "id, patient_name, rating, comment, status, approved, created_at"
        )
        .order("created_at", { ascending: false });

      if (reviewsError) {
        console.error("Reviews loading error:", {
          message: reviewsError.message,
          details: reviewsError.details,
          hint: reviewsError.hint,
          code: reviewsError.code,
        });

        setError(
          reviewsError.message || "Unable to load reviews."
        );

        return;
      }

      setReviews((data || []) as Review[]);
    } catch (err) {
      console.error("Load reviews error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading reviews."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, []);

  const updateReviewStatus = async (
    id: number,
    status: "approved" | "rejected"
  ) => {
    setActionLoading(id);
    setError("");

    try {
      const supabase = createClient();

      const { error } = await supabase
        .from("reviews")
        .update({
          status,
          approved: status === "approved",
        })
        .eq("id", id);

      if (error) {
        console.error("Update review error:", {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        });

        setError(
          error.message || "Failed to update review."
        );

        return;
      }

      setReviews((current) =>
        current.map((review) =>
          review.id === id
            ? {
                ...review,
                status,
                approved: status === "approved",
              }
            : review
        )
      );
    } catch (err) {
      console.error("Update review error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to update review."
      );
    } finally {
      setActionLoading(null);
    }
  };

  const deleteReview = async (id: number) => {
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete this review?"
    );

    if (!confirmed) return;

    setActionLoading(id);
    setError("");

    try {
      const supabase = createClient();

      const { error } = await supabase
        .from("reviews")
        .delete()
        .eq("id", id);

      if (error) {
        console.error("Delete review error:", {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        });

        setError(
          error.message || "Failed to delete review."
        );

        return;
      }

      setReviews((current) =>
        current.filter((review) => review.id !== id)
      );
    } catch (err) {
      console.error("Delete review error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to delete review."
      );
    } finally {
      setActionLoading(null);
    }
  };

  const pendingReviews = reviews.filter(
    (review) => review.status === "pending"
  );

  const approvedReviews = reviews.filter(
    (review) => review.status === "approved"
  );

  const rejectedReviews = reviews.filter(
    (review) => review.status === "rejected"
  );

  const renderStars = (rating: number) => (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={16}
          className={
            star <= rating
              ? "fill-amber-400 text-amber-400"
              : "fill-slate-700 text-slate-700"
          }
        />
      ))}
      <span className="ml-1 text-xs font-semibold text-slate-400">
        {rating}/5
      </span>
    </div>
  );

  const formatDate = (date: string | null) => {
    if (!date) return "Unknown date";

    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const statusStyle = (status: ReviewStatus) => {
    switch (status) {
      case "approved":
        return "border-emerald-500/20 bg-emerald-500/10 text-emerald-400";
      case "rejected":
        return "border-red-500/20 bg-red-500/10 text-red-400";
      default:
        return "border-amber-500/20 bg-amber-500/10 text-amber-400";
    }
  };

  const statusDot = (status: ReviewStatus) => {
    switch (status) {
      case "approved":
        return "bg-emerald-400";
      case "rejected":
        return "bg-red-400";
      default:
        return "bg-amber-400";
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b1220] text-white">
        <AdminSidebar />

        <main className="ml-64 flex min-h-screen items-center justify-center p-6 sm:p-8 lg:p-10">
          <div className="flex w-full max-w-md flex-col items-center justify-center rounded-2xl border border-slate-700/70 bg-[#121e30] p-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/20 bg-cyan-500/10">
              <RefreshCw
                size={27}
                className="animate-spin text-cyan-400"
              />
            </div>

            <p className="mt-5 text-sm font-semibold text-slate-200">
              Loading reviews...
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Please wait while we fetch your records.
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b1220] text-white">
      <AdminSidebar />

      <main className="ml-64 min-h-screen p-6 sm:p-8 lg:p-10">

        {/* Header */}
        <div className="mb-8 flex flex-col justify-between gap-5 border-b border-slate-700/70 pb-8 xl:flex-row xl:items-center">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">
              <MessageSquare size={16} />
              Patient Feedback
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Reviews Management
            </h1>

            <p className="mt-3 text-sm text-slate-400">
              Review and manage patient feedback before it appears on your website.
            </p>
          </div>

          <button
            onClick={loadReviews}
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

        {/* Error */}
        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-5 py-4 text-sm text-red-400">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* Statistics */}
        <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

          {/* All */}
          <div className="group rounded-2xl border border-cyan-500/20 bg-[#172438] p-6 transition hover:border-cyan-500/40">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">
                All Reviews
              </p>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400 transition group-hover:bg-cyan-500/20">
                <MessageSquare size={21} />
              </div>
            </div>

            <p className="mt-4 text-3xl font-extrabold">
              {reviews.length}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Total patient feedback
            </p>
          </div>

          {/* Pending */}
          <div className="group rounded-2xl border border-amber-500/20 bg-[#172438] p-6 transition hover:border-amber-500/40">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">
                Pending
              </p>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400 transition group-hover:bg-amber-500/20">
                <Clock3 size={21} />
              </div>
            </div>

            <p className="mt-4 text-3xl font-extrabold">
              {pendingReviews.length}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Waiting for approval
            </p>
          </div>

          {/* Approved */}
          <div className="group rounded-2xl border border-emerald-500/20 bg-[#172438] p-6 transition hover:border-emerald-500/40">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">
                Approved
              </p>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 transition group-hover:bg-emerald-500/20">
                <CheckCircle2 size={21} />
              </div>
            </div>

            <p className="mt-4 text-3xl font-extrabold">
              {approvedReviews.length}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Published patient reviews
            </p>
          </div>

          {/* Rejected */}
          <div className="group rounded-2xl border border-red-500/20 bg-[#172438] p-6 transition hover:border-red-500/40">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">
                Rejected
              </p>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/10 text-red-400 transition group-hover:bg-red-500/20">
                <XCircle size={21} />
              </div>
            </div>

            <p className="mt-4 text-3xl font-extrabold">
              {rejectedReviews.length}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Declined patient reviews
            </p>
          </div>
        </div>

        {/* Reviews Section */}
        <div className="overflow-hidden rounded-2xl border border-slate-700/70 bg-[#121e30] shadow-xl shadow-black/10">

          {/* Section Header */}
          <div className="flex flex-col justify-between gap-3 border-b border-slate-700/70 px-6 py-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400">
                  <Star size={18} />
                </div>

                <h2 className="text-lg font-bold">
                  Patient Reviews
                </h2>
              </div>

              <p className="mt-2 text-xs text-slate-500">
                Manage, approve, reject, or remove submitted reviews.
              </p>
            </div>

            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-400">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
              {reviews.length} Total Reviews
            </span>
          </div>

          {/* Empty State */}
          {reviews.length === 0 ? (
            <div className="flex min-h-[350px] flex-col items-center justify-center px-6 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-cyan-500/20 bg-cyan-500/10 text-cyan-400">
                <MessageSquare size={34} />
              </div>

              <h3 className="mt-6 text-xl font-bold">
                No Reviews Yet
              </h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">
                Patient reviews will appear here after they are submitted through your website.
              </p>

              <button
                onClick={loadReviews}
                className="mt-6 flex items-center gap-2 rounded-xl border border-slate-700 bg-[#172438] px-5 py-3 text-sm font-semibold text-cyan-400 transition hover:border-cyan-500/40 hover:bg-[#1c3049]"
              >
                <RefreshCw size={16} />
                Check Again
              </button>
            </div>
          ) : (

            /* Reviews List */
            <div className="divide-y divide-slate-700/50">
              {reviews.map((review) => (
                <div
                  key={review.id}
                  className="p-6 transition hover:bg-[#172438]/40 sm:p-7"
                >
                  <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">

                    {/* Review Information */}
                    <div className="min-w-0 flex-1">

                      {/* Patient */}
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                          <UserRound size={21} />
                        </div>

                        <div>
                          <h3 className="font-bold text-white">
                            {review.patient_name}
                          </h3>

                          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                            <CalendarDays size={13} />
                            {formatDate(review.created_at)}
                          </div>
                        </div>

                        <span
                          className={`ml-0 rounded-full border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide ${statusStyle(
                            review.status
                          )}`}
                        >
                          <span
                            className={`mr-2 inline-block h-1.5 w-1.5 rounded-full ${statusDot(
                              review.status
                            )}`}
                          />
                          {review.status}
                        </span>
                      </div>

                      {/* Rating */}
                      <div className="mt-5">
                        {renderStars(review.rating)}
                      </div>

                      {/* Comment */}
                      <div className="mt-4 rounded-xl border border-slate-700/60 bg-[#0b1220]/60 p-4 sm:p-5">
                        <p className="text-sm leading-7 text-slate-300">
                          “{review.comment}”
                        </p>
                      </div>

                      <p className="mt-3 text-[11px] text-slate-600">
                        Review ID: #{review.id}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap gap-2 xl:w-52 xl:shrink-0 xl:flex-col">

                      {review.status !== "approved" && (
                        <button
                          onClick={() =>
                            updateReviewStatus(
                              review.id,
                              "approved"
                            )
                          }
                          disabled={actionLoading === review.id}
                          className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-400 transition hover:border-emerald-500/40 hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50 xl:flex-none"
                        >
                          {actionLoading === review.id ? (
                            <RefreshCw
                              size={16}
                              className="animate-spin"
                            />
                          ) : (
                            <ThumbsUp size={16} />
                          )}
                          Approve
                        </button>
                      )}

                      {review.status !== "rejected" && (
                        <button
                          onClick={() =>
                            updateReviewStatus(
                              review.id,
                              "rejected"
                            )
                          }
                          disabled={actionLoading === review.id}
                          className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-400 transition hover:border-amber-500/40 hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50 xl:flex-none"
                        >
                          {actionLoading === review.id ? (
                            <RefreshCw
                              size={16}
                              className="animate-spin"
                            />
                          ) : (
                            <ThumbsDown size={16} />
                          )}
                          Reject
                        </button>
                      )}

                      <button
                        onClick={() => deleteReview(review.id)}
                        disabled={actionLoading === review.id}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-400 transition hover:border-red-500/40 hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50 xl:flex-none"
                      >
                        {actionLoading === review.id ? (
                          <RefreshCw
                            size={16}
                            className="animate-spin"
                          />
                        ) : (
                          <Trash2 size={16} />
                        )}
                        Delete
                      </button>
                    </div>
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
              Review Management
            </p>
            <p className="mt-1">
              Only approved reviews should appear publicly on your clinic website.
              Rejected reviews remain stored unless you choose to delete them.
            </p>
          </div>
        </div>

      </main>
    </div>
  );
}
