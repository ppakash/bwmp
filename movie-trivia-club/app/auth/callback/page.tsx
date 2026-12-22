"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Completing your Google sign-in…");

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setMessage("Supabase browser configuration is missing. Please check your environment variables.");
      return;
    }
    const code = new URLSearchParams(window.location.search).get("code");
    if (!code) {
      setMessage("We couldn't find the sign-in code. Please return to the club and try again.");
      return;
    }
    void supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
      if (error) {
        setMessage(`Sign-in couldn't be completed: ${error.message}`);
        return;
      }
      router.replace("/");
    });
  }, [router]);

  return <main className="auth-callback"><p className="eyebrow">THE MOVIE TRIVIA CLUB</p><h1>{message}</h1></main>;
}
