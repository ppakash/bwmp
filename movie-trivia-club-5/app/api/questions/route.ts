import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";

export const runtime = "nodejs";

type QuestionRow = {
  id: string;
  movie_id: string;
  category_label: string;
  difficulty: "Easy" | "Medium" | "Hard";
  badly_worded_plot: string;
  movies: {
    canonical_title: string;
    release_year: number;
    original_language: string;
    industry: "Bollywood" | "Hollywood";
  };
};

export async function GET() {
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return NextResponse.json(
      { error: "Database connection is not configured." },
      { status: 503 },
    );
  }

  const { data, error } = await supabase
    .from("questions")
    .select(`
      id,
      movie_id,
      category_label,
      difficulty,
      badly_worded_plot,
      movies!inner (
        canonical_title,
        release_year,
        original_language,
        industry
      )
    `)
    .eq("is_active", true);

  if (error) {
    console.error("Question fetch failed:", error.message);
    return NextResponse.json(
      { error: "Unable to load questions from the database." },
      { status: 500 },
    );
  }

  const rows = (data ?? []) as unknown as QuestionRow[];
  const questions = rows.map((question) => ({
    id: question.id,
    movieId: question.movie_id,
    movieTitle: question.movies.canonical_title,
    category: question.category_label,
    industry: question.movies.industry,
    decade: `${Math.floor(question.movies.release_year / 10) * 10}s`,
    plot: question.badly_worded_plot,
    difficulty: question.difficulty,
  }));

  return NextResponse.json({ questions });
}
