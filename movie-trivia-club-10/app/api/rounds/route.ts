import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";

export const runtime = "nodejs";

type SubmittedAnswer = {
  questionId: string;
  selectedMovieId: string | null;
  timeTakenMs: number;
};

export async function POST(request: NextRequest) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return NextResponse.json({ error: "Database connection is not configured." }, { status: 503 });

  let body: { answers?: SubmittedAnswer[]; category?: string; submissionKey?: string };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!body.submissionKey || !uuidPattern.test(body.submissionKey)) {
    return NextResponse.json({ error: "The round submission key is invalid." }, { status: 400 });
  }

  if (!Array.isArray(body.answers) || body.answers.length !== 7) {
    return NextResponse.json({ error: "A completed round must contain seven answers." }, { status: 400 });
  }

  const seen = new Set<string>();
  for (const answer of body.answers) {
    if (!answer || !uuidPattern.test(answer.questionId) || seen.has(answer.questionId)) {
      return NextResponse.json({ error: "The submitted question list is invalid." }, { status: 400 });
    }
    seen.add(answer.questionId);
    if (answer.selectedMovieId !== null && !uuidPattern.test(answer.selectedMovieId)) {
      return NextResponse.json({ error: "The submitted movie selection is invalid." }, { status: 400 });
    }
    if (!Number.isInteger(answer.timeTakenMs) || answer.timeTakenMs < 0 || answer.timeTakenMs > 15000) {
      return NextResponse.json({ error: "Answer timing is invalid." }, { status: 400 });
    }
  }

  let userId: string | null = null;
  const authorization = request.headers.get("authorization");
  if (authorization?.startsWith("Bearer ")) {
    const token = authorization.slice(7);
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) return NextResponse.json({ error: "Your sign-in session could not be verified." }, { status: 401 });
    userId = data.user.id;
  }

  const { data, error } = await supabase.rpc("complete_trivia_round", {
    p_user_id: userId,
    p_category_label: typeof body.category === "string" ? body.category.slice(0, 80) : null,
    p_submission_key: body.submissionKey,
    p_answers: body.answers.map((answer) => ({
      question_id: answer.questionId,
      selected_movie_id: answer.selectedMovieId,
      time_taken_ms: answer.timeTakenMs,
    })),
  });

  if (error || !data?.[0]) {
    console.error("Round completion failed:", error?.message);
    return NextResponse.json({ error: "We couldn't save this completed round. Please try again." }, { status: 500 });
  }

  const saved = data[0] as { round_id: number | string; score: number; total_correct_time_ms: number | string; average_correct_time_ms: number | string | null };
  const questionIds = body.answers.map((answer) => answer.questionId);
  const { data: stats, error: statsError } = await supabase
    .from("question_stats")
    .select("question_id,total_attempts,correct_attempts")
    .in("question_id", questionIds);

  let insights: { mostRecognised: string | null; trickiest: string | null } = { mostRecognised: null, trickiest: null };
  if (!statsError && stats) {
    const { data: questionRows } = await supabase
      .from("questions")
      .select("id,movie_id,movies!inner(canonical_title)")
      .in("id", questionIds);
    const titleByQuestion = new Map((questionRows ?? []).map((row) => {
      const movie = row.movies as unknown as { canonical_title: string };
      return [row.id, movie.canonical_title] as const;
    }));
    const movieIdByQuestion = new Map((questionRows ?? []).map((row) => [row.id, row.movie_id]));
    const selectedByQuestion = new Map(body.answers.map((answer) => [answer.questionId, answer.selectedMovieId]));
    const eligible = stats.map((row) => {
      const currentCorrect = selectedByQuestion.get(row.question_id) !== null && selectedByQuestion.get(row.question_id) === movieIdByQuestion.get(row.question_id);
      const historicalTotal = Number(row.total_attempts) - 1;
      const historicalCorrect = Number(row.correct_attempts) - (currentCorrect ? 1 : 0);
      return {
        questionId: row.question_id,
        title: titleByQuestion.get(row.question_id) ?? "A movie in this round",
        rate: historicalTotal > 0 ? historicalCorrect / historicalTotal : null,
        total: historicalTotal,
      };
    }).filter((row) => row.total >= 10 && row.rate !== null);

    if (eligible.length) {
      const highest = Math.max(...eligible.map((row) => row.rate as number));
      const lowest = Math.min(...eligible.map((row) => row.rate as number));
      const easiest = eligible.filter((row) => row.rate === highest);
      const hardest = eligible.filter((row) => row.rate === lowest);
      insights = {
        mostRecognised: easiest[Math.floor(Math.random() * easiest.length)]?.title ?? null,
        trickiest: hardest[Math.floor(Math.random() * hardest.length)]?.title ?? null,
      };
    }
  }

  let percentile: number | null = null;
  if (userId) {
    const { data: percentileData } = await supabase.rpc("get_solo_percentile", { p_user_id: userId });
    percentile = typeof percentileData === "number" ? percentileData : null;
  }

  return NextResponse.json({
    roundId: String(saved.round_id),
    score: Number(saved.score),
    averageCorrectTimeMs: saved.average_correct_time_ms === null ? null : Number(saved.average_correct_time_ms),
    percentile,
    insights,
  });
}
