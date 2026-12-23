"use client";

import { useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { categories, type TriviaQuestion, getMovie } from "@/data/questions";
import type { Movie } from "@/data/movies";
import wallAssets from "@/data/cinema-wall-assets.json";

type Stage = "welcome" | "username" | "mode" | "category" | "playing" | "results";
const ROUND_SIZE = 10;
const TIME_LIMIT = 15;
type WallAsset = { file: string; title: string; description: string };
const allWallAssets = wallAssets.assets as WallAsset[];

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function CinemaWall({ assets }: { assets: WallAsset[] }) {
  const rows = [assets.slice(0, 9), assets.slice(9, 18), assets.slice(18, 27)];
  return (
    <div className="cinema-wall-backdrop" aria-hidden="true">
      {rows.map((row, rowIndex) => {
        const loop = [...row, ...row];
        return (
          <div className={`wall-row wall-row-${rowIndex + 1}`} key={rowIndex}>
            <div className="wall-track">
              {loop.map((asset, index) => (
                <div className="wall-tile" key={`${rowIndex}-${asset.file}-${index}`}>
                  <img src={asset.file} alt="" />
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <div className="wall-vignette" />
    </div>
  );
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
  const [suggestions, setSuggestions] = useState<Movie[]>([]);
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT);
  const [locked, setLocked] = useState(false);
  const [wall, setWall] = useState<WallAsset[]>(allWallAssets);
  const [wallRefresh, setWallRefresh] = useState(0);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [username, setUsername] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const current = round[index];
  const score = answers.filter(Boolean).length;
  const eligibleQuestions = useMemo(
    () => questions.filter((q) => category === "All Movies" || category === q.industry || category === q.category),
    [category, questions],
  );

  useEffect(() => {
    setWall(shuffle(allWallAssets));
  }, [wallRefresh]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    let cancelled = false;
    async function restoreAccount() {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user || cancelled) return;
      setAuthUser(user);
      const { data: profile, error } = await supabase
        .from("users")
        .select("username")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        setAuthMessage("Your account is signed in, but the profile table needs to be set up in Supabase.");
        return;
      }
      if (!profile) {
        setStage("username");
      } else {
        setUsername(profile.username);
        await supabase.rpc("record_login_day");
      }
    }
    void restoreAccount();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) setAuthUser(null);
    });
    return () => { cancelled = true; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadQuestions() {
      try {
        const response = await fetch("/api/questions");
        if (!response.ok) throw new Error("Question bank request failed");
        const payload = (await response.json()) as { questions: TriviaQuestion[] };
        if (!cancelled) { setQuestions(payload.questions); setQuestionsError(""); }
      } catch {
        if (!cancelled) setQuestionsError("Unable to load the question bank. Please check your Supabase connection and try again.");
      } finally { if (!cancelled) setQuestionsLoading(false); }
    }
    loadQuestions();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const query = typedTitle.trim();
    if (query.length < 2 || locked || selectedMovie) { setSuggestions([]); return; }
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/movies/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Movie search failed");
        const payload = (await response.json()) as { movies: Movie[] };
        setSuggestions(payload.movies);
      } catch (error) { if (error instanceof Error && error.name !== "AbortError") setSuggestions([]); }
    }, 180);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [typedTitle, locked, selectedMovie]);

  useEffect(() => {
    if (stage !== "playing" || locked) return;
    if (timeLeft <= 0) {
      setLocked(true); setSelectedMovie(null); setSuggestions([]); setAnswers((previous) => [...previous, false]); return;
    }
    const timer = window.setTimeout(() => setTimeLeft((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [stage, timeLeft, locked]);

  async function signInWithGoogle() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setAuthMessage("Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local to enable Google sign-in.");
      return;
    }
    setAuthBusy(true); setAuthMessage("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) { setAuthMessage(error.message); setAuthBusy(false); }
  }

  async function saveUsername() {
    const clean = username.trim();
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(clean)) {
      setAuthMessage("Use 3–20 characters: letters, numbers or underscores.");
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !authUser) return;
    setAuthBusy(true); setAuthMessage("");
    const { error } = await supabase.from("users").insert({ user_id: authUser.id, username: clean });
    if (error) {
      setAuthMessage(error.code === "23505" ? "That username is already taken. Try another." : error.message);
      setAuthBusy(false);
      return;
    }
    await supabase.rpc("record_login_day");
    setUsername(clean); setAuthBusy(false); setStage("mode");
  }

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    setAuthUser(null); setUsername(""); setAuthMessage(""); setStage("welcome");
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
    setRound(selected); setIndex(0); setAnswers([]); setTypedTitle(""); setSuggestions([]);
    setSelectedMovie(null); setLocked(false); setTimeLeft(TIME_LIMIT); setStage("playing");
  }

  function submitAnswer() {
    if (locked || !current || !selectedMovie) return;
    setLocked(true); setSuggestions([]);
    setAnswers((previous) => [...previous, selectedMovie.id === current.movieId]);
  }

  function nextQuestion() {
    if (index + 1 >= round.length) { setStage("results"); return; }
    setIndex((value) => value + 1); setTypedTitle(""); setSuggestions([]); setSelectedMovie(null); setLocked(false); setTimeLeft(TIME_LIMIT);
  }

  function goHome() {
    setStage("welcome"); setRound([]); setIndex(0); setAnswers([]); setTypedTitle("");
    setSuggestions([]); setSelectedMovie(null); setLocked(false);
  }

  function replay() {
    setRound([]); setIndex(0); setAnswers([]); setTypedTitle(""); setSuggestions([]);
    setSelectedMovie(null); setLocked(false); setStage("category");
  }

  return (
    <main className="club-page min-h-screen">
      <CinemaWall assets={wall} />
      <div className="club-shell mx-auto flex min-h-screen w-full max-w-[1440px] flex-col px-4 py-4 sm:px-7 lg:px-10">
        <header className="club-header flex items-center justify-between py-3">
          <button onClick={goHome} className="brand-mark text-left">THE MOVIE TRIVIA CLUB<span>.</span></button>
          <div className="header-tagline hidden items-center gap-2 sm:flex"><span className="header-dot"/> A POP CULTURE PLAYGROUND</div>
          <div className="header-actions">
            {authUser && <button className="account-chip" onClick={signOut} title="Sign out">{username || authUser.email || "Signed in"} · Sign out</button>}
            <button className="header-menu" onClick={() => setWallRefresh((v) => v + 1)} title="Shuffle the cinema wall">Shuffle wall ↻</button>
          </div>
        </header>

        <section className="club-stage flex-1">
          <div className="stage-topline"><span>THE CLUB ROOM</span><span>INDIAN CINEMA · WORLD CINEMA</span></div>

          {stage === "welcome" && (
            <div className="welcome-layout">
              <p className="eyebrow">A LITTLE OBSESSED WITH CINEMA?</p>
              <h1>Some movies<br/>stay <em>with you.</em></h1>
              <p className="welcome-deck">The lines, the scenes, the songs, the details. Let's see how much you really remember.</p>
              <div className="welcome-reel-mark"><span>NOW SHOWING</span><b>27 ORIGINAL CINEMA ILLUSTRATIONS · ONE VERY GOOD GAME</b></div>
              <div className="entry-actions">
                {authUser ? <button className="google-button" onClick={() => setStage("mode")}>Continue as {username || authUser.email || "member"} <span>↗</span></button> : <button className="google-button" onClick={signInWithGoogle} disabled={authBusy}><span className="google-g">G</span><span>{authBusy ? "Connecting…" : "Continue with Google"}</span></button>}
                <button className="guest-button" onClick={() => setStage("mode")}>Enter as a guest <span>↗</span></button>
                {authMessage && <p className="status-error auth-message">{authMessage}</p>}
              </div>
              <p className="entry-note">No account needed to play. Your score appears at the end of each round.</p>
            </div>
          )}

          {stage === "username" && (
            <div className="choice-panel username-panel">
              <button className="back-link" onClick={goHome}>← Back to Entry</button>
              <p className="eyebrow">ONE LAST THING</p>
              <h1>Claim your <em>player name.</em></h1>
              <p className="section-intro">This is how you'll appear on leaderboards and in future Fan Battles. You can use a nickname.</p>
              <div className="username-form">
                <label htmlFor="club-username">Choose a username</label>
                <input id="club-username" value={username} maxLength={20} onChange={(event) => setUsername(event.target.value)} placeholder="e.g. filmyforever" autoComplete="nickname" />
                <p className="helper-note">3–20 characters. Letters, numbers and underscores only.</p>
                {authMessage && <p className="status-error">{authMessage}</p>}
                <button className="primary-button" onClick={saveUsername} disabled={authBusy}>{authBusy ? "Saving…" : "Enter the club"} <span>↗</span></button>
              </div>
            </div>
          )}

          {stage === "mode" && (
            <div className="choice-panel">
              <button className="back-link" onClick={goHome}>← Back to Entry</button>
              <p className="eyebrow">WELCOME IN</p><h1>Pick your <em>play.</em></h1>
              <div className="mode-grid">
                <button className="mode-card mode-card-active" onClick={() => setStage("category")}><span className="mode-number">01 / SOLO</span><strong>Badly Worded Plots</strong><span>Ten films. Ten terrible summaries. Can you name them?</span><b>Choose your category ↗</b></button>
                <div className="mode-card mode-card-muted"><span className="mode-number">02 / COMMUNITY</span><strong>Fan Battles</strong><span>SRK vs Salman. Era vs era. Your fandom, put to the test.</span><b>Coming soon</b></div>
              </div>
            </div>
          )}

          {stage === "category" && (
            <div className="choice-panel category-panel">
              <button className="back-link" onClick={() => setStage("mode")}>← Back to Game</button>
              <p className="eyebrow">SOLO MODE · BADLY WORDED PLOTS</p><h1>Choose your <em>universe.</em></h1>
              <p className="section-intro">Pick a film universe or genre. Ten questions, fifteen seconds each. One question per movie.</p>
              <div className="category-chips">
                {categories.map((item) => {
                  const count = new Set(questions.filter((q) => item === "All Movies" || item === q.industry || item === q.category).map((q) => q.movieId)).size;
                  const available = !questionsLoading && !questionsError && count >= ROUND_SIZE;
                  return <button key={item} disabled={!available} onClick={() => setCategory(item)} className={`category-chip ${category === item ? "selected" : ""}`} title={available ? `${count} movies available` : `Coming soon: ${count} of ${ROUND_SIZE} movies available`}>{item}<small>{count}</small></button>;
                })}
              </div>
              <div className="category-footer">
                <div>{questionsLoading ? <p className="status-good">Loading the question bank…</p> : questionsError ? <p className="status-error">{questionsError}</p> : <p className="status-muted">{new Set(eligibleQuestions.map((q) => q.movieId)).size} movies available in this selection.</p>}</div>
                <button disabled={questionsLoading || Boolean(questionsError) || new Set(eligibleQuestions.map((q) => q.movieId)).size < ROUND_SIZE} onClick={beginRound} className="primary-button">Start the round <span>↗</span></button>
              </div>
            </div>
          )}

          {stage === "playing" && current && (
            <div className="game-layout">
              <div className="game-prompt">
                <button className="back-link" onClick={goHome}>← Exit Round</button>
                <p className="eyebrow">{current.industry} · {current.category}</p>
                <div className="question-count">QUESTION <strong>{String(index + 1).padStart(2,"0")}</strong><span>/ {String(round.length).padStart(2,"0")}</span></div>
                <div className="plot-film-frame" aria-label="Badly worded movie plot">
                  <h2>{current.plot}</h2>
                </div>
                <div className="progress-track"><div style={{width:`${((index+1)/round.length)*100}%`}}/></div>
                <p className="progress-caption">{index + 1} OF {round.length} FILMS</p>
              </div>
              <div className="answer-panel">
                <div className="timer-row"><span>YOUR ANSWER</span><span className={`timer ${timeLeft <= 5 ? "timer-danger" : ""}`}>00:{String(timeLeft).padStart(2,"0")}</span></div>
                <label htmlFor="movie-answer">Which movie are we talking about?</label>
                <div className="answer-input-wrap">
                  <input id="movie-answer" autoComplete="off" value={typedTitle} disabled={locked} onChange={(event) => {setSelectedMovie(null);setTypedTitle(event.target.value);}} placeholder="Start typing the movie title…" />
                  {suggestions.length > 0 && !locked && !selectedMovie && <div className="suggestion-list">{suggestions.map((movie)=><button key={movie.id} type="button" onClick={()=>{setSelectedMovie(movie);setTypedTitle(movie.title);setSuggestions([]);}}><span>{movie.title}</span><small>{movie.releaseYear} · {movie.originalLanguage}</small></button>)}</div>}
                </div>
                {selectedMovie && <p className="selected-note">Selected: {selectedMovie.title} ({selectedMovie.releaseYear})</p>}
                {!selectedMovie && typedTitle.trim().length >= 2 && suggestions.length === 0 && !locked && <p className="helper-note">No exact title prefix matches. Keep typing the movie's correct title.</p>}
                {!locked && <button onClick={submitAnswer} disabled={!selectedMovie} className="primary-button answer-submit">Lock answer <span>↗</span></button>}
                {locked && <div className="answer-feedback"><div><strong>{selectedMovie ? (selectedMovie.id === current.movieId ? "You got it." : `Not quite. The answer was ${current.movieTitle ?? getMovie(current.movieId)?.title ?? "the correct movie"}.`) : `Time's up. The answer was ${current.movieTitle ?? getMovie(current.movieId)?.title ?? "the correct movie"}.`}</strong><p>{selectedMovie ? `Your answer: ${selectedMovie.title}` : "No answer submitted."}</p></div><button onClick={nextQuestion}>{index + 1 === round.length ? "See results →" : "Next question →"}</button></div>}
              </div>
            </div>
          )}

          {stage === "results" && (
            <div className="results-panel"><p className="eyebrow">ROUND COMPLETE</p><h1>{score}<span> / {round.length}</span></h1><p className="results-line">{score === round.length ? "Flawless. Someone knows their cinema." : score >= round.length * .7 ? "Solid movie knowledge. Respect." : "A plot twist. Time for another round."}</p><div className="results-film-frame"><div className="results-list">{round.map((question,i)=><div key={question.id}><div><strong>{question.movieTitle ?? getMovie(question.movieId)?.title ?? "Unknown movie"}</strong><p>{question.plot}</p></div><b className={answers[i] ? "correct" : "missed"}>{answers[i] ? "CORRECT" : "MISSED"}</b></div>)}</div></div><div className="results-actions"><button className="primary-button" onClick={replay}>Play another round ↗</button><button className="back-link results-back-link" onClick={goHome}>← Back to Entry</button></div><p className="entry-note">{authUser ? "Your account is signed in. Saved game history and official leaderboards will be added in a future update." : "Guest scores are currently local to this session. Sign in to the club to unlock account features as they arrive."}</p></div>
          )}
        </section>
        <footer className="club-footer"><span>THE MOVIE TRIVIA CLUB</span><span>BUILT FOR PEOPLE WHO KNOW THEIR CINEMA.</span></footer>
      </div>
    </main>
  );
}
