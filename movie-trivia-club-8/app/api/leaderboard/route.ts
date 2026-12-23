import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return NextResponse.json({ entries: [], error: "Leaderboard is unavailable." }, { status: 503 });

  const authorization = request.headers.get("authorization");
  let userId: string | null = null;
  if (authorization?.startsWith("Bearer ")) {
    const { data } = await supabase.auth.getUser(authorization.slice(7));
    userId = data.user?.id ?? null;
  }

  const { data, error } = await supabase.rpc("get_solo_leaderboard", { p_limit: 100 });
  if (error) {
    console.error("Leaderboard query failed:", error.message);
    return NextResponse.json({ entries: [], error: "Leaderboard is unavailable." }, { status: 500 });
  }

  let yourRank: { userId: string; rank: number; score: number; averageCorrectTimeMs: number | null } | null = null;
  if (userId) {
    const { data: rankData } = await supabase.rpc("get_solo_user_rank", { p_user_id: userId });
    const own = rankData?.[0] as { rank: number; score: number; average_correct_time_ms: number | null } | undefined;
    if (own) yourRank = { userId, rank: Number(own.rank), score: Number(own.score), averageCorrectTimeMs: own.average_correct_time_ms === null ? null : Number(own.average_correct_time_ms) };
  }

  return NextResponse.json({
    entries: (data ?? []).map((row: { rank: number; user_id: string; username: string; score: number; average_correct_time_ms: number | null }) => ({
      rank: Number(row.rank), userId: row.user_id, username: row.username,
      score: Number(row.score), averageCorrectTimeMs: row.average_correct_time_ms === null ? null : Number(row.average_correct_time_ms),
    })),
    yourRank,
  });
}
