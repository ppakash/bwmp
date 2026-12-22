import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { movieCatalogue } from "@/data/movies";

export const runtime = "nodejs";

/** Strict canonical-title prefix search. No fuzzy matching or alias expansion. */
export async function GET(request: NextRequest) {
  const rawQuery = request.nextUrl.searchParams.get("q") ?? "";
  // Remove PostgREST/SQL pattern metacharacters: users can only search literal prefixes.
  const query = rawQuery.trim().replace(/[,%_\\]/g, "").slice(0, 80);
  if (query.length < 2) return NextResponse.json({ movies: [] });

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    const q = query.toLocaleLowerCase();
    const movies = movieCatalogue.filter((movie) => movie.title.toLocaleLowerCase().startsWith(q)).slice(0, 8);
    return NextResponse.json({ movies });
  }

  const { data, error } = await supabase.rpc("search_movies_by_prefix", { search_prefix: query });
  if (error) {
    console.error("Movie autocomplete query failed", error.message);
    return NextResponse.json({ error: "Movie search is temporarily unavailable." }, { status: 503 });
  }

  return NextResponse.json({
    movies: (data ?? []).map((movie: { id: string; canonical_title: string; release_year: number | null; original_language: string; industry: "Bollywood" | "Hollywood" }) => ({
      id: movie.id,
      title: movie.canonical_title,
      releaseYear: movie.release_year,
      originalLanguage: movie.original_language,
      industry: movie.industry,
    })),
  });
}
