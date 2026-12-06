"use client";

import {
  motion,
  useScroll,
  useTransform,
} from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  UserRound,
  LogOut,
  Settings,
  ChevronDown,
  CalendarDays,
  X,
  Tag,
} from "lucide-react";

type Service = {
  id: number;
  name: string;
  description?: string | null;
  price?: number | string | null;
  duration?: number | null;
  is_active: boolean;
};

type Offer = {
  id: number;
  title: string;
  description: string;
  discount_type: "percentage" | "fixed";
  discount_value: number | string;
  applies_to_all: boolean;
  created_at: string;
  serviceIds: number[];
};

type Appointment = {
  id: number;
  appointment_date: string;
  appointment_time: string;
  status: string;
  service_price: number | string | null;
  final_price: number | string | null;
  offer_name: string | null;
  services: { name: string } | { name: string }[] | null;
};

type WorkingHour = {
  id: number;
  day_of_week: number;
  day_name: string;
  is_open: boolean;
  start_time: string;
  end_time: string;
  slot_duration: number;
};

type BookedTimeRow = { appointment_time: string | null };

type Review = {
  id: number;
  patient_name: string;
  rating: number;
  comment: string;
  created_at: string | null;
};

type CurrentUser = {
  id: string;
  email: string;
  fullName: string;
};

const faqs = [
  {
    question: "HOW DO I BOOK AN APPOINTMENT?",
    answer:
      "Choose your preferred service and date in the booking section. Our team will confirm your appointment shortly after.",
  },
  {
    question: "DO YOU OFFER A FIRST CONSULTATION?",
    answer:
      "Yes. Your first visit includes a detailed consultation so we can understand your needs and recommend the right treatment.",
  },
  {
    question: "HOW LONG DOES A SMILE DESIGN TAKE?",
    answer:
      "Treatment time depends on your individual case. During your consultation, the doctor will explain the expected timeline clearly.",
  },
  {
    question: "DO YOU ACCEPT EMERGENCY CASES?",
    answer:
      "Yes. Contact the clinic directly and our team will do their best to arrange the earliest available appointment.",
  },
];

function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 45 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function generateTimeSlots(
  startTime: string,
  endTime: string,
  duration: number
) {
  const slots: string[] = [];
  if (!startTime || !endTime || !duration || duration <= 0) return slots;

  const [startHour, startMinute] = startTime
    .slice(0, 5)
    .split(":")
    .map(Number);
  const [endHour, endMinute] = endTime.slice(0, 5).split(":").map(Number);

  if (
    [startHour, startMinute, endHour, endMinute].some(Number.isNaN)
  ) {
    return slots;
  }

  let currentMinutes = startHour * 60 + startMinute;
  const endMinutes = endHour * 60 + endMinute;

  while (currentMinutes + duration <= endMinutes) {
    slots.push(
      `${String(Math.floor(currentMinutes / 60)).padStart(2, "0")}:${String(
        currentMinutes % 60
      ).padStart(2, "0")}`
    );
    currentMinutes += duration;
  }

  return slots;
}

function formatTime(time: string) {
  const [hoursString, minutesString] = time.slice(0, 5).split(":");
  const hours = Number(hoursString);
  const minutes = Number(minutesString);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return time;

  const period = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;
  return `${String(displayHour).padStart(2, "0")}:${String(
    minutes
  ).padStart(2, "0")} ${period}`;
}

function formatReviewDate(date: string | null) {
  if (!date) return "";
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return "";
  return parsedDate.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function money(value: number | string | null | undefined) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Price unavailable";
  return `${amount.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })} EGP`;
}

function getAppointmentServiceName(
  services: Appointment["services"]
) {
  if (Array.isArray(services)) return services[0]?.name || "Dental service";
  return services?.name || "Dental service";
}

function getStatusLabel(status: string) {
  return status
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function HomePage() {
  const router = useRouter();
  const heroRef = useRef<HTMLElement>(null);
  const bookingRef = useRef<HTMLDivElement>(null);

  const [services, setServices] = useState<Service[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(
    null
  );
  const [offers, setOffers] = useState<Offer[]>([]);
  const [offersLoading, setOffersLoading] = useState(true);

  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");

  const [workingHours, setWorkingHours] = useState<WorkingHour[]>([]);
  const [bookedTimes, setBookedTimes] = useState<string[]>([]);
  const [loadingTimes, setLoadingTimes] = useState(false);
  const [workingHoursLoading, setWorkingHoursLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState("");

  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const [appointmentsOpen, setAppointmentsOpen] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [appointmentsError, setAppointmentsError] = useState("");

  const [submitted, setSubmitted] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");

  const [reviewName, setReviewName] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [todayString, setTodayString] = useState("");

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const imageY = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);
  const imageScale = useTransform(scrollYProgress, [0, 1], [1, 1.12]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  const getServiceOffer = (serviceId: number) =>
    offers.find(
      (offer) =>
        offer.applies_to_all || offer.serviceIds.includes(serviceId)
    ) || null;

  const getServicePrice = (service: Service) =>
    Math.max(0, Number(service.price) || 0);

  const getFinalPrice = (service: Service) => {
    const originalPrice = getServicePrice(service);
    const offer = getServiceOffer(service.id);
    if (!offer) return originalPrice;

    const discount = Number(offer.discount_value) || 0;
    if (offer.discount_type === "percentage") {
      return Math.max(
        0,
        Number((originalPrice * (1 - discount / 100)).toFixed(2))
      );
    }
    return Math.max(0, originalPrice - discount);
  };

  const selectedService =
    services.find((service) => service.id === selectedServiceId) || null;
  const selectedServiceOffer = selectedService
    ? getServiceOffer(selectedService.id)
    : null;

  const activeOffers = offers.filter(
    (offer) =>
      offer.applies_to_all ||
      services.some(
        (service) =>
          service.is_active && offer.serviceIds.includes(service.id)
      )
  );

  useEffect(() => {
    const supabase = createClient();
    let mounted = true;

    const loadCurrentUser = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!mounted) return;
        if (!user) {
          setCurrentUser(null);
          return;
        }

        const { data: profile, error } = await supabase
          .from("users")
          .select("full_name")
          .eq("id", user.id)
          .maybeSingle();

        if (error) console.error("Account profile error:", error);

        if (mounted) {
          setCurrentUser({
            id: user.id,
            email: user.email || "",
            fullName:
              profile?.full_name?.trim() ||
              user.user_metadata?.full_name ||
              "My Account",
          });
        }
      } catch (error) {
        console.error("Could not load signed-in account:", error);
        if (mounted) setCurrentUser(null);
      } finally {
        if (mounted) setAuthLoading(false);
      }
    };

    void loadCurrentUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setCurrentUser(null);
        setAuthLoading(false);
        return;
      }
      Promise.resolve().then(() => void loadCurrentUser());
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const today = new Date();
    setTodayString(
      `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
        2,
        "0"
      )}-${String(today.getDate()).padStart(2, "0")}`
    );
  }, []);

  /* LOAD SERVICES, INCLUDING UNAVAILABLE SERVICES */
  useEffect(() => {
    let mounted = true;

    const loadServices = async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("services")
          .select("id, name, description, price, duration, is_active")
          .order("id", { ascending: true });

        if (error) throw error;
        if (!mounted) return;

        const serviceData = (data || []) as Service[];
        setServices(serviceData);

        setSelectedServiceId((current) => {
          if (
            current !== null &&
            serviceData.some(
              (service) => service.id === current && service.is_active
            )
          ) {
            return current;
          }
          return serviceData.find((service) => service.is_active)?.id ?? null;
        });
      } catch (error) {
        console.error("Services error:", error);
        if (mounted) {
          setBookingError("Could not load services. Please refresh the page.");
        }
      }
    };

    void loadServices();
    return () => {
      mounted = false;
    };
  }, []);

  /* LOAD ACTIVE OFFERS AND THEIR SERVICE LINKS */
  useEffect(() => {
    let mounted = true;

    const loadOffers = async () => {
      setOffersLoading(true);
      try {
        const supabase = createClient();
        const { data: offerRows, error: offersError } = await supabase
          .from("offers")
          .select(
            "id, title, description, discount_type, discount_value, applies_to_all, created_at"
          )
          .eq("is_active", true)
          .or(
            `starts_at.is.null,starts_at.lte.${new Date().toISOString()}`
          )
          .or(`ends_at.is.null,ends_at.gt.${new Date().toISOString()}`)
          .order("created_at", { ascending: false });

        if (offersError) throw offersError;

        const ids = (offerRows || []).map((offer) => offer.id);
        let links: { offer_id: number; service_id: number }[] = [];

        if (ids.length > 0) {
          const { data: linkRows, error: linksError } = await supabase
            .from("offer_services")
            .select("offer_id, service_id")
            .in("offer_id", ids);

          if (linksError) throw linksError;
          links = linkRows || [];
        }

        if (!mounted) return;

        setOffers(
          (offerRows || []).map((offer) => ({
            ...offer,
            serviceIds: links
              .filter((link) => link.offer_id === offer.id)
              .map((link) => link.service_id),
          })) as Offer[]
        );
      } catch (error) {
        console.error("Offers error:", error);
        if (mounted) setOffers([]);
      } finally {
        if (mounted) setOffersLoading(false);
      }
    };

    void loadOffers();
    return () => {
      mounted = false;
    };
  }, []);

  /* LOAD WORKING HOURS */
  useEffect(() => {
    let mounted = true;

    const loadWorkingHours = async () => {
      setWorkingHoursLoading(true);
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("working_hours")
          .select(
            "id, day_of_week, day_name, is_open, start_time, end_time, slot_duration"
          )
          .order("day_of_week", { ascending: true });

        if (error) throw error;
        if (mounted) {
          setWorkingHours((data || []) as WorkingHour[]);
          setAvailabilityError("");
        }
      } catch (error) {
        console.error("Working hours error:", error);
        if (mounted) {
          setWorkingHours([]);
          setAvailabilityError(
            "Could not load clinic working hours. Please refresh the page."
          );
        }
      } finally {
        if (mounted) setWorkingHoursLoading(false);
      }
    };

    void loadWorkingHours();
    return () => {
      mounted = false;
    };
  }, []);

  /* LOAD APPROVED REVIEWS */
  useEffect(() => {
    let mounted = true;

    const loadReviews = async () => {
      setReviewsLoading(true);
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("reviews")
          .select("id, patient_name, rating, comment, created_at")
          .eq("status", "approved")
          .eq("approved", true)
          .order("created_at", { ascending: false });

        if (error) throw error;
        if (mounted) setReviews((data || []) as Review[]);
      } catch (error) {
        console.error("Reviews error:", error);
        if (mounted) setReviews([]);
      } finally {
        if (mounted) setReviewsLoading(false);
      }
    };

    void loadReviews();
    return () => {
      mounted = false;
    };
  }, []);

  /* LOAD BOOKED TIMES */
  useEffect(() => {
    let cancelled = false;

    const loadBookedTimes = async () => {
      if (!selectedDate) {
        setBookedTimes([]);
        setSelectedTime("");
        setLoadingTimes(false);
        setAvailabilityError("");
        return;
      }

      const dateObject = new Date(`${selectedDate}T12:00:00`);
      const selectedWorkingHour =
        workingHours.find(
          (day) => day.day_of_week === dateObject.getDay()
        ) || null;

      if (!selectedWorkingHour || !selectedWorkingHour.is_open) {
        setBookedTimes([]);
        setSelectedTime("");
        setLoadingTimes(false);
        setAvailabilityError("");
        return;
      }

      setLoadingTimes(true);
      setBookedTimes([]);
      setSelectedTime("");
      setAvailabilityError("");

      try {
        const supabase = createClient();
        const { data, error } = await supabase.rpc("get_booked_times", {
          p_date: selectedDate,
        });

        if (error) throw error;
        if (!cancelled) {
          const rows = (data || []) as BookedTimeRow[];
          setBookedTimes(
            rows
              .map((row) =>
                row.appointment_time
                  ? row.appointment_time.slice(0, 5)
                  : null
              )
              .filter((time): time is string => Boolean(time))
          );
          setAvailabilityError("");
        }
      } catch (error) {
        console.error("Availability error:", error);
        if (!cancelled) {
          setAvailabilityError(
            "Could not load available times. Please try again."
          );
        }
      } finally {
        if (!cancelled) setLoadingTimes(false);
      }
    };

    void loadBookedTimes();
    return () => {
      cancelled = true;
    };
  }, [selectedDate, workingHours]);

  const workingHourForSelectedDate = (() => {
    if (!selectedDate) return null;
    const date = new Date(`${selectedDate}T12:00:00`);
    return (
      workingHours.find((day) => day.day_of_week === date.getDay()) || null
    );
  })();

  const selectedDateIsWorkingDay = selectedDate
    ? Boolean(workingHourForSelectedDate?.is_open)
    : true;

  const generatedTimesForDate =
    workingHourForSelectedDate?.is_open
      ? generateTimeSlots(
          workingHourForSelectedDate.start_time,
          workingHourForSelectedDate.end_time,
          workingHourForSelectedDate.slot_duration
        )
      : [];

  const availableTimesForDate = generatedTimesForDate.filter(
    (time) => !bookedTimes.includes(time)
  );

  const loadMyAppointments = async () => {
    if (!currentUser) return;

    setAppointmentsOpen(true);
    setAppointmentsLoading(true);
    setAppointmentsError("");

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("appointments")
        .select(
          "id, appointment_date, appointment_time, status, service_price, final_price, offer_name, services(name)"
        )
        .eq("user_id", currentUser.id)
        .order("appointment_date", { ascending: false });

      if (error) throw error;
      setAppointments((data || []) as Appointment[]);
    } catch (error) {
      console.error("My appointments error:", error);
      setAppointmentsError(
        "Could not load your appointments. Please try again."
      );
      setAppointments([]);
    } finally {
      setAppointmentsLoading(false);
    }
  };

  /* SUBMIT REVIEW */
  const handleReviewSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setReviewError("");

    if (!reviewName.trim()) {
      setReviewError("Please enter your name.");
      return;
    }
    if (!reviewComment.trim()) {
      setReviewError("Please write your review.");
      return;
    }
    if (reviewRating < 1 || reviewRating > 5) {
      setReviewError("Please choose a rating from 1 to 5 stars.");
      return;
    }

    setReviewLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("reviews").insert({
        patient_name: reviewName.trim(),
        rating: reviewRating,
        comment: reviewComment.trim(),
        status: "pending",
        approved: false,
      });

      if (error) throw error;
      setReviewSubmitted(true);
      setReviewName("");
      setReviewRating(5);
      setReviewComment("");
    } catch (error) {
      console.error("Review submit error:", error);
      setReviewError(
        error instanceof Error
          ? error.message
          : "Could not submit your review. Please try again."
      );
    } finally {
      setReviewLoading(false);
    }
  };

  const scrollToBooking = async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push(`/log-in?next=${encodeURIComponent("/#booking")}`);
      return;
    }

    const { data: profile, error } = await supabase
      .from("users")
      .select("full_name, phone, age")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      console.error("Could not verify booking profile:", error);
      setBookingError("Could not load your account details. Please try again.");
      return;
    }

    const profileComplete =
      Boolean(profile?.full_name?.trim()) &&
      Boolean(profile?.phone?.trim()) &&
      profile?.age !== null &&
      profile?.age !== undefined;

    if (!profileComplete) {
      router.push(`/complete-profile?next=${encodeURIComponent("/#booking")}`);
      return;
    }

    bookingRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  /* BOOK APPOINTMENT */
  const handleBooking = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setBookingError("");

    if (loadingTimes) {
      setBookingError("Please wait while we check available times.");
      return;
    }

    setBookingLoading(true);

    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.push(`/log-in?next=${encodeURIComponent("/#booking")}`);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("users")
        .select("full_name, phone, age")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        throw new Error("Could not load your account details. Please try again.");
      }

      const fullName = profile?.full_name?.trim() || "";
      const phone = profile?.phone?.trim() || "";
      const profileComplete =
        Boolean(fullName) &&
        Boolean(phone) &&
        profile?.age !== null &&
        profile?.age !== undefined;

      if (!profileComplete) {
        router.push(`/complete-profile?next=${encodeURIComponent("/#booking")}`);
        return;
      }

      if (!selectedServiceId) throw new Error("Please select an available service.");
      if (!selectedDate) throw new Error("Please select an appointment date.");
      if (!selectedTime) throw new Error("Please select an available time.");

      if (todayString && selectedDate < todayString) {
        throw new Error("Please select today or a future date.");
      }

      /* RECHECK SERVICE ACTIVE STATUS BEFORE INSERT */
      const { data: latestService, error: latestServiceError } = await supabase
        .from("services")
        .select("id, is_active")
        .eq("id", selectedServiceId)
        .maybeSingle();

      if (latestServiceError) {
        throw new Error("Could not verify service availability. Please try again.");
      }
      if (!latestService || latestService.is_active !== true) {
        setServices((current) =>
          current.map((service) =>
            service.id === selectedServiceId
              ? { ...service, is_active: false }
              : service
          )
        );
        setSelectedServiceId(
          services.find(
            (service) => service.is_active && service.id !== selectedServiceId
          )?.id ?? null
        );
        throw new Error(
          "This service is currently unavailable. Please choose another service."
        );
      }

      const dateObject = new Date(`${selectedDate}T12:00:00`);
      const selectedWorkingHour =
        workingHours.find(
          (day) => day.day_of_week === dateObject.getDay()
        ) || null;

      if (!selectedWorkingHour || !selectedWorkingHour.is_open) {
        throw new Error(
          "The clinic is closed on this day. Please choose another date."
        );
      }

      const validTimes = generateTimeSlots(
        selectedWorkingHour.start_time,
        selectedWorkingHour.end_time,
        selectedWorkingHour.slot_duration
      );

      if (!validTimes.includes(selectedTime)) {
        throw new Error("The selected time is not available.");
      }
      if (bookedTimes.includes(selectedTime)) {
        throw new Error(
          "Sorry, this time has just been booked. Please choose another time."
        );
      }
      if (!availableTimesForDate.includes(selectedTime)) {
        throw new Error(
          "The selected time is no longer available. Please choose another time."
        );
      }

      const { data: latestBookedTimes, error: latestAvailabilityError } =
        await supabase.rpc("get_booked_times", {
          p_date: selectedDate,
        });

      if (latestAvailabilityError) {
        throw new Error(
          "Could not verify appointment availability. Please try again."
        );
      }

      const latestBlockedTimes = ((latestBookedTimes || []) as BookedTimeRow[])
        .map((row) =>
          row.appointment_time ? row.appointment_time.slice(0, 5) : null
        )
        .filter((time): time is string => Boolean(time));

      if (latestBlockedTimes.includes(selectedTime)) {
        throw new Error(
          "Sorry, this time has just been booked. Please choose another time."
        );
      }

      /* Prices and offer are intentionally calculated by the database trigger. */
      const { error } = await supabase.from("appointments").insert({
        user_id: user.id,
        patient_name: fullName,
        phone,
        email: user.email || null,
        service_id: selectedServiceId,
        appointment_date: selectedDate,
        appointment_time: selectedTime,
        status: "pending",
      });

      if (error) {
        if (error.code === "23505") {
          setBookedTimes((current) =>
            current.includes(selectedTime)
              ? current
              : [...current, selectedTime]
          );
          throw new Error(
            "Sorry, this time has just been booked. Please choose another time."
          );
        }

        if (
          error.message?.toLowerCase().includes("unavailable") ||
          error.message?.toLowerCase().includes("currently unavailable")
        ) {
          throw new Error(
            "This service is currently unavailable. Please choose another service."
          );
        }

        console.error("Appointment insert error:", error);
        throw new Error(
          error.message || "Could not create appointment. Please try again."
        );
      }

      setSubmitted(true);
      setBookingError("");
    } catch (error) {
      console.error("Booking error:", error);
      setBookingError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <main className="min-h-screen overflow-hidden bg-[#F5F7FF] text-[#171A2B] selection:bg-[#294CFF] selection:text-white">
      {/* NAVIGATION */}
      <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 md:px-6">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between rounded-2xl border border-white/70 bg-[#F5F7FF]/90 px-5 py-3 shadow-[0_12px_50px_rgba(24,34,85,0.08)] backdrop-blur-xl md:px-7">
          <a href="#home" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#294CFF] text-sm font-black text-white">B</span>
            <span className="text-sm font-extrabold tracking-[-0.06em]">DR. BRITNEY<span className="text-[#294CFF]">.</span></span>
          </a>

          <nav className="hidden items-center gap-8 text-[11px] font-bold text-[#62677D] lg:flex">
            <a href="#services" className="transition hover:text-[#294CFF]">Treatments</a>
            <a href="#doctor" className="transition hover:text-[#294CFF]">Your Dentist</a>
            <a href="#reviews" className="transition hover:text-[#294CFF]">Patient Stories</a>
            <a href="#faq" className="transition hover:text-[#294CFF]">FAQs</a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={scrollToBooking}
              className="rounded-xl bg-[#294CFF] px-3 py-3 text-[9px] font-extrabold text-white shadow-lg shadow-[#294CFF]/20 transition hover:-translate-y-0.5 hover:bg-[#1838E8] sm:px-4 md:px-6 md:text-[10px]"
            >
              BOOK A VISIT <span className="ml-1">↗</span>
            </button>

            {authLoading ? (
              <div className="h-10 w-10 animate-pulse rounded-full bg-[#E2E7FF]" />
            ) : currentUser ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((open) => !open)}
                  aria-label="Open account menu"
                  aria-expanded={profileMenuOpen}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DCE1F8] bg-white text-[#294CFF] shadow-sm transition hover:border-[#294CFF] hover:bg-[#E9EDFF]"
                >
                  <UserRound size={19} />
                  <ChevronDown size={11} className="ml-[-2px] mt-4" />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 top-12 z-[60] w-64 overflow-hidden rounded-2xl border border-[#E3E6F1] bg-white p-2 text-[#171A2B] shadow-2xl">
                    <div className="border-b border-[#EDF0FA] px-3 py-3">
                      <p className="truncate text-sm font-extrabold">{currentUser.fullName}</p>
                      <p className="mt-1 truncate text-xs text-[#858A9D]">{currentUser.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        router.push("/profile");
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-xs font-bold text-[#454B63] transition hover:bg-[#F0F2FB] hover:text-[#294CFF]"
                    >
                      <Settings size={16} /> Edit Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        void loadMyAppointments();
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-xs font-bold text-[#454B63] transition hover:bg-[#F0F2FB] hover:text-[#294CFF]"
                    >
                      <CalendarDays size={16} /> My Appointments
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const supabase = createClient();
                        const { error } = await supabase.auth.signOut();
                        if (error) {
                          console.error("Logout error:", error);
                          return;
                        }
                        setCurrentUser(null);
                        setProfileMenuOpen(false);
                        router.refresh();
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-xs font-bold text-red-600 transition hover:bg-red-50"
                    >
                      <LogOut size={16} /> Log Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => router.push("/sign-in")}
                  className="rounded-xl border border-[#DCE1F8] bg-white px-2.5 py-3 text-[9px] font-extrabold text-[#294CFF] transition hover:bg-[#E9EDFF] sm:px-3"
                >
                  SIGN IN
                </button>
                <button
                  type="button"
                  onClick={() => router.push(`/log-in?next=${encodeURIComponent("/#booking")}`)}
                  className="rounded-xl bg-[#171A2B] px-2.5 py-3 text-[9px] font-extrabold text-white transition hover:bg-[#294CFF] sm:px-3"
                >
                  LOG IN
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MY APPOINTMENTS MODAL */}
      {appointmentsOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#101426]/65 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setAppointmentsOpen(false);
            }
          }}
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-[1.7rem] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EDF0FA] px-5 py-5 md:px-7">
              <div>
                <p className="text-[9px] font-extrabold uppercase tracking-[.18em] text-[#294CFF]">Your account</p>
                <h2 className="mt-1 text-2xl font-black tracking-[-.05em]">My Appointments</h2>
              </div>
              <button
                type="button"
                aria-label="Close appointments"
                onClick={() => setAppointmentsOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0F2FB] text-[#62677D] transition hover:bg-[#E3E8FF] hover:text-[#294CFF]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[calc(85vh-90px)] space-y-3 overflow-y-auto p-5 md:p-7">
              {appointmentsLoading ? (
                <div className="py-12 text-center text-sm text-[#858A9D]">Loading your appointments...</div>
              ) : appointmentsError ? (
                <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{appointmentsError}</div>
              ) : appointments.length === 0 ? (
                <div className="rounded-2xl bg-[#F5F7FF] px-5 py-12 text-center">
                  <CalendarDays className="mx-auto text-[#294CFF]" size={30} />
                  <p className="mt-4 font-extrabold text-[#171A2B]">No appointments yet</p>
                  <p className="mt-2 text-sm text-[#858A9D]">Your booking requests will appear here.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setAppointmentsOpen(false);
                      void scrollToBooking();
                    }}
                    className="mt-5 rounded-xl bg-[#294CFF] px-5 py-3 text-xs font-extrabold text-white"
                  >
                    BOOK A VISIT
                  </button>
                </div>
              ) : (
                appointments.map((appointment) => {
                  const original = Number(appointment.service_price);
                  const final = Number(appointment.final_price);
                  const hasPrice =
                    Number.isFinite(original) && Number.isFinite(final);
                  return (
                    <article key={appointment.id} className="rounded-2xl border border-[#E5E8F5] bg-white p-4 md:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-black text-[#171A2B]">{getAppointmentServiceName(appointment.services)}</h3>
                          <p className="mt-1 text-xs text-[#858A9D]">Appointment #{appointment.id}</p>
                        </div>
                        <span className="rounded-full bg-[#E9EDFF] px-3 py-1.5 text-[10px] font-extrabold text-[#294CFF]">
                          {getStatusLabel(appointment.status)}
                        </span>
                      </div>
                      <div className="mt-4 grid gap-3 border-t border-[#EDF0FA] pt-4 text-xs sm:grid-cols-2">
                        <p className="text-[#858A9D]"><strong className="text-[#454B63]">Date:</strong> {appointment.appointment_date}</p>
                        <p className="text-[#858A9D]"><strong className="text-[#454B63]">Time:</strong> {formatTime(appointment.appointment_time)}</p>
                        {hasPrice && (
                          <div className="sm:col-span-2">
                            <p className="text-[#858A9D]">
                              <strong className="text-[#454B63]">Original price:</strong>{" "}
                              <span className={final < original ? "line-through" : ""}>{money(original)}</span>
                            </p>
                            <p className="mt-1 font-extrabold text-[#294CFF]">
                              Final price: {money(final)}
                            </p>
                            {appointment.offer_name && (
                              <p className="mt-1 text-[#5B812E]">Offer applied: {appointment.offer_name}</p>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* FLOATING ACTIVE OFFERS */}
      {activeOffers.length > 0 && (
        <div className="fixed right-3 top-24 z-40 flex w-[calc(100%-24px)] max-w-[360px] flex-col gap-3 md:right-6 md:top-28">
          {activeOffers.map((offer) => (
            <motion.div
              key={offer.id}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
              className="relative flex items-center gap-3 rounded-2xl border border-[#D8E6B9] bg-[#DDF5B7] p-4 text-[#263B16] shadow-[0_15px_45px_rgba(24,34,85,0.18)]"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/75 text-[#294CFF]">
                <Tag size={19} />
              </span>

              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-extrabold uppercase tracking-[.15em] text-[#557A2B]">
                  Limited active offer
                </p>
                <h2 className="mt-1 truncate text-sm font-black">
                  {offer.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-[#536B3B]">
                  {offer.description}
                </p>
              </div>

              <div className="shrink-0 rounded-xl bg-white/75 px-3 py-3 text-center">
                <span className="text-sm font-black text-[#294CFF]">
                  {offer.discount_type === "percentage"
                    ? `${Number(offer.discount_value)}% OFF`
                    : `${money(offer.discount_value)} OFF`}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      )}


      {/* HERO */}
      <section
        id="home"
        ref={heroRef}
         className="relative isolate overflow-hidden px-4 pb-12 pt-28 md:px-8 md:pb-20 md:pt-32"
        >
        <div className="pointer-events-none absolute -right-40 top-10 h-[550px] w-[550px] rounded-full bg-[#C9D2FF] blur-[2px]" />
        <div className="pointer-events-none absolute -left-32 bottom-0 h-80 w-80 rounded-full bg-[#DDF5B7] blur-[2px]" />
        <div className="relative mx-auto grid max-w-[1380px] items-center gap-10 lg:grid-cols-[1.03fr_.97fr] lg:gap-8">
          <motion.div style={{ opacity: heroOpacity }} className="relative z-10 py-8 md:py-14">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#DCE1F8] bg-white/80 px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-[#294CFF]">
              <span className="h-2 w-2 rounded-full bg-[#9BCB4A]" /> Modern dental care, made personal
            </div>
            <h1 className="max-w-[760px] text-[17vw] font-black leading-[.83] tracking-[-.095em] sm:text-[14vw] lg:text-[7.7rem]">
              A BETTER<br /><span className="text-[#294CFF]">SMILE</span><span className="text-[#A7D957]">.</span><br />STARTS HERE
            </h1>
            <p className="mt-8 max-w-lg text-sm leading-7 text-[#62677D] md:text-base">
              Thoughtful dentistry, modern techniques and a calm experience designed around you. Feel confident at every step of your smile journey.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <button onClick={scrollToBooking} className="rounded-xl bg-[#294CFF] px-7 py-4 text-xs font-extrabold text-white shadow-xl shadow-[#294CFF]/20 transition hover:-translate-y-1 hover:bg-[#1838E8]">Schedule your visit ↗</button>
              <a href="#services" className="rounded-xl border border-[#D7DDF5] bg-white px-7 py-4 text-xs font-extrabold text-[#252A43] transition hover:border-[#294CFF] hover:text-[#294CFF]">Explore treatments</a>
            </div>
            <div className="mt-12 flex flex-wrap items-center gap-6 border-t border-[#DDE2F5] pt-7">
              <div><div className="text-2xl font-black tracking-tight">4.9<span className="text-[#294CFF]">/5</span></div><div className="mt-1 text-[9px] font-bold uppercase tracking-[.14em] text-[#8B90A4]">Patient rating</div></div>
              <div className="h-10 w-px bg-[#DDE2F5]" />
              <div><div className="text-2xl font-black tracking-tight">12<span className="text-[#294CFF]">+</span></div><div className="mt-1 text-[9px] font-bold uppercase tracking-[.14em] text-[#8B90A4]">Years experience</div></div>
              <div className="h-10 w-px bg-[#DDE2F5]" />
              <div><div className="text-2xl font-black tracking-tight">2.5K<span className="text-[#294CFF]">+</span></div><div className="mt-1 text-[9px] font-bold uppercase tracking-[.14em] text-[#8B90A4]">Smiles cared for</div></div>
            </div>
          </motion.div>

          <div className="relative mx-auto w-full max-w-[620px] lg:ml-auto">
            <motion.div style={{ y: imageY, scale: imageScale }} className="relative overflow-hidden rounded-[2.2rem] bg-[#DCE3FF] shadow-[0_30px_90px_rgba(41,76,255,.18)]">
              <img src="https://images.unsplash.com/photo-1606811971618-4486d14f3f99?auto=format&fit=crop&w=1500&q=90" alt="Modern dental clinic" className="aspect-[.92/1] w-full object-cover object-center" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#101B54]/45 via-transparent to-white/10" />
              <div className="absolute left-5 top-5 rounded-2xl bg-white/90 px-4 py-3 shadow-lg backdrop-blur">
                <div className="text-[9px] font-extrabold uppercase tracking-[.16em] text-[#8B90A4]">Your comfort comes first</div>
                <div className="mt-1 text-sm font-black text-[#171A2B]">Care that feels different.</div>
              </div>
              <div className="absolute bottom-5 right-5 flex h-20 w-20 rotate-6 flex-col items-center justify-center rounded-2xl bg-[#B6E56A] text-center text-[#1B2A12] shadow-xl">
                <span className="text-2xl font-black leading-none">01</span><span className="mt-1 text-[8px] font-extrabold uppercase tracking-wider">Smile first</span>
              </div>
            </motion.div>
            <div className="absolute -bottom-5 -left-5 -z-10 h-36 w-36 rounded-[2rem] border-[12px] border-[#DCE3FF]" />
          </div>
        </div>
      </section>

      {/* TRUST STRIP */}
      <section className="border-y border-[#E2E6F5] bg-white py-5">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-center gap-x-10 gap-y-3 px-5 text-center text-[10px] font-extrabold uppercase tracking-[.16em] text-[#7D8399] md:justify-between">
          <span>✦ Patient-first approach</span><span>✦ Modern techniques</span><span>✦ Clear treatment plans</span><span>✦ Comfortable visits</span>
        </div>
      </section>

      {/* INTRO */}
      <section className="px-4 py-20 md:px-8 md:py-32">
        <div className="mx-auto grid max-w-[1380px] gap-12 lg:grid-cols-[.9fr_1.1fr] lg:items-end">
          <Reveal>
            <p className="mb-5 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#294CFF]">A fresh approach to dentistry</p>
            <h2 className="text-[13vw] font-black leading-[.86] tracking-[-.09em] sm:text-[10vw] lg:text-[7rem]">MORE THAN<br /><span className="text-[#294CFF]">A SMILE.</span></h2>
          </Reveal>
          <Reveal delay={0.12}>
            <div className="grid gap-6 sm:grid-cols-[1fr_auto] sm:items-end">
              <p className="max-w-xl text-lg leading-8 text-[#62677D]">We believe great dental care starts with listening. Every visit is built around your needs, with clear guidance and a plan that makes you feel informed and comfortable.</p>
              <a href="#doctor" className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DDF5B7] text-2xl font-bold text-[#294CFF] transition hover:rotate-12">↘</a>
            </div>
          </Reveal>
        </div>
      </section>

      {/* SERVICES */}
      <section id="services" className="bg-[#E9EDFF] px-4 py-20 md:px-8 md:py-32">
        <div className="mx-auto max-w-[1380px]">
          <Reveal>
            <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div><p className="mb-4 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#294CFF]">What we can do for you</p><h2 className="text-[13vw] font-black leading-[.85] tracking-[-.09em] sm:text-[9vw] lg:text-[6.5rem]">OUR TREATMENTS<span className="text-[#A7D957]">.</span></h2></div>
              <p className="max-w-sm text-sm leading-7 text-[#737A93]">Explore our dental services and find the care that fits your goals.</p>
            </div>
          </Reveal>

          {services.length === 0 ? (
            <div className="rounded-3xl border border-[#D7DDF5] bg-white p-10 text-center text-sm text-[#7D8399]">Loading services...</div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {services.map((service, index) => {
                const offer = getServiceOffer(service.id);
                const originalPrice = getServicePrice(service);
                const finalPrice = getFinalPrice(service);
                return (
                  <Reveal key={service.id} delay={index * 0.05}>
                    <motion.article
                      whileHover={service.is_active ? { y: -7 } : undefined}
                      className={`group flex h-full min-h-[290px] flex-col rounded-[1.7rem] border p-6 shadow-[0_12px_35px_rgba(35,55,140,.05)] transition md:p-8 ${
                        service.is_active
                          ? "border-white bg-white hover:shadow-[0_24px_55px_rgba(35,55,140,.12)]"
                          : "border-[#E1E3EB] bg-[#F8F8FB] opacity-75"
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-xl font-black ${index % 3 === 0 ? "bg-[#DDF5B7] text-[#35551B]" : index % 3 === 1 ? "bg-[#DCE3FF] text-[#294CFF]" : "bg-[#FFE3DC] text-[#D66D54]"}`}>{["✦", "＋", "◌", "✧", "⌁"][index % 5]}</span>
                        {service.is_active ? (
                          <span className="text-xs font-black text-[#C2C7D8]">{String(index + 1).padStart(2, "0")}</span>
                        ) : (
                          <span className="rounded-full bg-red-100 px-3 py-1.5 text-[9px] font-black tracking-[.12em] text-red-600">UNAVAILABLE</span>
                        )}
                      </div>
                      <div className="mt-8 flex-1">
                        <h3 className="text-2xl font-black tracking-[-.05em] text-[#171A2B]">{service.name}</h3>
                        <p className="mt-3 text-sm leading-6 text-[#81869A]">{service.description || "Professional dental care tailored to your individual needs."}</p>
                        <div className="mt-4">
                          {offer && service.is_active && finalPrice < originalPrice ? (
                            <div>
                              <span className="text-xs text-[#9A9FB0] line-through">{money(originalPrice)}</span>
                              <p className="mt-1 text-lg font-black text-[#294CFF]">{money(finalPrice)}</p>
                              <p className="mt-1 text-[10px] font-bold text-[#5B812E]">{offer.title}</p>
                            </div>
                          ) : (
                            <p className="text-lg font-black text-[#294CFF]">{money(originalPrice)}</p>
                          )}
                        </div>
                      </div>
                      <div className="mt-7 flex items-center justify-between border-t border-[#EDF0FA] pt-5">
                        <span className="text-[10px] font-bold uppercase tracking-[.13em] text-[#9A9FB0]">{service.duration ? `${service.duration} MIN` : "PERSONALIZED CARE"}</span>
                        <button
                          type="button"
                          disabled={!service.is_active}
                          onClick={() => {
                            setSelectedServiceId(service.id);
                            void scrollToBooking();
                          }}
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#294CFF] text-lg text-white transition hover:rotate-[-35deg] disabled:cursor-not-allowed disabled:bg-[#B8BDCC] disabled:hover:rotate-0"
                          aria-label={service.is_active ? `Book ${service.name}` : `${service.name} unavailable`}
                        >
                          ↗
                        </button>
                      </div>
                    </motion.article>
                  </Reveal>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* DOCTOR */}
      <section id="doctor" className="px-4 py-20 md:px-8 md:py-32">
        <div className="mx-auto grid max-w-[1380px] gap-8 lg:grid-cols-[.95fr_1.05fr]">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2rem] bg-[#DCE3FF]">
              <img src="https://images.unsplash.com/photo-1550831107-1553da8c8464?auto=format&fit=crop&w=1200&q=90" alt="Dr. Britney" className="aspect-[4/4.3] w-full object-cover" />
              <div className="absolute bottom-5 left-5 rounded-2xl bg-white px-5 py-4 shadow-xl"><div className="text-[9px] font-extrabold uppercase tracking-[.15em] text-[#8B90A4]">Meet your dentist</div><div className="mt-1 text-lg font-black">Dr. Britney</div></div>
            </div>
          </Reveal>
          <Reveal delay={0.12}>
            <div className="flex h-full flex-col justify-center rounded-[2rem] bg-[#171A2B] p-8 text-white md:p-12 lg:p-16">
              <span className="mb-6 inline-flex w-fit rounded-full bg-white/10 px-4 py-2 text-[9px] font-extrabold uppercase tracking-[.17em] text-[#B6E56A]">The person behind your care</span>
              <h2 className="text-[12vw] font-black leading-[.86] tracking-[-.09em] sm:text-[8vw] lg:text-[5.8rem]">CARE WITH<br /><span className="text-[#B6E56A]">CONFIDENCE.</span></h2>
              <p className="mt-8 max-w-xl text-sm leading-7 text-white/60 md:text-base">Dr. Britney combines modern cosmetic dentistry with a conservative, patient-first philosophy. Every treatment begins with listening, understanding and creating a plan that feels right for you.</p>
              <div className="mt-10 grid grid-cols-2 gap-4">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-5"><div className="text-3xl font-black text-[#B6E56A]">12+</div><div className="mt-2 text-[9px] font-bold uppercase tracking-[.14em] text-white/45">Years experience</div></div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-5"><div className="text-3xl font-black text-[#B6E56A]">4.9/5</div><div className="mt-2 text-[9px] font-bold uppercase tracking-[.14em] text-white/45">Patient rating</div></div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* SMILE GALLERY */}
      <section className="bg-[#DDF5B7] px-4 py-20 md:px-8 md:py-28">
        <div className="mx-auto grid max-w-[1380px] gap-10 lg:grid-cols-[.75fr_1.25fr] lg:items-center">
          <Reveal>
            <p className="mb-5 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#476C25]">The little details matter</p>
            <h2 className="text-[13vw] font-black leading-[.85] tracking-[-.09em] sm:text-[9vw] lg:text-[6rem]">NATURAL.<br />HEALTHY.<br /><span className="text-[#294CFF]">YOU.</span></h2>
            <p className="mt-7 max-w-sm text-sm leading-7 text-[#536B3B]">A confident smile starts with care that respects your individual features and goals.</p>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="grid grid-cols-2 gap-3">
              <div className="overflow-hidden rounded-[1.7rem] bg-white"><img src="https://images.unsplash.com/photo-1609840114035-3c981b782dfe?auto=format&fit=crop&w=900&q=90" alt="Dental smile detail" className="aspect-[.86/1] w-full object-cover" /><div className="p-4 text-[9px] font-extrabold uppercase tracking-[.16em] text-[#747B62]">Thoughtful treatment</div></div>
              <div className="mt-10 overflow-hidden rounded-[1.7rem] bg-white"><img src="https://images.unsplash.com/photo-1606265752439-1f18756aa2b1?auto=format&fit=crop&w=900&q=90" alt="Healthy smile" className="aspect-[.86/1] w-full object-cover" /><div className="p-4 text-[9px] font-extrabold uppercase tracking-[.16em] text-[#747B62]">Confidence in every smile</div></div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* BOOKING */}
      <section ref={bookingRef} id="booking" className="bg-[#171A2B] px-4 py-20 text-white md:px-8 md:py-32">
        <div className="mx-auto grid max-w-[1380px] gap-10 xl:grid-cols-[.78fr_1.22fr]">
          <Reveal>
            <div className="xl:sticky xl:top-28">
              <p className="mb-5 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#B6E56A]">Start your smile journey</p>
              <h2 className="text-[14vw] font-black leading-[.82] tracking-[-.09em] sm:text-[10vw] lg:text-[6.8rem]">LET'S<br />BOOK<br /><span className="text-[#B6E56A]">YOU IN.</span></h2>
              <p className="mt-7 max-w-md text-sm leading-7 text-white/55">Choose your treatment, select a date and find a time that works for you. Our team will contact you to confirm your request.</p>
              <div className="mt-9 rounded-[1.5rem] border border-white/10 bg-white/[.06] p-6">
                <div className="mb-4 flex items-center justify-between"><span className="text-[10px] font-extrabold uppercase tracking-[.16em] text-white/50">Clinic hours</span><span className="h-2 w-2 rounded-full bg-[#B6E56A]" /></div>
                {workingHoursLoading ? <p className="text-sm text-white/45">Loading clinic hours...</p> : workingHours.length === 0 ? <p className="text-sm text-red-300">Working hours are not available.</p> : <div className="space-y-3">{workingHours.map((day) => <div key={day.id} className="flex items-center justify-between gap-3 border-b border-white/10 pb-2 text-xs last:border-0"><span className="text-white/65">{day.day_name}</span>{day.is_open ? <span className="font-semibold text-[#B6E56A]">{formatTime(day.start_time)} – {formatTime(day.end_time)}</span> : <span className="text-white/30">Closed</span>}</div>)}</div>}
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <form onSubmit={handleBooking} className="rounded-[2rem] bg-white p-5 text-[#171A2B] shadow-[0_30px_90px_rgba(0,0,0,.2)] md:p-9">
              {!submitted ? (
                <>
                  <div className="mb-8 flex items-start justify-between gap-4">
                    <div><p className="text-[9px] font-extrabold uppercase tracking-[.18em] text-[#294CFF]">Appointment request</p><h3 className="mt-2 text-3xl font-black tracking-[-.06em] md:text-4xl">Let's find your time.</h3></div>
                    <span className="hidden h-12 w-12 items-center justify-center rounded-2xl bg-[#E9EDFF] text-xl text-[#294CFF] sm:flex">✦</span>
                  </div>

                  <div className="grid gap-5">
                    <div className="rounded-2xl border border-[#DCE1F8] bg-[#F5F7FF] px-4 py-4">
                      <p className="text-[9px] font-extrabold uppercase tracking-[.14em] text-[#294CFF]">Your account details</p>
                      <p className="mt-2 text-sm font-bold text-[#171A2B]">{currentUser?.fullName || "Signed-in patient"}</p>
                      <p className="mt-1 text-xs text-[#858A9D]">Your name, phone number and email are taken securely from your profile. You do not need to enter them again.</p>
                      <button type="button" onClick={() => router.push("/profile")} className="mt-3 text-[10px] font-extrabold text-[#294CFF] underline underline-offset-4">EDIT MY PROFILE</button>
                    </div>

                    <div>
                      <label className="mb-3 block text-[10px] font-extrabold uppercase tracking-[.12em] text-[#858A9D]">Choose a service</label>
                      {services.length === 0 ? (
                        <div className="rounded-xl bg-[#F7F8FC] px-4 py-4 text-sm text-[#858A9D]">Loading services...</div>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {services.map((service) => {
                            const isSelected = selectedServiceId === service.id;
                            const offer = getServiceOffer(service.id);
                            const original = getServicePrice(service);
                            const final = getFinalPrice(service);
                            return (
                              <button
                                key={service.id}
                                type="button"
                                disabled={!service.is_active}
                                onClick={() => {
                                  setSelectedServiceId(service.id);
                                  setBookingError("");
                                }}
                                className={`rounded-xl border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                                  !service.is_active
                                    ? "border-[#E3E6F1] bg-[#ECEEF4] text-[#8B90A4]"
                                    : isSelected
                                    ? "border-[#294CFF] bg-[#294CFF] text-white shadow-lg shadow-[#294CFF]/15"
                                    : "border-[#E3E6F1] bg-[#F7F8FC] text-[#62677D] hover:border-[#294CFF]"
                                }`}
                              >
                                <span className="block text-xs font-bold">{service.name}</span>
                                <span className={`mt-1 block text-[10px] font-semibold ${isSelected ? "text-white/80" : "text-[#858A9D]"}`}>
                                  {!service.is_active
                                    ? "UNAVAILABLE"
                                    : offer && final < original
                                    ? `${money(final)}  ·  ${money(original)}`
                                    : money(original)}
                                </span>
                                {offer && service.is_active && final < original && (
                                  <span className={`mt-1 block text-[9px] font-bold ${isSelected ? "text-[#DDF5B7]" : "text-[#5B812E]"}`}>{offer.title}</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {selectedService && selectedService.is_active && (
                      <div className="rounded-2xl border border-[#DCE1F8] bg-[#F5F7FF] p-4">
                        <p className="text-[9px] font-extrabold uppercase tracking-[.14em] text-[#858A9D]">Price summary</p>
                        <div className="mt-2 flex items-center justify-between gap-3 text-xs">
                          <span className="font-bold text-[#454B63]">{selectedService.name}</span>
                          <span className="font-extrabold text-[#171A2B]">{money(getServicePrice(selectedService))}</span>
                        </div>
                        {selectedServiceOffer && getFinalPrice(selectedService) < getServicePrice(selectedService) && (
                          <>
                            <div className="mt-2 flex items-center justify-between gap-3 text-xs text-[#5B812E]">
                              <span>Offer: {selectedServiceOffer.title}</span>
                              <span>−{money(getServicePrice(selectedService) - getFinalPrice(selectedService))}</span>
                            </div>
                            <div className="mt-3 border-t border-[#DCE1F8] pt-3">
                              <div className="flex items-center justify-between text-sm font-black text-[#294CFF]">
                                <span>Final price</span><span>{money(getFinalPrice(selectedService))}</span>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-[10px] font-extrabold uppercase tracking-[.12em] text-[#858A9D]">Preferred date</label>
                        <input required type="date" min={todayString} value={selectedDate} onChange={(e) => { setSelectedDate(e.target.value); setSelectedTime(""); setBookingError(""); setAvailabilityError(""); }} className="w-full rounded-xl border border-[#E3E6F1] bg-[#F7F8FC] px-4 py-4 text-sm outline-none focus:border-[#294CFF]" />
                        {selectedDate && !selectedDateIsWorkingDay && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">The clinic is closed on this day. Please choose another date.</p>}
                      </div>
                      <div>
                        <label className="mb-2 block text-[10px] font-extrabold uppercase tracking-[.12em] text-[#858A9D]">Available time</label>
                        <select required value={selectedTime} disabled={!selectedDate || !selectedDateIsWorkingDay || loadingTimes || Boolean(availabilityError) || availableTimesForDate.length === 0} onChange={(e) => { setSelectedTime(e.target.value); setBookingError(""); }} className="w-full rounded-xl border border-[#E3E6F1] bg-[#F7F8FC] px-4 py-4 text-sm outline-none focus:border-[#294CFF] disabled:cursor-not-allowed disabled:opacity-50">
                          <option value="">{workingHoursLoading ? "Loading clinic hours..." : loadingTimes ? "Checking availability..." : availabilityError ? "Availability unavailable" : !selectedDate ? "Choose date first" : !selectedDateIsWorkingDay ? "Clinic closed" : availableTimesForDate.length === 0 ? "No times available" : "Choose time"}</option>
                          {availableTimesForDate.map((time) => <option key={time} value={time}>{formatTime(time)}</option>)}
                        </select>
                        {selectedDate && selectedDateIsWorkingDay && !loadingTimes && !availabilityError && availableTimesForDate.length === 0 && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">All appointments are booked for this day. Please choose another date.</p>}
                      </div>
                    </div>

                    {selectedDate && selectedDateIsWorkingDay && !loadingTimes && !availabilityError && availableTimesForDate.length > 0 && <div className="rounded-xl bg-[#E9EDFF] px-4 py-3 text-xs font-semibold text-[#294CFF]">{availableTimesForDate.length} appointment {availableTimesForDate.length === 1 ? "time" : "times"} available for this day.</div>}
                    {availabilityError && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{availabilityError}</p>}
                    {bookingError && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{bookingError}</p>}

                    <button
                      type="submit"
                      disabled={bookingLoading || services.length === 0 || workingHoursLoading || Boolean(availabilityError) || !selectedServiceId || !selectedService?.is_active || !selectedDate || !selectedTime || !selectedDateIsWorkingDay || loadingTimes}
                      className="mt-1 flex w-full items-center justify-center gap-3 rounded-xl bg-[#294CFF] px-7 py-5 text-xs font-extrabold text-white shadow-xl shadow-[#294CFF]/20 transition hover:bg-[#1838E8] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {bookingLoading ? "SENDING REQUEST..." : "REQUEST APPOINTMENT"} <span>↗</span>
                    </button>
                    <p className="text-center text-[10px] text-[#A0A4B3]">Your request will be reviewed by our clinic team.</p>
                  </div>
                </>
              ) : (
                <motion.div initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} className="flex min-h-[500px] flex-col items-center justify-center text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-[#DDF5B7] text-3xl text-[#35551B]">✓</div>
                  <h3 className="mt-7 text-4xl font-black tracking-[-.06em]">REQUEST RECEIVED.</h3>
                  <p className="mt-4 max-w-md text-sm leading-7 text-[#7D8399]">Thank you. Your appointment request has been received. Our team will contact you shortly to confirm your appointment.</p>
                  <div className="mt-6 w-full max-w-sm rounded-2xl bg-[#F5F7FF] p-5 text-left text-xs text-[#62677D]">
                    <p><strong>Service:</strong> {selectedService?.name || "—"}</p>
                    <p className="mt-2"><strong>Date:</strong> {selectedDate}</p>
                    <p className="mt-2"><strong>Time:</strong> {selectedTime ? formatTime(selectedTime) : ""}</p>
                    {selectedService && (
                      <>
                        <p className="mt-2"><strong>Original price:</strong> {money(getServicePrice(selectedService))}</p>
                        {selectedServiceOffer && getFinalPrice(selectedService) < getServicePrice(selectedService) && <p className="mt-2"><strong>Offer:</strong> {selectedServiceOffer.title}</p>}
                        <p className="mt-2 font-black text-[#294CFF]"><strong>Final price:</strong> {money(getFinalPrice(selectedService))}</p>
                      </>
                    )}
                  </div>
                  <button type="button" onClick={() => { setSubmitted(false); setSelectedDate(""); setSelectedTime(""); setBookingError(""); setAvailabilityError(""); setBookedTimes([]); }} className="mt-8 rounded-xl border border-[#DCE1F2] px-6 py-3 text-xs font-extrabold text-[#294CFF] transition hover:bg-[#294CFF] hover:text-white">BOOK ANOTHER VISIT</button>
                </motion.div>
              )}
            </form>
          </Reveal>
        </div>
      </section>

      {/* REVIEWS */}
      <section id="reviews" className="px-4 py-20 md:px-8 md:py-32">
        <div className="mx-auto max-w-[1380px]">
          <Reveal>
            <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div><p className="mb-4 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#294CFF]">Real words, real experiences</p><h2 className="text-[13vw] font-black leading-[.85] tracking-[-.09em] sm:text-[9vw] lg:text-[6.5rem]">PATIENT<br /><span className="text-[#294CFF]">STORIES.</span></h2></div>
              <div className="rounded-2xl bg-[#DDF5B7] px-6 py-5"><div className="text-3xl tracking-widest text-[#294CFF]">★★★★★</div><p className="mt-2 text-[9px] font-extrabold uppercase tracking-[.15em] text-[#536B3B]">Your experience matters</p></div>
            </div>
          </Reveal>
          <Reveal delay={0.05}>
            {reviewsLoading ? (
              <div className="rounded-3xl bg-[#F0F2FB] p-10 text-center text-sm text-[#858A9D]">Loading patient reviews...</div>
            ) : reviews.length > 0 ? (
              <div className="mb-12 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {reviews.map((review, index) => (
                  <motion.article key={review.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .15 }} transition={{ duration: .55, delay: index * .04 }} className="flex min-h-[250px] flex-col rounded-[1.7rem] border border-[#E5E8F5] bg-white p-6 shadow-[0_12px_35px_rgba(35,55,140,.04)]">
                    <div className="flex items-start justify-between gap-3">
                      <div><div className="font-black">{review.patient_name}</div>{review.created_at && <div className="mt-1 text-[10px] text-[#A0A4B3]">{formatReviewDate(review.created_at)}</div>}</div>
                      <div className="text-sm tracking-tight text-[#294CFF]">{[1,2,3,4,5].map((star) => <span key={star} className={star <= review.rating ? "opacity-100" : "opacity-20"}>★</span>)}</div>
                    </div>
                    <div className="my-5 h-px bg-[#EDF0FA]" />
                    <p className="flex-1 text-sm leading-7 text-[#62677D]">“{review.comment}”</p>
                    <div className="mt-6 flex items-center gap-2 text-[9px] font-extrabold uppercase tracking-[.13em] text-[#9A9FB0]"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#DDF5B7] text-[#35551B]">✓</span> Verified experience</div>
                  </motion.article>
                ))}
              </div>
            ) : (
              <div className="mb-12 rounded-3xl border border-[#E5E8F5] bg-[#F0F2FB] p-12 text-center"><div className="text-3xl text-[#294CFF]">★★★★★</div><p className="mt-4 text-sm text-[#858A9D]">No approved reviews yet.</p><p className="mt-2 text-xs text-[#A0A4B3]">Be the first patient to share your experience.</p></div>
            )}
          </Reveal>

          <Reveal delay={0.1}>
            <div className="grid gap-8 rounded-[2rem] bg-[#E9EDFF] p-5 md:grid-cols-[.8fr_1.2fr] md:p-9">
              <div className="flex flex-col justify-center p-3 md:p-5">
                <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#294CFF]">Share your experience</p>
                <h3 className="mt-4 text-4xl font-black tracking-[-.07em] md:text-5xl">Your feedback<br />makes us better.</h3>
                <p className="mt-5 max-w-sm text-sm leading-7 text-[#737A93]">Tell us about your experience with Dr. Britney. Your review will be checked by our team before it appears publicly.</p>
                <div className="mt-8 rounded-2xl bg-white/70 p-5 text-xs leading-6 text-[#7D8399]"><strong className="text-[#171A2B]">What happens next?</strong><br />1. Submit your review.<br />2. Our team checks it.<br />3. Approved reviews appear here.</div>
              </div>

              {!reviewSubmitted ? (
                <form onSubmit={handleReviewSubmit} className="rounded-[1.5rem] bg-white p-6 md:p-8">
                  <div className="grid gap-5">
                    <div><label className="mb-2 block text-[10px] font-extrabold uppercase tracking-[.12em] text-[#858A9D]">Your name</label><input required type="text" maxLength={80} placeholder="Your name" value={reviewName} onChange={(e) => { setReviewName(e.target.value); setReviewError(""); }} className="w-full rounded-xl border border-[#E3E6F1] bg-[#F7F8FC] px-4 py-4 text-sm outline-none focus:border-[#294CFF]" /></div>
                    <div><label className="mb-3 block text-[10px] font-extrabold uppercase tracking-[.12em] text-[#858A9D]">Your rating</label><div className="flex gap-2">{[1,2,3,4,5].map((star) => <button key={star} type="button" aria-label={`${star} star${star > 1 ? "s" : ""}`} onClick={() => { setReviewRating(star); setReviewError(""); }} className={`text-3xl transition hover:scale-110 ${star <= reviewRating ? "text-[#294CFF]" : "text-[#D9DDEA]"}`}>★</button>)}</div><p className="mt-2 text-[10px] text-[#A0A4B3]">{reviewRating} out of 5 stars</p></div>
                    <div><label className="mb-2 block text-[10px] font-extrabold uppercase tracking-[.12em] text-[#858A9D]">Your review</label><textarea required rows={5} maxLength={1000} placeholder="Tell us about your experience..." value={reviewComment} onChange={(e) => { setReviewComment(e.target.value); setReviewError(""); }} className="w-full resize-none rounded-xl border border-[#E3E6F1] bg-[#F7F8FC] px-4 py-4 text-sm leading-6 outline-none focus:border-[#294CFF]" /></div>
                    {reviewError && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{reviewError}</p>}
                    <button type="submit" disabled={reviewLoading} className="rounded-xl bg-[#294CFF] px-7 py-4 text-xs font-extrabold text-white transition hover:bg-[#1838E8] disabled:opacity-50">{reviewLoading ? "SUBMITTING..." : "SUBMIT REVIEW ↗"}</button>
                  </div>
                </form>
              ) : (
                <motion.div initial={{ opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }} className="flex min-h-[350px] flex-col items-center justify-center rounded-[1.5rem] bg-white p-8 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#DDF5B7] text-2xl text-[#35551B]">✓</div>
                  <h3 className="mt-6 text-3xl font-black">THANK YOU!</h3>
                  <p className="mt-4 max-w-md text-sm leading-7 text-[#858A9D]">Your review has been submitted successfully and is waiting for approval.</p>
                  <p className="mt-3 text-xs text-[#A0A4B3]">Once approved, it will appear publicly on the website.</p>
                  <button type="button" onClick={() => { setReviewSubmitted(false); setReviewError(""); }} className="mt-7 rounded-xl border border-[#DCE1F2] px-6 py-3 text-xs font-extrabold text-[#294CFF] hover:bg-[#294CFF] hover:text-white">WRITE ANOTHER REVIEW</button>
                </motion.div>
              )}
            </div>
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="bg-[#F0F2FB] px-4 py-20 md:px-8 md:py-32">
        <div className="mx-auto grid max-w-[1380px] gap-10 lg:grid-cols-[.8fr_1.2fr]">
          <Reveal>
            <p className="mb-5 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#294CFF]">A few helpful answers</p>
            <h2 className="text-[14vw] font-black leading-[.83] tracking-[-.09em] sm:text-[10vw] lg:text-[6.5rem]">GOOD TO<br /><span className="text-[#294CFF]">KNOW.</span></h2>
            <p className="mt-7 max-w-sm text-sm leading-7 text-[#7D8399]">Have another question? Contact our clinic and our team will be happy to help.</p>
          </Reveal>
          <div className="rounded-[2rem] bg-white px-6 md:px-9">
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <Reveal key={faq.question} delay={index * 0.04}>
                  <div className="border-b border-[#E9ECF5] last:border-0">
                    <button type="button" onClick={() => setOpenFaq(isOpen ? null : index)} className="flex w-full items-center justify-between gap-5 py-6 text-left">
                      <span className="text-sm font-extrabold md:text-base">{faq.question}</span>
                      <motion.span animate={{ rotate: isOpen ? 45 : 0 }} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E9EDFF] text-xl font-medium text-[#294CFF]">+</motion.span>
                    </button>
                    <motion.div initial={false} animate={{ height: isOpen ? "auto" : 0, opacity: isOpen ? 1 : 0 }} className="overflow-hidden">
                      <p className="max-w-2xl pb-6 text-sm leading-7 text-[#7D8399]">{faq.answer}</p>
                    </motion.div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="relative isolate overflow-hidden bg-[#294CFF] px-4 py-20 text-white md:px-8 md:py-32">
        <div className="absolute -right-24 -top-40 h-[500px] w-[500px] rounded-full border-[80px] border-white/10" />
        <div className="absolute -bottom-48 -left-20 h-[450px] w-[450px] rounded-full bg-[#B6E56A] blur-[110px]" />
        <div className="relative mx-auto flex max-w-[1380px] flex-col justify-between gap-10 lg:flex-row lg:items-end">
          <Reveal>
            <p className="mb-5 text-[10px] font-extrabold uppercase tracking-[.2em] text-white/60">Your smile journey starts with one step</p>
            <h2 className="text-[15vw] font-black leading-[.82] tracking-[-.09em] sm:text-[10vw] lg:text-[7rem]">READY TO<br />FEEL GOOD?</h2>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="flex flex-wrap gap-3">
              <button onClick={scrollToBooking} className="rounded-xl bg-[#B6E56A] px-7 py-5 text-xs font-extrabold text-[#1E3510] transition hover:-translate-y-1 hover:bg-white">BOOK AN APPOINTMENT ↗</button>
              <a href="tel:+201206965591" className="rounded-xl border border-white/35 px-7 py-5 text-xs font-extrabold text-white transition hover:bg-white hover:text-[#294CFF]">CALL THE CLINIC</a>
            </div>
          </Reveal>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#111426] px-4 py-12 text-white md:px-8">
        <div className="mx-auto max-w-[1380px]">
          <div className="grid gap-10 md:grid-cols-[1.2fr_.8fr_.8fr]">
            <div>
              <a href="#home" className="inline-flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#294CFF] font-black">B</span>
                <span className="text-lg font-black tracking-[-.05em]">DR. BRITNEY<span className="text-[#B6E56A]">.</span></span>
              </a>
              <p className="mt-4 max-w-xs text-xs leading-6 text-white/40">Modern dentistry. Personal care. Beautiful, healthy smiles.</p>
            </div>
            <div>
              <p className="mb-4 text-[10px] font-extrabold uppercase tracking-[.17em] text-[#B6E56A]">Contact</p>
              <a href="tel:+201206965591" className="block text-sm text-white/65 transition hover:text-white">+20 12 0696 5591</a>
              <a href="mailto:Dr.Britney1@gmail.com" className="mt-3 block text-sm text-white/65 transition hover:text-white">DrBritney@gmail.com</a>
            </div>
            <div>
              <p className="mb-4 text-[10px] font-extrabold uppercase tracking-[.17em] text-[#B6E56A]">Clinic location</p>
              <p className="text-sm leading-6 text-white/55">Under Maintainance<br />BaniSuef, Egypt</p>
            </div>
          </div>
          <div className="mt-12 flex flex-col justify-between gap-3 border-t border-white/10 pt-6 text-[9px] font-bold uppercase tracking-[.14em] text-white/30 sm:flex-row">
            <span>© 2026 DR. BRITNEY DENTAL CLINIC</span>
            <a href="#home" className="transition hover:text-white">Back to top ↑</a>
          </div>
        </div>
      </footer>
    </main>
  );
}
