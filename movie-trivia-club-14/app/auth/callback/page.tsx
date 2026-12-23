"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Completing your Google sign-in…");

  useEffect(() => {
    let active = true;
    async function completeSignIn() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        await Promise.resolve();
        if (active) setMessage("Supabase browser configuration is missing. Please check your environment variables.");
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const oauthError = params.get("error_description") || params.get("error");
      if (oauthError) {
        await Promise.resolve();
        if (active) setMessage(`Google sign-in was not completed: ${oauthError}`);
        return;
      }
      if (!code) {
        await Promise.resolve();
        if (active) setMessage("We couldn't find the sign-in code. Return to the club and start Google sign-in again in this same browser.");
        return;
      }
      // The browser client disables automatic URL detection so this callback owns
      // the PKCE exchange and cannot race Supabase's automatic callback handler.
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!active) return;
      if (error) {
        setMessage(`Sign-in couldn't be completed: ${error.message}. Please restart sign-in in the same browser profile.`);
        return;
      }
      router.replace("/");
    }
    void completeSignIn();
    return () => { active = false; };
  }, [router]);

  return <main className="auth-callback"><p className="eyebrow">THE MOVIE TRIVIA CLUB</p><h1>{message}</h1></main>;
}
