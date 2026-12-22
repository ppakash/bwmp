"use client";

import { useEffect, useMemo, useState } from "react";
import { categories, questions, type TriviaQuestion, getMovie } from "@/data/questions";
import type { Movie } from "@/data/movies";

type Screen = "home" | "setup" | "playing" | "results";
const ROUND_SIZE = 10;
const TIME_LIMIT = 15;

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export default function Home() {
  const [screen, setScreen] = useState<Screen>("home");
  const [category, setCategory] = useState("All Movies");
  const [round, setRound] = useState<TriviaQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [typedTitle, setTypedTitle] = useState("");
  const [suggestions, setSuggestions] = useState<Movie[]>([]);
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT);
  const [locked, setLocked] = useState(false);

  const current = round[index];
  const score = answers.filter(Boolean).length;

  const eligibleQuestions = useMemo(
    () => questions.filter((q) => category === "All Movies" || category === q.industry || category === q.category),
    [category],
  );

  // Strict prefix autocomplete. Suggestions are canonical catalogue records, not free-form strings.
  useEffect(() => {
    const query = typedTitle.trim();
    if (query.length < 2 || locked || selectedMovie) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/movies/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Movie search failed");
        const payload = (await response.json()) as { movies: Movie[] };
        setSuggestions(payload.movies);
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") setSuggestions([]);
      }
    }, 180);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [typedTitle, locked, selectedMovie]);

  useEffect(() => {
    if (screen !== "playing" || locked) return;
    if (timeLeft <= 0) {
      setLocked(true);
      setSelectedMovie(null);
      setSuggestions([]);
      setAnswers((previous) => [...previous, false]);
      return;
    }
    const timer = window.setTimeout(() => setTimeLeft((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [screen, timeLeft, locked]);

  function beginRound() {
    if (eligibleQuestions.length < ROUND_SIZE) return;
    setRound(shuffle(eligibleQuestions).slice(0, ROUND_SIZE));
    setIndex(0);
    setAnswers([]);
    setTypedTitle("");
    setSuggestions([]);
    setSelectedMovie(null);
    setLocked(false);
    setTimeLeft(TIME_LIMIT);
    setScreen("playing");
  }

  function submitAnswer() {
    if (locked || !current || !selectedMovie) return;
    setLocked(true);
    setSuggestions([]);
    setAnswers((previous) => [...previous, selectedMovie.id === current.movieId]);
  }

  function nextQuestion() {
    if (index + 1 >= round.length) {
      setScreen("results");
      return;
    }
    setIndex((value) => value + 1);
    setTypedTitle("");
    setSuggestions([]);
    setSelectedMovie(null);
    setLocked(false);
    setTimeLeft(TIME_LIMIT);
  }

  function reset() {
    setScreen("home");
    setRound([]);
    setIndex(0);
    setAnswers([]);
    setTypedTitle("");
    setSuggestions([]);
    setSelectedMovie(null);
    setLocked(false);
  }

  function replay() {
    setScreen("setup");
    setRound([]);
    setIndex(0);
    setAnswers([]);
    setTypedTitle("");
    setSuggestions([]);
    setSelectedMovie(null);
    setLocked(false);
  }

  return (
    <main className="min-h-screen bg-[#f7f3ea] text-[#151515]">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 py-5 sm:px-8 lg:px-10">
        <header className="flex items-center justify-between border-b border-black/10 py-4">
          <button onClick={reset} className="text-lg font-black tracking-tight">THE MOVIE TRIVIA CLUB<span className="text-[#d94141]">.</span></button>
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#2f6b54]">A pop culture playground</span>
        </header>

        {screen === "home" && (
          <section className="grid flex-1 items-center gap-10 py-12 lg:grid-cols-[1.1fr_.9fr]">
            <div>
              <p className="mb-4 inline-flex rounded-md bg-[#d94141] px-3 py-2 text-sm font-bold text-white">For people who take movies a little too seriously</p>
              <h1 className="max-w-3xl text-5xl font-black leading-[1.02] sm:text-7xl">How well do you <span className="text-[#2f6b54]">really</span> know your movies?</h1>
              <p className="mt-5 max-w-xl text-xl leading-8 text-[#4b4840]">Terrible plot summaries. Very good movie knowledge. Fifteen seconds to prove it.</p>
              <div className="mt-8"><button onClick={() => setScreen("setup")} className="rounded-md bg-[#151515] px-6 py-4 font-black text-white shadow-[6px_6px_0_#2f6b54] transition hover:-translate-y-0.5">Play solo →</button></div>
            </div>
            <div className="grid gap-3">
              {[
                { n: "01", t: "Pick your category", d: "Choose a film universe or genre." },
                { n: "02", t: "Decode the plot", d: "Ten badly worded plots. Fifteen seconds each." },
                { n: "03", t: "See how you did", d: "Get your score and see which movies you missed." },
              ].map((item) => <div key={item.n} className="rounded-lg border border-black/10 bg-white p-5 shadow-sm"><span className="text-sm font-black text-[#d94141]">{item.n}</span><p className="mt-2 text-2xl font-black">{item.t}</p><p className="mt-1 text-[#4b4840]">{item.d}</p></div>)}
              <div className="rounded-lg border-2 border-dashed border-black/20 bg-[#f0eadf] p-5 opacity-80"><div className="flex items-center justify-between gap-3"><p className="text-xl font-black">Fan Battles</p><span className="rounded-full bg-white px-3 py-1 text-xs font-black uppercase tracking-wider text-[#6b665d]">Coming soon</span></div><p className="mt-2 text-sm leading-6 text-[#4b4840]">Superstar showdowns and head-to-head movie challenges. We&apos;re getting this ready for a future event.</p></div>
            </div>
          </section>
        )}

        {screen === "setup" && (
          <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center py-12">
            <p className="text-sm font-black uppercase tracking-[.18em] text-[#2f6b54]">Solo mode</p>
            <h1 className="mt-3 text-4xl font-black sm:text-5xl">Choose your category.</h1>
            <p className="mt-3 text-[#4b4840]">Pick a film universe or genre. Your round has ten questions, with fifteen seconds for each.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {categories.map((item) => {
                const count = questions.filter((q) => item === "All Movies" || item === q.industry || item === q.category).length;
                const available = count >= ROUND_SIZE;
                return <button key={item} disabled={!available} onClick={() => setCategory(item)} className={`rounded-md border px-4 py-2 text-left font-bold transition ${category === item ? "border-[#151515] bg-[#151515] text-white" : "border-black/15 bg-white"} disabled:cursor-not-allowed disabled:opacity-40`} title={available ? `${count} questions available` : `Coming soon: ${count} of ${ROUND_SIZE} questions available`}>{item}<span className={`ml-2 text-xs ${category === item ? "text-white/70" : "text-[#777]"}`}>{count}/{ROUND_SIZE}</span></button>;
              })}
            </div>
            <p className="mt-4 text-sm leading-6 text-[#6b665d]">A category becomes playable once its question bank has at least ten questions. The starter bank currently has ten illustrative questions.</p>
            <div className="mt-8 flex gap-3"><button disabled={eligibleQuestions.length < ROUND_SIZE} onClick={beginRound} className="rounded-md bg-[#151515] px-6 py-4 font-black text-white disabled:cursor-not-allowed disabled:opacity-40">Start round →</button><button onClick={reset} className="rounded-md border border-black/20 px-5 py-4 font-bold">Back</button></div>
          </section>
        )}

        {screen === "playing" && current && (
          <section className="grid flex-1 gap-8 py-10 lg:grid-cols-[.8fr_1.2fr]">
            <aside>
              <p className="text-sm font-black uppercase tracking-[.18em] text-[#2f6b54]">{current.industry} · {current.category}</p>
              <h2 className="mt-3 text-3xl font-black sm:text-4xl">Question {index + 1} of {round.length}</h2>
              <p className="mt-5 text-xl leading-8 text-[#333029]">{current.plot}</p>
              <div className="mt-6 h-3 overflow-hidden rounded-full bg-black/10"><div className="h-full bg-[#2f6b54]" style={{ width: `${((index + 1) / round.length) * 100}%` }} /></div>
            </aside>
            <div>
              <div className="mb-4 flex items-center justify-between"><span className="text-sm font-bold text-[#4b4840]">{current.difficulty} question</span><span className={`rounded-md px-4 py-2 text-xl font-black tabular-nums ${timeLeft <= 5 ? "bg-[#d94141] text-white" : "bg-[#d9b44a]"}`}>00:{String(timeLeft).padStart(2, "0")}</span></div>
              <label htmlFor="movie-answer" className="mb-2 block text-sm font-bold text-[#4b4840]">Which movie are we talking about?</label>
              <div className="relative">
                <input id="movie-answer" autoComplete="off" value={typedTitle} disabled={locked} onChange={(event) => { setSelectedMovie(null); setTypedTitle(event.target.value); }} placeholder="Start typing the movie title..." className="w-full rounded-lg border border-black/20 bg-white px-4 py-4 text-lg outline-none ring-[#2f6b54] placeholder:text-[#999] focus:ring-2 disabled:bg-[#f0eadf]" />
                {suggestions.length > 0 && !locked && !selectedMovie && (
                  <div className="absolute z-10 mt-2 max-h-64 w-full overflow-y-auto rounded-lg border border-black/15 bg-white shadow-xl">
                    {suggestions.map((movie) => <button key={movie.id} type="button" onClick={() => { setSelectedMovie(movie); setTypedTitle(movie.title); setSuggestions([]); }} className="flex w-full items-center justify-between gap-4 border-b border-black/5 px-4 py-3 text-left last:border-0 hover:bg-[#f7f3ea]"><span className="font-bold">{movie.title}</span><span className="shrink-0 text-xs text-[#6b665d]">{movie.releaseYear} · {movie.originalLanguage}</span></button>)}
                  </div>
                )}
              </div>
              {selectedMovie && <p className="mt-2 text-sm font-semibold text-[#2f6b54]">Selected: {selectedMovie.title} ({selectedMovie.releaseYear})</p>}
              {!selectedMovie && typedTitle.trim().length >= 2 && suggestions.length === 0 && !locked && <p className="mt-2 text-sm text-[#6b665d]">No exact title prefix matches. Keep typing the movie's correct title.</p>}
              {!locked && <button onClick={submitAnswer} disabled={!selectedMovie} className="mt-4 rounded-md bg-[#151515] px-6 py-4 font-black text-white disabled:cursor-not-allowed disabled:opacity-40">Lock answer →</button>}
              {locked && (
                <div className="mt-5 flex flex-col gap-3 rounded-lg bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="font-bold">{selectedMovie ? (selectedMovie.id === current.movieId ? "You got it." : `Not quite. The answer was ${getMovie(current.movieId)?.title ?? "the correct movie"}.`) : `Time's up. The answer was ${getMovie(current.movieId)?.title ?? "the correct movie"}.`}</p><p className="mt-1 text-sm text-[#6b665d]">{selectedMovie ? `Your answer: ${selectedMovie.title}` : "No answer submitted."}</p></div>
                  <button onClick={nextQuestion} className="shrink-0 rounded-md bg-[#151515] px-5 py-3 font-black text-white">{index + 1 === round.length ? "See results" : "Next →"}</button>
                </div>
              )}
            </div>
          </section>
        )}

        {screen === "results" && (
          <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center py-12">
            <p className="text-sm font-black uppercase tracking-[.18em] text-[#2f6b54]">Round complete</p><h1 className="mt-3 text-5xl font-black">{score}/{round.length}</h1><p className="mt-3 text-xl text-[#4b4840]">{score === round.length ? "Flawless. Someone knows their cinema." : score >= round.length * 0.7 ? "Solid movie knowledge. Respect." : "A plot twist: time for another round."}</p>
            <div className="mt-8 grid gap-2">{round.map((question, i) => <div key={question.id} className="flex items-center justify-between gap-4 rounded-md border border-black/10 bg-white p-3"><div><p className="font-bold">{getMovie(question.movieId)?.title ?? "Unknown movie"}</p><p className="text-sm text-[#4b4840]">{question.plot}</p></div><span className={`shrink-0 font-black ${answers[i] ? "text-[#2f6b54]" : "text-[#d94141]"}`}>{answers[i] ? "Correct" : "Missed"}</span></div>)}</div>
            <div className="mt-8 flex flex-wrap gap-3"><button onClick={replay} className="rounded-md bg-[#151515] px-6 py-4 font-black text-white">Play again →</button><button onClick={reset} className="rounded-md border border-black/20 px-5 py-4 font-bold">Home</button></div>
            <p className="mt-5 text-xs text-[#6b665d]">This is a casual, local score. There are no accounts or official leaderboards in this MVP.</p>
          </section>
        )}

        <footer className="border-t border-black/10 py-4 text-xs text-[#6b665d]">A work in progress. Built for people who know their movies.</footer>
      </div>
    </main>
  );
}
