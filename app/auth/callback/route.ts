
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const requestedNext = url.searchParams.get("next");

  const next =
    requestedNext?.startsWith("/") && !requestedNext.startsWith("//")
      ? requestedNext
      : "/#booking";

  if (!code) {
    return NextResponse.redirect(
      new URL("/log-in?error=auth", url.origin)
    );
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(
      new URL("/log-in?error=confirmation", url.origin)
    );
  }

  // Password recovery: go directly to the reset-password page.
  if (next === "/reset-password") {
    return NextResponse.redirect(
      new URL("/reset-password", url.origin)
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(
      new URL("/log-in", url.origin)
    );
  }

  const { data: profile } = await supabase
    .from("users")
    .select("full_name, phone, age")
    .eq("id", user.id)
    .maybeSingle();

  const profileComplete =
    !!profile?.full_name?.trim() &&
    !!profile?.phone?.trim() &&
    profile?.age !== null &&
    profile?.age !== undefined;

  if (!profileComplete) {
    const completeProfileUrl = new URL(
      "/complete-profile",
      url.origin
    );

    completeProfileUrl.searchParams.set("next", next);

    return NextResponse.redirect(completeProfileUrl);
  }

  return NextResponse.redirect(new URL(next, url.origin));
}
