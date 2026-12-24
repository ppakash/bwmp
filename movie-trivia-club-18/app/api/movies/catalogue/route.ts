import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";

export const runtime = "nodejs";

/** Small reference payload used for in-memory, deterministic autocomplete. */
export async function GET() {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return NextResponse.json({ movies: [] });
  const movies: Array<{id:string;canonical_title:string}> = [];
  for (let offset=0; ; offset+=1000) {
    const { data, error } = await supabase.from("movies")
      .select("id,canonical_title")
      .eq("verification_status", "verified")
      .order("canonical_title", { ascending: true })
      .range(offset, offset+999);
    if (error) return NextResponse.json({ error: "Unable to load the movie catalogue." }, { status: 503 });
    movies.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return NextResponse.json({ movies }, { headers: { "Cache-Control": "private, max-age=300, stale-while-revalidate=600" } });
}
