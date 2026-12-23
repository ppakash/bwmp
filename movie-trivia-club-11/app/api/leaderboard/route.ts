import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET() {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return NextResponse.json({ entries: [], error: "Leaderboard is unavailable." }, { status: 503 });

  const { data, error } = await supabase.rpc("get_solo_leaderboard", { p_limit: 100 });
  if (error) {
    console.error("Leaderboard query failed:", error.message);
    return NextResponse.json({ entries: [], error: "Leaderboard is unavailable." }, { status: 500 });
  }

  return NextResponse.json({
    entries: (data ?? []).map((row: { rank: number; user_id: string; username: string; score: number; average_correct_time_ms: number | null }) => ({
      rank: Number(row.rank), userId: row.user_id, username: row.username,
      score: Number(row.score), averageCorrectTimeMs: row.average_correct_time_ms === null ? null : Number(row.average_correct_time_ms),
    })),
  }, { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300" } });
}
