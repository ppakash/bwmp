import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getSupabaseAdminClient } from "@/lib/supabase";

export const runtime = "nodejs";
const getCachedTopThree = unstable_cache(async () => {
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error("Leaderboard is unavailable.");
  const { data, error } = await supabase.rpc("get_solo_leaderboard", { p_limit: 3 });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row: { rank: number; user_id: string; username: string; score: number; average_correct_time_ms: number | null }) => ({
    rank: Number(row.rank), userId: row.user_id, username: row.username,
    score: Number(row.score), averageCorrectTimeMs: row.average_correct_time_ms === null ? null : Number(row.average_correct_time_ms),
  }));
}, ["solo-leaderboard-top-three-v1"], { revalidate: 120, tags: ["solo-leaderboard-top-three"] });

export async function GET() {
  try { return NextResponse.json({ entries: await getCachedTopThree() }, { headers: { "Cache-Control": "private, no-store, max-age=0" } }); }
  catch (error) {
    console.error("Top-three leaderboard query failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ entries: [], error: "Leaderboard is unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
