import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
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
    if (!Number.isInteger(answer.timeTakenMs) || answer.timeTakenMs < 0 || answer.timeTakenMs > 20000) {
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
  // The round transaction has committed. Only now check whether this player's
  // best performance warrants refreshing the shared public Top 100 cache.
  let leaderboardRank: number | null = null;
  let leaderboardRefreshTriggered = false;
  if (userId) {
    const { data: rankRows, error: rankError } = await supabase.rpc("get_game_category_user_rank", { p_user_id: userId, p_game_mode: "solo", p_category_label: typeof body.category === "string" ? body.category : "All Movies" });
    if (!rankError && rankRows?.[0]) {
      const currentBest = rankRows[0] as { rank: number; round_id: number | string };
      leaderboardRank = Number(currentBest.rank);
      const submittedRoundIsBest = String(currentBest.round_id) === String(saved.round_id);
      if (submittedRoundIsBest && leaderboardRank <= 100) {
        try {
          revalidateTag("solo-leaderboard-top-100", { expire: 0 });
          revalidateTag("solo-category-board", { expire: 0 });
          revalidateTag("solo-leaderboard-top-three", { expire: 0 });
          leaderboardRefreshTriggered = true;
        } catch (cacheError) {
          console.error("Leaderboard cache invalidation failed after round commit:", cacheError);
        }
      }
    } else if (rankError) {
      console.error("Post-round leaderboard qualification check failed:", rankError.message);
    }
  }
  const questionIds = body.answers.map((answer) => answer.questionId);
  // The insight join and personal percentile are independent after the atomic save.
  const [statsResult, percentileResult] = await Promise.all([
    supabase
      .from("question_stats")
      .select("question_id,total_attempts,correct_attempts,questions!inner(movie_id,movies!inner(canonical_title))")
      .in("question_id", questionIds),
    userId ? supabase.rpc("get_solo_percentile", { p_user_id: userId }) : Promise.resolve({ data: null, error: null }),
  ]);
  const { data: stats, error: statsError } = statsResult;

  let insights: { mostRecognised: string | null; trickiest: string | null } = { mostRecognised: null, trickiest: null };
  if (!statsError && stats) {
    const selectedByQuestion = new Map(body.answers.map((answer) => [answer.questionId, answer.selectedMovieId]));
    const eligible = stats.map((row) => {
      const question = row.questions as unknown as { movie_id: string; movies: { canonical_title: string } };
      const selectedMovieId = selectedByQuestion.get(row.question_id);
      const currentCorrect = selectedMovieId !== null && selectedMovieId === question.movie_id;
      const historicalTotal = Number(row.total_attempts) - 1;
      const historicalCorrect = Number(row.correct_attempts) - (currentCorrect ? 1 : 0);
      return {
        title: question.movies.canonical_title,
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

  const percentile = userId && typeof percentileResult.data === "number"
    ? percentileResult.data
    : null;

  return NextResponse.json({
    roundId: String(saved.round_id),
    score: Number(saved.score),
    averageCorrectTimeMs: saved.average_correct_time_ms === null ? null : Number(saved.average_correct_time_ms),
    percentile,
    insights,
    leaderboardRank,
    leaderboardRefreshTriggered,
  });
}
