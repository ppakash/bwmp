import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return NextResponse.json({ yourRank: null, error: "Leaderboard is unavailable." }, { status: 503 });

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ yourRank: null, error: "Sign-in is required." }, { status: 401 });
  }

  const { data: authData, error: authError } = await supabase.auth.getUser(authorization.slice(7));
  if (authError || !authData.user) {
    return NextResponse.json({ yourRank: null, error: "Your sign-in session could not be verified." }, { status: 401 });
  }

  const userId = authData.user.id;
  const category = request.nextUrl.searchParams.get("category") ?? "All Movies";
  if (!["All Movies", "Bollywood", "Hollywood"].includes(category)) return NextResponse.json({ yourRank: null, error: "Invalid category." }, { status: 400 });
  const { data, error } = await supabase.rpc("get_game_category_user_rank", { p_user_id: userId, p_game_mode: "solo", p_category_label: category });
  if (error) {
    console.error("Personal leaderboard rank query failed:", error.message);
    return NextResponse.json({ yourRank: null, error: "Your leaderboard rank is unavailable." }, { status: 500 });
  }

  const own = data?.[0] as { rank: number; score: number; average_correct_time_ms: number | null } | undefined;
  return NextResponse.json({
    yourRank: own ? {
      userId,
      rank: Number(own.rank),
      score: Number(own.score),
      averageCorrectTimeMs: own.average_correct_time_ms === null ? null : Number(own.average_correct_time_ms),
    } : null,
  }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
}
