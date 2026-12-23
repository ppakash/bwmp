"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

type Entry = { rank: number; userId: string; username: string; score: number; averageCorrectTimeMs: number | null };
type LeaderboardPayload = { entries: Entry[]; yourRank: { userId: string; rank: number; score: number; averageCorrectTimeMs: number | null } | null };

export default function HighScoresPage() {
  const [payload, setPayload] = useState<LeaderboardPayload>({ entries: [], yourRank: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
        const response = await fetch("/api/leaderboard", { headers: data.session?.access_token ? { Authorization: `Bearer ${data.session.access_token}` } : {} });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "The high-score board is unavailable.");
        if (active) setPayload(result as LeaderboardPayload);
      } catch (cause) { if (active) setError(cause instanceof Error ? cause.message : "The high-score board is unavailable."); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, []);

  const topThree = payload.entries.slice(0, 3);
  const second = topThree[1];
  const champion = topThree[0];
  const third = topThree[2];
  const rest = payload.entries.slice(3);
  const isListed = payload.yourRank ? payload.entries.some((entry) => entry.userId === payload.yourRank?.userId) : false;

  return <main className="arcade-page"><div className="arcade-shell">
    <header className="arcade-header"><a className="arcade-brand" href="/">THE MOVIE TRIVIA CLUB<span>.</span></a><a className="arcade-back" href="/">← BACK TO THE CLUB</a></header>
    <section className="arcade-cabinet">
      <div className="arcade-cabinet-top"><span className="arcade-kicker">INSERT COIN · TEST YOUR KNOWLEDGE</span><span className="arcade-power"><i/> MACHINE ONLINE</span></div>
      <div className="arcade-screen">
        <div className="arcade-screen-header"><div><p className="arcade-kicker">SOLO MODE · ALL-TIME</p><h1>HIGH SCORES</h1></div><div className="arcade-screen-mark">MTC<span>●</span></div></div>
        <p className="arcade-subtitle">THEY KNOW THEIR MOVIES. DO YOU?</p>
        {loading ? <div className="arcade-empty">LOADING HIGH SCORES…</div> : error ? <div className="arcade-empty">{error}</div> : payload.entries.length === 0 ? <div className="arcade-empty"><strong>THE BOARD IS WAITING.</strong><span>Be among the first to put your name up here.</span><a href="/">PLAY YOUR FIRST ROUND ↗</a></div> : <>
          <section className="arcade-podium" aria-label="Top three players">
            {second && <div className="arcade-podium-player second"><span className="podium-place">{String(second.rank).padStart(2, "0")}</span><strong>{second.username}</strong><b>{second.score}/7</b></div>}
            {champion && <div className="arcade-podium-player champion"><span className="podium-crown">♛</span><span className="podium-place">{String(champion.rank).padStart(2, "0")}</span><strong>{champion.username}</strong><b>{champion.score}/7</b><small>HIGH-SCORE HOLDER</small></div>}
            {third && <div className="arcade-podium-player third"><span className="podium-place">{String(third.rank).padStart(2, "0")}</span><strong>{third.username}</strong><b>{third.score}/7</b></div>}
          </section>
          <div className="arcade-table-heading"><span>RANK</span><span>PLAYER</span><span>SCORE</span></div>
          <div className="arcade-scroll-list" role="region" aria-label="All-time solo rankings, positions four to one hundred" tabIndex={0}>
            {rest.length ? rest.map((entry) => <div className={`arcade-score-row ${payload.yourRank?.userId === entry.userId ? "is-you" : ""}`} key={`${entry.rank}-${entry.username}`}><span className="arcade-rank">{String(entry.rank).padStart(2, "0")}</span><strong>{entry.username}</strong><b>{entry.score}/7</b></div>) : <p className="arcade-list-empty">THE REST OF THE BOARD IS YOURS TO FILL.</p>}
          </div>
        </>}
        {payload.yourRank && !isListed && <div className="arcade-your-rank"><span>YOUR BEST POSITION</span><strong>#{payload.yourRank.rank}</strong><b>{payload.yourRank.score}/7</b></div>}
        <div className="arcade-screen-footer"><span>ONE PLAYER · ONE BEST SCORE</span><span>THE MOVIE TRIVIA CLUB</span></div>
      </div>
      <div className="arcade-cabinet-bottom"><span className="arcade-speaker"/><span className="arcade-cabinet-label">HIGH SCORE TERMINAL · SOLO DIVISION</span><span className="arcade-speaker"/></div>
    </section>
    <footer className="arcade-page-footer"><span>BUILT FOR PEOPLE WHO KNOW THEIR CINEMA.</span><a href="/">BACK TO GAME ↗</a></footer>
  </div></main>;
}
