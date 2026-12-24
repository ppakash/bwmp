"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { categories, type TriviaQuestion } from "@/data/questions";
import wallAssets from "@/data/cinema-wall-assets.json";

type Stage = "welcome" | "username" | "mode" | "soloChoice" | "category" | "playing" | "results";
type WallAsset = { file: string; title: string; description: string };
type CachedMovie = { id: string; title: string };
type AnswerRecord = { questionId: string; selectedMovieId: string | null; timeTakenMs: number; isCorrect: boolean };
type RoundResult = { roundId: string; score: number; averageCorrectTimeMs: number | null; percentile: number | null; leaderboardRank?: number | null; leaderboardRefreshTriggered?: boolean; insights: { mostRecognised: string | null; trickiest: string | null } };
type LeaderboardEntry = { rank: number; userId?: string; username: string; score: number; averageCorrectTimeMs: number | null };
const ROUND_SIZE = 7;
const TIME_LIMIT = 20;
const FEEDBACK_DURATION_MS = 2500;
const GUEST_PREFERENCE_KEY = "movie-trivia-club-guest-entry";
const allWallAssets = wallAssets.assets as WallAsset[];

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function isMobileDevice() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

async function createResultCard(score: number, category: string, rank: number | null) {
  const selected = shuffle(allWallAssets).slice(0, 9);
  const canvas = document.createElement("canvas");
  canvas.width = 1080; canvas.height = 1350;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not create the result card.");
  if (document.fonts?.ready) await document.fonts.ready;
  const tile = 360;
  await Promise.all(selected.map((asset, index) => new Promise<void>((resolve) => {
    const image = new Image();
    image.onload = () => {
      const x = (index % 3) * tile; const y = Math.floor(index / 3) * tile;
      const scale = Math.max(tile / image.width, tile / image.height);
      const width = image.width * scale; const height = image.height * scale;
      context.drawImage(image, x + (tile - width) / 2, y + (tile - height) / 2, width, height);
      resolve();
    };
    image.onerror = () => resolve();
    image.src = asset.file;
  })));
  context.fillStyle = "rgba(23,63,59,.22)"; context.fillRect(0, 0, 1080, 1080);
  // Balanced central translucent brand panel: the collage remains visible around it.
  context.fillStyle = "rgba(247,235,213,.93)";
  context.strokeStyle = "#E3B84D"; context.lineWidth = 12;
  context.beginPath(); context.roundRect(95, 365, 890, 420, 28); context.fill(); context.stroke();
  context.textAlign = "center"; context.fillStyle = "#173F3B";
  context.font = "bold 40px Righteous, Arial, sans-serif";
  context.fillText("THE MOVIE TRIVIA CLUB", 540, 445);
  context.fillStyle = "#B83B32"; context.font = "bold 190px Righteous, Arial, sans-serif";
  context.fillText(`${score}/7`, 540, 640);
  context.fillStyle = "#25231F"; context.font = "bold 42px Righteous, Arial, sans-serif";
  context.fillText(score >= 6 ? "THINK YOU CAN BEAT ME?" : score >= 4 ? "I KNOW A THING OR TWO." : "YOUR TURN TO DO BETTER.", 540, 715);
  context.fillStyle = "#F7EBD5"; context.fillRect(0, 1080, 1080, 270);
  context.fillStyle = "#173F3B"; context.font = "bold 32px Arial, sans-serif";
  context.fillText(category.toUpperCase(), 540, 1150);
  if (rank && rank <= 100) {
    context.fillStyle = "#B83B32"; context.font = "bold 46px Righteous, Arial, sans-serif";
    context.fillText(`TOP 100 · RANK #${rank}`, 540, 1220);
  }
  context.fillStyle = "#25231F"; context.font = "bold 24px Arial, sans-serif";
  const cardHost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" ? "PLAY THE CLUB ONLINE" : window.location.host;
  context.fillText(cardHost, 540, 1290);
  return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not export your result card.")), "image/png"));
}

function CinemaWall({ assets }: { assets: WallAsset[] }) {
  const rows = [assets.slice(0, 9), assets.slice(9, 18), assets.slice(18, 27)];
  return <div className="cinema-wall-backdrop" aria-hidden="true">{rows.map((row, rowIndex) => <div className={`wall-row wall-row-${rowIndex + 1}`} key={rowIndex}><div className="wall-track">{[...row, ...row].map((asset, index) => <div className="wall-tile" key={`${rowIndex}-${asset.file}-${index}`}><img src={asset.file} alt="" /></div>)}</div></div>)}<div className="wall-vignette" /></div>;
}

function LeaderboardWidget({ forceOpen = false, onToggle, onClose }: { forceOpen?: boolean; onToggle?: (open: boolean) => void; onClose?: () => void }) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [topEntries, setTopEntries] = useState<LeaderboardEntry[]>([]);
  const [yourRank, setYourRank] = useState<{ rank: number; score: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [boardGame, setBoardGame] = useState("Solo");
  const [boardCategory, setBoardCategory] = useState("All Movies");
  useEffect(() => {
    if (!forceOpen || !window.matchMedia("(max-width: 700px)").matches) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [forceOpen, onClose]);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
        const [publicResponse, topResponse, personalResponse] = await Promise.all([
          fetch(`/api/leaderboard?category=${encodeURIComponent(boardCategory)}`), fetch(`/api/leaderboard/top?category=${encodeURIComponent(boardCategory)}`),
          data.session?.access_token
            ? fetch(`/api/leaderboard/me?category=${encodeURIComponent(boardCategory)}`, { headers: { Authorization: `Bearer ${data.session.access_token}` } })
            : Promise.resolve(null),
        ]);
        const payload = await publicResponse.json();
        const topPayload = topResponse.ok ? await topResponse.json() : { entries: payload.entries?.slice(0, 3) ?? [] };
        const personalPayload = personalResponse?.ok ? await personalResponse.json() : null;
        if (active && publicResponse.ok) {
          setEntries(payload.entries ?? []); setTopEntries(topPayload.entries ?? []); setLoadError("");
          setYourRank(personalPayload?.yourRank ? { rank: personalPayload.yourRank.rank, score: personalPayload.yourRank.score } : null);
        } else if (active) setLoadError(payload.error ?? "Leaderboard is temporarily unavailable.");
      } catch { if (active) setLoadError("Leaderboard is temporarily unavailable."); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [retryCount, boardCategory]);
  if (loading) return <div className="leaderboard-anchor"><div className="leaderboard-loading" aria-live="polite">LEADERBOARD · LOADING</div></div>;
  if (loadError) return <div className="leaderboard-anchor"><div className="leaderboard-load-error" role="status">{loadError} <button onClick={() => { setLoading(true); setLoadError(""); setRetryCount((value) => value + 1); }}>Retry</button></div></div>;
  if (entries.length === 0) return null;
  const top = topEntries;
  const rest = entries.slice(3, 100);
  const close = () => { onClose?.(); };
  return <div className="leaderboard-anchor">
    <button className="leaderboard-teaser" onClick={() => onToggle?.(!forceOpen)} aria-expanded={forceOpen}>
      <span className="leaderboard-teaser-title">🏆 LEADERBOARD</span>
      {top.map((entry) => <span className="leaderboard-teaser-player" key={entry.rank}><b>{entry.rank}</b><span>{entry.username}</span><strong>{entry.score}/7</strong></span>)}
      <span className={`leaderboard-chevron ${forceOpen ? "is-open" : ""}`}>⌄</span>
    </button>
    {forceOpen && <>
      <button className="leaderboard-dismiss" aria-label="Close leaderboard" onClick={close}/>
      <section className="leaderboard-floral-card" aria-label="All-time leaderboard">
        <button className="leaderboard-close" onClick={close} aria-label="Close">×</button>
        <div className="leaderboard-rose rose-left">✿</div><div className="leaderboard-rose rose-right">✿</div>
        <h2>LEADERBOARD</h2><div className="leaderboard-filters"><label>GAME<select value={boardGame} onChange={e=>setBoardGame(e.target.value)}><option>Solo</option><option disabled>Fan Battles · Coming soon</option><option disabled>Picture This · Coming soon</option></select></label><label>CATEGORY<select value={boardCategory} onChange={e=>setBoardCategory(e.target.value)}><option>All Movies</option><option>Bollywood</option><option>Hollywood</option></select></label></div><div className="leaderboard-star">✦</div>
        <div className="leaderboard-podium-list">
          {top.map((entry) => <div className={`leaderboard-podium-row rank-${entry.rank} ${yourRank?.rank === entry.rank ? "is-you" : ""}`} key={entry.rank}><span>{entry.rank === 1 ? "❧ 1 ❧" : entry.rank === 2 ? "❧ 2 ❧" : "❧ 3 ❧"}</span><strong>{entry.username}</strong><b>{entry.score}/7</b></div>)}
        </div>
        <div className="leaderboard-list-heading"><span>RANK</span><span>PLAYER</span><span>SCORE</span></div>
        <div className="leaderboard-scroll">
          {rest.length ? rest.map((entry) => <div className={`leaderboard-list-row ${yourRank?.rank === entry.rank ? "is-you" : ""}`} key={entry.rank}><span>{entry.rank}</span><strong>{entry.username}</strong><b>{entry.score}/7</b></div>) : <p className="leaderboard-no-rest">THE BOARD IS JUST GETTING STARTED.</p>}
        </div>
        {yourRank && yourRank.rank > 100 && <div className="leaderboard-your-rank"><span>YOUR POSITION</span><strong>#{yourRank.rank}</strong><b>{yourRank.score}/7</b></div>}
        <div className="leaderboard-card-flourish">❧ ✿ ❧</div>
      </section>
    </>}
  </div>;
}

export default function Home() {
  const [stage, setStage] = useState<Stage>("welcome");
  const [category, setCategory] = useState("All Movies");
  const [round, setRound] = useState<TriviaQuestion[]>([]);
  const [questions, setQuestions] = useState<TriviaQuestion[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(true);
  const [questionsError, setQuestionsError] = useState("");
  const [index, setIndex] = useState(0);
  const [typedTitle, setTypedTitle] = useState("");
  const [suggestions, setSuggestions] = useState<CachedMovie[]>([]);
  const [movieCatalogueCache, setMovieCatalogueCache] = useState<CachedMovie[]>([]);
  const [selectedMovie, setSelectedMovie] = useState<CachedMovie | null>(null);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT);
  const [locked, setLocked] = useState(false);
  const [feedbackCorrect, setFeedbackCorrect] = useState<boolean | null>(null);
  const [wall, setWall] = useState<WallAsset[]>(allWallAssets);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [username, setUsername] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [roundResult, setRoundResult] = useState<RoundResult | null>(null);
  const [roundSaveState, setRoundSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [roundSaveMessage, setRoundSaveMessage] = useState("");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [mobileAnswerMode, setMobileAnswerMode] = useState(false);
  const [finalTransitionElapsed, setFinalTransitionElapsed] = useState(false);
  const [showLeaderboardOnHome, setShowLeaderboardOnHome] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const [inviteCopied, setInviteCopied] = useState(false);
  const [inviteMenuOpen, setInviteMenuOpen] = useState(false);
  const [mobileClient, setMobileClient] = useState(false);
  const submissionKey = useRef("");
  const questionStartedAt = useRef(0);
  const current = round[index];
  const score = answers.filter((answer) => answer.isCorrect).length;
  const eligibleQuestions = useMemo(() => questions.filter((q) => category === "All Movies" || category === q.industry || category === q.category), [category, questions]);

  const nextQuestion = useCallback(() => {
    if (index + 1 >= round.length) { setFinalTransitionElapsed(true); setMobileAnswerMode(false); return; }
    setIndex((value) => value + 1); setTypedTitle(""); setSuggestions([]); setSelectedMovie(null); setLocked(false); setFeedbackCorrect(null); setTimeLeft(TIME_LIMIT); setMobileAnswerMode(false); questionStartedAt.current = Date.now();
  }, [index, round.length]);

  const saveCompletedRound = useCallback(async () => {
    if (!submissionKey.current || roundSaveState === "saving" || roundSaveState === "saved") return;
    const roundKey = submissionKey.current;
    const submittedAnswers = [...answers];
    const submittedCategory = category;
    setRoundSaveState("saving"); setRoundSaveMessage("");
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: sessionData } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
      const response = await fetch("/api/rounds", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(sessionData.session?.access_token ? { Authorization: `Bearer ${sessionData.session.access_token}` } : {}) },
        body: JSON.stringify({ submissionKey: roundKey, category: submittedCategory, answers: submittedAnswers.map(({ questionId, selectedMovieId, timeTakenMs }) => ({ questionId, selectedMovieId, timeTakenMs })) }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to save this round.");
      if (submissionKey.current === roundKey) { setRoundResult(payload as RoundResult); setRoundSaveState("saved"); }
    } catch (error) {
      if (submissionKey.current === roundKey) { setRoundSaveState("error"); setRoundSaveMessage(error instanceof Error ? error.message : "Unable to save this round."); }
    }
  }, [answers, category, roundSaveState]);

  useEffect(() => {
    // Keep the first server/client render identical; randomize only after hydration.
    setWall(shuffle(allWallAssets));
    setMobileClient(isMobileDevice());
  }, []);

  // Track the visible mobile viewport as browser chrome and the on-screen keyboard move.
  // This lets the sticky answer controls stay within the usable screen area.
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const viewport = window.visualViewport;
    const updateViewport = () => {
      document.documentElement.style.setProperty("--mobile-visual-height", `${Math.round(viewport.height)}px`);
      document.documentElement.style.setProperty("--mobile-visual-offset", `${Math.round(viewport.offsetTop)}px`);
      // If the native keyboard is dismissed (including the Android back action),
      // return to Question Mode without clearing the typed or selected answer.
      if (window.innerWidth <= 700 && window.innerHeight - viewport.height < 100) {
        setMobileAnswerMode(false);
      }
    };
    updateViewport();
    viewport.addEventListener("resize", updateViewport);
    viewport.addEventListener("scroll", updateViewport);
    window.addEventListener("orientationchange", updateViewport);
    return () => {
      viewport.removeEventListener("resize", updateViewport);
      viewport.removeEventListener("scroll", updateViewport);
      window.removeEventListener("orientationchange", updateViewport);
      document.documentElement.style.removeProperty("--mobile-visual-height");
      document.documentElement.style.removeProperty("--mobile-visual-offset");
    };
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    let cancelled = false;
    async function restoreAccount() {
      if (!supabase) {
        setAuthReady(true);
        return;
      }
      try {
        const { data } = await supabase.auth.getSession();
        const user = data.session?.user;
        if (cancelled) return;
        if (!user) {
          const rememberedGuest = window.localStorage.getItem(GUEST_PREFERENCE_KEY) === "yes";
          setStage(rememberedGuest ? "mode" : "welcome");
          return;
        }
        window.localStorage.removeItem(GUEST_PREFERENCE_KEY);
        setAuthUser(user);
        const { data: profile, error } = await supabase.from("users").select("username").eq("user_id", user.id).maybeSingle();
        if (cancelled) return;
        if (error) {
          setAuthMessage("Your account is signed in, but the profile table needs to be set up in Supabase.");
          setStage("welcome");
          return;
        }
        if (!profile) setStage("username");
        else {
          setUsername(profile.username);
          setStage("mode");
          await supabase.rpc("record_login_day");
        }
      } catch {
        if (!cancelled) setStage("welcome");
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    }
    void restoreAccount();
    const listener = supabase?.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        window.localStorage.removeItem(GUEST_PREFERENCE_KEY);
        setAuthUser(null);
        setUsername("");
        setStage((currentStage) => currentStage === "playing" || currentStage === "results" ? currentStage : "welcome");
      } else if (session?.user) {
        setAuthUser(session.user);
      }
    });
    return () => { cancelled = true; listener?.data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadQuestions() {
      try {
        const response = await fetch("/api/questions");
        if (!response.ok) throw new Error("Question bank request failed");
        const payload = (await response.json()) as { questions: TriviaQuestion[] };
        if (!cancelled) { setQuestions(payload.questions); setQuestionsError(""); }
      } catch { if (!cancelled) setQuestionsError("Unable to load the question bank. Please check your Supabase connection and try again."); }
      finally { if (!cancelled) setQuestionsLoading(false); }
    }
    void loadQuestions();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadCatalogue() {
      try {
        const response = await fetch("/api/movies/catalogue");
        if (!response.ok) throw new Error("Catalogue unavailable");
        const payload = await response.json() as { movies: Array<{id:string;canonical_title:string}> };
        if (!cancelled) setMovieCatalogueCache(payload.movies.map((movie) => ({ id: movie.id, title: movie.canonical_title })));
      } catch { if (!cancelled) setMovieCatalogueCache([]); }
    }
    void loadCatalogue();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const query = typedTitle.trim().toLocaleLowerCase();
    if (query.length < 2 || locked || selectedMovie) { setSuggestions([]); return; }
    setSuggestions(movieCatalogueCache.filter((movie) => movie.title.toLocaleLowerCase().startsWith(query)).slice(0, 8));
  }, [typedTitle, locked, selectedMovie, movieCatalogueCache]);

  useEffect(() => {
    if (stage !== "playing" || locked || countdown !== null || !current) return;
    const timer = window.setTimeout(() => {
      if (timeLeft <= 1) {
        setLocked(true); setSelectedMovie(null); setSuggestions([]); setFeedbackCorrect(false); setMobileAnswerMode(false);
        setAnswers((previous) => [...previous, { questionId: current.id, selectedMovieId: null, timeTakenMs: TIME_LIMIT * 1000, isCorrect: false }]);
      } else {
        setTimeLeft((value) => value - 1);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [stage, timeLeft, locked, current, countdown]);

  // Every submitted answer or timeout gets a brief right/wrong flash, then
  // the round advances automatically. Never reveal the correct movie.
  useEffect(() => {
    if (countdown === null) return;
    const timer = window.setTimeout(() => setCountdown((value) => { if (value === null) return null; if (value <= 1) { questionStartedAt.current = Date.now(); return null; } return value - 1; }), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  useEffect(() => {
    if (stage !== "playing" || countdown !== null || !locked) return;
    const advance = window.setTimeout(nextQuestion, FEEDBACK_DURATION_MS);
    return () => window.clearTimeout(advance);
  }, [stage, locked, index, countdown, nextQuestion]);

  useEffect(() => {
    if (answers.length !== ROUND_SIZE || roundSaveState !== "idle") return;
    void saveCompletedRound();
    // Start the idempotent save as soon as answer seven is recorded, during its feedback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers.length, roundSaveState, saveCompletedRound]);

  useEffect(() => {
    if (!finalTransitionElapsed || roundSaveState === "idle" || roundSaveState === "saving") return;
    setStage("results");
    setMobileAnswerMode(false);
  }, [finalTransitionElapsed, roundSaveState]);

  async function signInWithGoogle() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setAuthMessage("Supabase browser configuration is missing. Add the public URL and anon key to your local environment."); return; }
    setAuthBusy(true); setAuthMessage("");
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback` } });
    if (error) { setAuthMessage(error.message); setAuthBusy(false); }
  }

  async function saveUsername() {
    const clean = username.trim();
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(clean)) { setAuthMessage("Use 3–20 characters: letters, numbers or underscores."); return; }
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !authUser) return;
    setAuthBusy(true); setAuthMessage("");
    const { error } = await supabase.from("users").insert({ user_id: authUser.id, username: clean });
    if (error) { setAuthMessage(error.code === "23505" ? "That username is already taken. Try another." : error.message); setAuthBusy(false); return; }
    await supabase.rpc("record_login_day"); setUsername(clean); setAuthBusy(false); setStage("mode");
  }

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    window.localStorage.removeItem(GUEST_PREFERENCE_KEY);
    setAuthUser(null); setUsername(""); setAuthMessage(""); setStage("welcome");
  }

  function enterAsGuest() {
    window.localStorage.setItem(GUEST_PREFERENCE_KEY, "yes");
    setAuthMessage("");
    setStage("mode");
  }

  function beginRound() {
    const selected: TriviaQuestion[] = [];
    const usedMovieIds = new Set<string>();
    for (const question of shuffle(eligibleQuestions)) {
      if (usedMovieIds.has(question.movieId)) continue;
      selected.push(question); usedMovieIds.add(question.movieId);
      if (selected.length === ROUND_SIZE) break;
    }
    if (selected.length < ROUND_SIZE) return;
    submissionKey.current = crypto.randomUUID(); questionStartedAt.current = Date.now();
    setRound(selected); setIndex(0); setAnswers([]); setRoundResult(null); setRoundSaveState("idle"); setRoundSaveMessage("");
    setTypedTitle(""); setSuggestions([]); setSelectedMovie(null); setLocked(false); setFeedbackCorrect(null); setTimeLeft(TIME_LIMIT); setMobileAnswerMode(false); setFinalTransitionElapsed(false); setInviteMenuOpen(false); setStage("playing"); setCountdown(3);
  }

  function submitAnswer() {
    if (locked || !current || !selectedMovie) return;
    const elapsed = Math.min(TIME_LIMIT * 1000, Math.max(0, Date.now() - questionStartedAt.current));
    setLocked(true); setSuggestions([]); setMobileAnswerMode(false); setFeedbackCorrect(selectedMovie.id === current.movieId);
    setAnswers((previous) => [...previous, { questionId: current.id, selectedMovieId: selectedMovie.id, timeTakenMs: elapsed, isCorrect: selectedMovie.id === current.movieId }]);
  }


  function goHome() {
    setCountdown(null); setMobileAnswerMode(false); setFinalTransitionElapsed(false); setStage(authUser || window.localStorage.getItem(GUEST_PREFERENCE_KEY) === "yes" ? "mode" : "welcome"); setRound([]); setIndex(0); setAnswers([]); setTypedTitle(""); setSuggestions([]); setSelectedMovie(null); setLocked(false);
  }
  function returnGuestToWelcome() {
    setCountdown(null); setMobileAnswerMode(false); setFinalTransitionElapsed(false); setStage("welcome"); setRound([]); setIndex(0); setAnswers([]); setTypedTitle(""); setSuggestions([]); setSelectedMovie(null); setLocked(false);
  }
  function replay() { beginRound(); }
  function openLeaderboardFromResults() { setShowLeaderboardOnHome(true); goHome(); }

  async function downloadResultCard() {
    setShareBusy(true); setShareMessage("");
    try {
      const blob = await createResultCard(score, category, roundResult?.leaderboardRank ?? null);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = `movie-trivia-club-${score}-of-7.png`;
      document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
      setShareMessage("Your cinema card is ready.");
    } catch (error) { setShareMessage(error instanceof Error ? error.message : "Could not create the result card."); }
    finally { setShareBusy(false); }
  }

  function publicGameUrl() {
    const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
    return (configured || window.location.origin).replace(/\/$/, "");
  }

  function resultShareCopy() {
    return `I scored ${score}/7 on Movie Trivia Club. Think you can beat me?`;
  }

  function openXPost(text: string, url = publicGameUrl()) {
    const intent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
    window.open(intent, "_blank", "noopener,noreferrer");
  }

  async function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename;
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function shareResult() {
    setShareBusy(true); setShareMessage("");
    try {
      const blob = await createResultCard(score, category, roundResult?.leaderboardRank ?? null);
      const file = new File([blob], `movie-trivia-club-${score}-of-7.png`, { type: "image/png" });
      const message = resultShareCopy();
      if (mobileClient && navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: "My Movie Trivia Club result", text: message, url: publicGameUrl(), files: [file] });
        setShareMessage("Choose X, WhatsApp or another app to share your branded result card.");
      } else {
        // X Web Intents cannot accept a local image file. Download the branded card
        // first, then open the pre-filled X composer so the user can attach it.
        await downloadBlob(blob, `movie-trivia-club-${score}-of-7.png`);
        openXPost(message);
        setShareMessage("Your branded card has downloaded and X is open. Attach the downloaded PNG to your post before publishing.");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setShareMessage(error instanceof Error ? error.message : "Sharing is unavailable. Try downloading the card.");
    } finally { setShareBusy(false); }
  }

  async function shareOnWhatsApp() {
    const message = `${resultShareCopy()} ${publicGameUrl()}`;
    try {
      const blob = await createResultCard(score, category, roundResult?.leaderboardRank ?? null);
      const file = new File([blob], `movie-trivia-club-${score}-of-7.png`, { type: "image/png" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: "My Movie Trivia Club result", text: message, files: [file] });
        return;
      }
      await downloadBlob(blob, `movie-trivia-club-${score}-of-7.png`);
      window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
      setShareMessage("Your result card downloaded and WhatsApp opened. Attach the PNG to your message.");
    } catch (error) { if (error instanceof Error && error.name !== "AbortError") setShareMessage("WhatsApp sharing is unavailable. Download the result card and attach it manually."); }
  }

  async function openInstagram() {
    const blob = await createResultCard(score, category, roundResult?.leaderboardRank ?? null);
    await downloadBlob(blob, `movie-trivia-club-${score}-of-7.png`);
    window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
    setShareMessage("Your Story card is downloaded. Add it to your Instagram Story and use a Link Sticker for the game URL.");
  }

  async function shareOnX() {
    const blob = await createResultCard(score, category, roundResult?.leaderboardRank ?? null);
    await downloadBlob(blob, `movie-trivia-club-${score}-of-7.png`);
    openXPost(resultShareCopy());
    setShareMessage("Your branded card has downloaded and X is open. Attach the PNG to your post before publishing.");
  }

  function inviteFriends() { setInviteMenuOpen((open) => !open); }

  async function inviteOnWhatsApp() {
    const message = `Pass the popcorn and the link. 🎟️\nI found a movie trivia game that's harder than it looks. Try guessing these badly worded movie plots and see how well you know your cinema! ${publicGameUrl()}`;
    const whatsappWindow = window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
    if (!whatsappWindow) {
      try { await navigator.clipboard.writeText(message); setInviteCopied(true); window.setTimeout(() => setInviteCopied(false), 2500); }
      catch { window.prompt("Copy the Movie Trivia Club invitation", message); }
    }
    setInviteMenuOpen(false);
  }

  function inviteOnX() {
    const message = "Pass the popcorn and the link. 🎟️ I found a movie trivia game that's harder than it looks. Try guessing these badly worded movie plots and see how well you know your cinema!";
    openXPost(message);
    setInviteMenuOpen(false);
  }

  return <main className="club-page min-h-screen"><CinemaWall assets={wall} /><div className="club-shell mx-auto flex min-h-screen w-full max-w-[1440px] flex-col px-4 py-4 sm:px-7 lg:px-10">
    <header className="club-header flex items-center justify-between py-3"><button onClick={goHome} className="brand-mark text-left">THE MOVIE TRIVIA CLUB<span>.</span></button><div className="header-tagline hidden items-center gap-2 sm:flex"><span className="header-dot"/> A POP CULTURE PLAYGROUND</div><div className="header-actions">{authUser && <button className="account-chip" onClick={signOut} title="Sign out">{username || authUser.email || "Signed in"} · Sign out</button>}{stage === "playing" && <div className="admit-more-wrap game-share-wrap"><button className="admit-more-ticket game-share-ticket" onClick={inviteFriends} aria-expanded={inviteMenuOpen}><span className="admit-ticket-kicker">MOVIE TRIVIA CLUB</span><span className="game-ticket-admit">ADMIT ONE</span><strong>Pass the popcorn</strong><span className="admit-ticket-sub">and the link.</span><i>✦</i>{inviteCopied && <span className="admit-copied">INVITE COPIED</span>}</button>{inviteMenuOpen && <div className="admit-share-menu" role="group" aria-label="Share with your movie people"><button onClick={inviteOnX}>Share invite on X ↗</button><button onClick={inviteOnWhatsApp}>Send invite on WhatsApp ↗</button></div>}<span className="game-share-caption">SHARE WITH YOUR MOVIE PEOPLE</span></div>}<button className="header-menu" onClick={() => setWall(shuffle(allWallAssets))} title="Shuffle the cinema wall">Shuffle wall ↻</button></div></header>
    <section className="club-stage flex-1"><div className="stage-topline"><span>THE CLUB ROOM</span><span>INDIAN CINEMA · WORLD CINEMA</span></div>
      {!authReady && <div className="entry-loading" aria-live="polite">Opening the club…</div>}
      {authReady && stage === "welcome" && <><LeaderboardWidget forceOpen={showLeaderboardOnHome} onToggle={setShowLeaderboardOnHome} onClose={() => setShowLeaderboardOnHome(false)} /><div className="admit-more-wrap"><button className="admit-more-ticket" onClick={inviteFriends} aria-expanded={inviteMenuOpen}><span className="admit-ticket-kicker">A LITTLE SOMETHING FOR YOUR PEOPLE</span><strong>ADMIT MORE</strong><span className="admit-ticket-sub">(Share with friends)</span><i>✦</i>{inviteCopied && <span className="admit-copied">INVITE COPIED · PASTE INTO YOUR CHAT</span>}</button>{inviteMenuOpen && <div className="admit-share-menu" role="group" aria-label="Invite friends"><button onClick={inviteOnX}>Share invite on X ↗</button><button onClick={inviteOnWhatsApp}>Send invite on WhatsApp ↗</button></div>}</div><div className="welcome-layout"><p className="eyebrow">A LITTLE TOO MUCH CINEMA KNOWLEDGE?</p><h1 className="welcome-headline">FOR THE LOVE OF MOVIES.<br/><em>AND THE LOVE OF BEING RIGHT.</em></h1><p className="welcome-deck">A club for movie lovers who like to play, guess, compete and occasionally prove they know a little too much.</p><p className="welcome-formats">BADLY WORDED PLOTS <span>·</span> TRIVIA <span>·</span> FAN BATTLES</p><div className="welcome-reel-mark"><span>NOW SHOWING</span><b>27 ORIGINAL CINEMA ILLUSTRATIONS · ONE VERY GOOD GAME</b></div><div className="entry-actions"><button className="google-button" onClick={signInWithGoogle} disabled={authBusy}><span className="google-g">G</span><span>{authBusy ? "Connecting…" : "Continue with Google"}</span></button><button className="guest-button" onClick={enterAsGuest}>Play as Guest <span>↗</span></button>{authMessage && <p className="status-error auth-message">{authMessage}</p>}</div><p className="entry-note">No account needed to play. Just bring your movie knowledge.</p></div></>}
      {authReady && stage === "username" && <div className="choice-panel username-panel"><button className="back-link" onClick={goHome}>← Back to Entry</button><p className="eyebrow">ONE LAST THING</p><h1>Claim your <em>player name.</em></h1><p className="section-intro">This is how you&apos;ll appear on leaderboards and in future Fan Battles. You can use a nickname.</p><div className="username-form"><label htmlFor="club-username">Choose a username</label><input id="club-username" value={username} maxLength={20} onChange={(event) => setUsername(event.target.value)} placeholder="e.g. filmyforever" autoComplete="nickname"/><p className="helper-note">3–20 characters. Letters, numbers and underscores only.</p>{authMessage && <p className="status-error">{authMessage}</p>}<button className="primary-button" onClick={saveUsername} disabled={authBusy}>{authBusy ? "Saving…" : "Enter the club"} <span>↗</span></button></div></div>}
      {authReady && stage === "mode" && <>{!authUser && window.localStorage.getItem(GUEST_PREFERENCE_KEY) === "yes" && <button className="back-link guest-back-welcome" onClick={returnGuestToWelcome}>← Back to Welcome</button>}<LeaderboardWidget forceOpen={showLeaderboardOnHome} onToggle={setShowLeaderboardOnHome} onClose={() => setShowLeaderboardOnHome(false)} /><div className="admit-more-wrap"><button className="admit-more-ticket" onClick={inviteFriends} aria-expanded={inviteMenuOpen}><span className="admit-ticket-kicker">A LITTLE SOMETHING FOR YOUR PEOPLE</span><strong>ADMIT MORE</strong><span className="admit-ticket-sub">(Share with friends)</span><i>✦</i>{inviteCopied && <span className="admit-copied">INVITE COPIED · PASTE INTO YOUR CHAT</span>}</button>{inviteMenuOpen && <div className="admit-share-menu" role="group" aria-label="Invite friends"><button onClick={inviteOnX}>Share invite on X ↗</button><button onClick={inviteOnWhatsApp}>Send invite on WhatsApp ↗</button></div>}</div><div className="choice-panel"><p className="eyebrow">WELCOME IN</p><h1>LET THE GAMES BEGIN.</h1><p className="section-intro">Two ways to put your movie knowledge to the test.</p><div className="mode-grid"><button className="mode-card mode-card-active" onClick={() => setStage("soloChoice")}><span className="mode-number">01 / SOLO</span><strong>Badly Worded Plots</strong><span>Seven movies. Seven plots that have been absolutely butchered. Think you can still guess the movie? Lights, camera, guess!</span><b>Choose your category ↗</b></button><div className="mode-card mode-card-muted"><span className="mode-number">02 / COMMUNITY</span><strong>Fan Battles</strong><span>Think your fandom knows best? Time to put it to the test. Pick your side, rally your people and settle the score.</span><b>Coming soon</b></div></div></div></>}
      {authReady && stage === "soloChoice" && <div className="choice-panel"><button className="back-link" onClick={() => setStage("mode")}>← Back to Game Modes</button><p className="eyebrow">01 / SOLO · BADLY WORDED PLOTS</p><h1>HOW ARE WE <em>PLAYING?</em></h1><p className="section-intro">Take on the plots yourself, or bring your friends into the room.</p><div className="mode-grid"><button className="mode-card mode-card-active" onClick={() => setStage("category")}><span className="mode-number">INDIVIDUAL QUEST</span><strong>Just You vs The Plots</strong><span>Seven badly worded plots. One player. Your movie knowledge does all the talking.</span><b>Choose your category ↗</b></button><a className="mode-card mode-card-active" href="/friends"><span className="mode-number">PLAY WITH FRIENDS</span><strong>Same Round. Your Own Game.</strong><span>Invite your people. Start together. See who really knows their movies.</span><b>Create or join a room ↗</b></a></div></div>}
      {authReady && stage === "category" && <div className="choice-panel category-panel"><button className="back-link" onClick={() => setStage("mode")}>← Back to Game</button><p className="eyebrow">SOLO MODE · BADLY WORDED PLOTS</p><h1>Choose your <em>universe.</em></h1><p className="section-intro">Pick a film universe or genre. Seven questions, twenty seconds each. One question per movie.</p><div className="category-chips">{categories.map((item) => { const count = new Set(questions.filter((q) => item === "All Movies" || item === q.industry).map((q) => q.movieId)).size; const available = !questionsLoading && !questionsError && count >= ROUND_SIZE; return <button key={item} disabled={!available} onClick={() => setCategory(item)} className={`category-chip ${category === item ? "selected" : ""}`} title={available ? `${item} is available` : `${item} is not currently available`}>{item}</button>; })}</div><div className="category-footer"><div>{questionsLoading ? <p className="status-good">Loading the question bank…</p> : questionsError ? <p className="status-error">{questionsError}</p> : null}</div><button disabled={questionsLoading || Boolean(questionsError) || new Set(eligibleQuestions.map((q) => q.movieId)).size < ROUND_SIZE} onClick={beginRound} className="primary-button">Start the round <span>↗</span></button></div></div>}
      {authReady && stage === "playing" && current && <div className={`game-layout ${mobileAnswerMode ? "mobile-answer-mode" : "mobile-question-mode"}`}><div className="game-prompt"><button className="back-link" onClick={goHome}>← Exit Round</button><p className="eyebrow">{current.industry} · {current.category}</p><div className="question-count">QUESTION <strong>{String(index + 1).padStart(2, "0")}</strong><span>/ {String(round.length).padStart(2, "0")}</span></div><div className="plot-film-frame" aria-label="Badly worded movie plot"><h2>{current.plot}</h2></div><div className="progress-track"><div style={{ width: `${((index + 1) / round.length) * 100}%` }}/></div><p className="progress-caption">{index + 1} OF {round.length} FILMS</p></div><div className="answer-panel"><div className="timer-row"><span>YOUR ANSWER</span><span className={`timer ${timeLeft <= 5 ? "timer-danger" : ""}`}>00:{String(timeLeft).padStart(2, "0")}</span></div><button type="button" className="view-question-toggle" onClick={() => { setMobileAnswerMode(false); document.getElementById("movie-answer")?.blur(); }}>VIEW QUESTION</button><label htmlFor="movie-answer">Which movie are we talking about?</label><div className="answer-input-wrap"><input id="movie-answer" autoComplete="off" enterKeyHint="search" value={typedTitle} disabled={locked} onFocus={(event) => { setMobileAnswerMode(true); window.setTimeout(() => event.currentTarget.scrollIntoView({ block: "nearest", behavior: "smooth" }), 120); }} onChange={(event) => { const value = event.target.value; setSelectedMovie(null); setTypedTitle(value); if (value.trim().length < 2) setSuggestions([]); }} placeholder="Start typing the movie title…"/>{suggestions.length > 0 && !locked && !selectedMovie && <div className="suggestion-list">{suggestions.map((movie) => <button key={movie.id} type="button" onClick={() => { setSelectedMovie(movie); setTypedTitle(movie.title); setSuggestions([]); }}><span>{movie.title}</span></button>)}</div>}</div>{selectedMovie && <p className="selected-note">Selected: {selectedMovie.title}</p>}{!selectedMovie && typedTitle.trim().length >= 2 && suggestions.length === 0 && !locked && <p className="helper-note">No exact title prefix matches. Keep typing the movie&apos;s correct title.</p>}{!locked && <button onClick={submitAnswer} disabled={!selectedMovie} className="primary-button answer-submit">Lock answer <span>↗</span></button>}{locked && <div className={`answer-feedback ${feedbackCorrect ? "is-correct" : "is-incorrect"}`} role="status"><strong>{feedbackCorrect ? "THAT’S RIGHT!" : "NOT QUITE!"}</strong>{!feedbackCorrect && <span className="correct-answer-reveal">The movie was <b>{current.movieTitle}</b>.</span>}<small>{index + 1 === round.length ? "ROUND COMPLETE. LET’S SEE HOW YOU DID." : "ON TO THE NEXT ONE."}</small></div>}</div></div>}
      {stage === "results" && <div className="results-panel"><p className="eyebrow">ROUND COMPLETE</p><h1>{score}<span> / {round.length}</span></h1><p className="results-line">{score <= 2 ? "Oof. We need to talk about your movie nights." : score <= 4 ? "Not bad. Not exactly a standing ovation either." : score <= 6 ? "Okay, someone’s been paying attention." : "Give this person a film contract."}</p><div className="results-insights"><div className="result-insight"><span>YOUR MOVIE KNOWLEDGE, IN NUMBERS</span><strong>{roundResult?.percentile === null || roundResult?.percentile === undefined ? "—" : `${roundResult.percentile}th`}</strong><small>{authUser ? "Among registered players" : "Sign in to join the leaderboard"}</small></div>{roundResult?.insights.mostRecognised && <div className="result-insight"><span>MOST RECOGNISED</span><strong>{roundResult.insights.mostRecognised}</strong><small>Most correctly identified by previous players</small></div>}{roundResult?.insights.trickiest && <div className="result-insight"><span>TRICKIEST MOVIE</span><strong>{roundResult.insights.trickiest}</strong><small>Lowest historical success rate</small></div>}</div>{roundSaveState === "saving" && <p className="round-save-status">Saving your completed round…</p>}{roundSaveState === "saved" && <p className="round-save-status">"Round saved. You've contributed to the club's community insights. Nice one!"</p>}{(roundSaveState === "saved" || roundSaveState === "error") && <div className="result-share-actions"><p className="share-kicker">THINK SOMEONE CAN DO BETTER?</p><p>Take your score out into the world. Let the debates begin.</p><button className="primary-button" onClick={shareResult} disabled={shareBusy}>{shareBusy ? "Preparing your card…" : mobileClient ? "Share Your Result ↗" : "Share on X ↗"}</button><button className="secondary-button" onClick={downloadResultCard} disabled={shareBusy}>↓ Download Result Card</button>{mobileClient && <><button className="secondary-button" onClick={shareOnWhatsApp}>Share on WhatsApp</button><button className="secondary-button" onClick={openInstagram}>Share to Instagram Story</button><button className="secondary-button" onClick={shareOnX}>Share on X</button></>}{shareMessage && <p className="share-status" role="status">{shareMessage}</p>}</div>}{roundSaveState === "error" && <div className="round-save-error"><p>{roundSaveMessage}</p><button className="secondary-button" onClick={() => { setRoundSaveState("idle"); }}>Retry saving round</button></div>}{authUser ? <div className="results-actions"><button className="primary-button" onClick={replay}>Play Again ↗</button><button className="secondary-button results-board-link" onClick={openLeaderboardFromResults}>Check the Leaderboard ↗</button><button className="back-link results-back-link" onClick={goHome}>← Back to the Club</button></div> : <div className="guest-results-invite"><p>Want your name in the credits?</p><strong>Join the club with Google and get your place on the leaderboard.</strong><button className="primary-button" onClick={returnGuestToWelcome}>Back to the Welcome Card ↗</button><span>You can still keep playing as a guest whenever you like.</span></div>}</div>}
    </section>{countdown !== null && <div className="countdown-overlay" aria-live="assertive"><div key={countdown} className={`countdown-moment ${countdown === 1 ? "ripple-out" : ""}`}><div className="countdown-circle"><span>{countdown}</span><i className="countdown-rose">✿</i></div><div className="countdown-copy">{countdown === 3 ? "ARE YOU READY?" : countdown === 2 ? "THIS IS IT." : "LET’S GO!"}</div></div></div>}<footer className="club-footer"><span>THE MOVIE TRIVIA CLUB</span><span>BUILT FOR PEOPLE WHO KNOW THEIR CINEMA.</span></footer>
  </div></main>;
}
