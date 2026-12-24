import { createHash, randomBytes, randomInt } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase";

export const runtime = "nodejs";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const jsonError = (message: string, status = 400) => NextResponse.json({ error: message }, { status });
const requestWindows = new Map<string, { count: number; expiresAt: number }>();
function rateLimited(request: NextRequest, action: string, limit: number) {
  const ip = (request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "unknown").split(",")[0].trim();
  const key = `${action}:${ip}`;
  const now = Date.now();
  const current = requestWindows.get(key);
  if (!current || current.expiresAt <= now) { requestWindows.set(key, { count: 1, expiresAt: now + 60_000 }); return false; }
  current.count += 1;
  return current.count > limit;
}
async function broadcastRoom(admin: NonNullable<ReturnType<typeof getSupabaseAdminClient>>, roomId: string) {
  const channel = admin.channel(`friends-room-${roomId}`);
  await channel.send({ type: "broadcast", event: "room-update", payload: { roomId, at: Date.now() } });
  await admin.removeChannel(channel);
}

async function identity(request: NextRequest) {
  const admin = getSupabaseAdminClient();
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!admin) throw new Error("Supabase server configuration is missing.");
  if (!bearer) return { admin, userId: null as string | null };
  const url = process.env.SUPABASE_URL!;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  if (!key) throw new Error("Supabase public key is missing.");
  const authClient = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await authClient.auth.getUser(bearer);
  if (error || !data.user) throw new Error("Your sign-in session is no longer valid.");
  return { admin, userId: data.user.id };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const action = String(body.action ?? "");
    const { admin, userId } = await identity(request);
    if (action === "create" && rateLimited(request, "create", 8)) return jsonError("Too many room creation attempts. Please try again shortly.", 429);
    if (action === "join" && rateLimited(request, "join", 20)) return jsonError("Too many join attempts. Please try again shortly.", 429);

    if (action === "create") {
      let username = String(body.username ?? "").trim().slice(0, 24);
      if (userId) { const { data: profile } = await admin.from("users").select("username").eq("user_id", userId).maybeSingle(); username = String(profile?.username ?? "").trim().slice(0,24); if (!username) return jsonError("Your club username is missing. Please finish your profile before creating a room.", 403); }
      const category = String(body.category ?? "All Movies");
      const count = Number(body.questionCount);
      if (username.length < 1 || ![3,5,7].includes(count)) return jsonError("Choose a display name and 3, 5 or 7 questions.");
      const inviteToken = randomBytes(24).toString("base64url");
      const roomCode = String(randomInt(100000, 1000000));
      const guestToken = userId ? null : randomBytes(32).toString("base64url");
      const { data, error } = await admin.rpc("create_friends_room", {
        p_category_key: category, p_question_count: count, p_username: username, p_user_id: userId,
        p_invite_token_hash: hash(inviteToken), p_room_code_hash: hash(roomCode), p_guest_token_hash: guestToken ? hash(guestToken) : null,
      });
      if (error || !data?.[0]) return jsonError(error?.message ?? "Could not create room.", 500);
      return NextResponse.json({ ...data[0], inviteToken, roomCode, guestToken, inviteUrl: `${request.nextUrl.origin}/friends?friend=${inviteToken}` });
    }

    if (action === "join") {
      const inviteToken = String(body.inviteToken ?? "");
      const roomCode = String(body.roomCode ?? "");
      let username = String(body.username ?? "").trim().slice(0,24);
      if (!inviteToken || !/^\d{6}$/.test(roomCode) || username.length < 1) return jsonError("Enter your name and the six-digit room code.");
      if (userId) { const { data: profile } = await admin.from("users").select("username").eq("user_id", userId).maybeSingle(); username = String(profile?.username ?? "").trim().slice(0,24); if (!username) return jsonError("Your club username is missing. Please finish your profile before joining.", 403); }
      const guestToken = userId ? null : randomBytes(32).toString("base64url");
      const { data, error } = await admin.rpc("join_friends_room", { p_invite_token_hash: hash(inviteToken), p_room_code_hash: hash(roomCode), p_username: username, p_user_id: userId, p_guest_token_hash: guestToken ? hash(guestToken) : null });
      if (error || !data?.[0]) return jsonError(error?.message ?? "Could not join this room.", error?.message?.includes("full") ? 409 : 403);
      const participant = { id: data[0].participant_id, room_id: data[0].room_id, username: data[0].username, is_host: data[0].is_host, is_ready: data[0].is_ready };
      await broadcastRoom(admin, participant.room_id);
      return NextResponse.json({ participant, guestToken });
    }

    const participantId = String(body.participantId ?? "");
    const guestToken = String(body.guestToken ?? "");
    const { data: participant, error: participantError } = await admin.from("game_room_participants").select("id,room_id,user_id,identity_type,guest_session_token_hash,is_host").eq("id", participantId).maybeSingle();
    if (participantError || !participant) return jsonError("Participant session not found.", 404);
    if (participant.user_id ? participant.user_id !== userId : (!guestToken || participant.guest_session_token_hash !== hash(guestToken))) return jsonError("Participant authentication failed.", 403);

    if (action === "leave") {
      if (participant.is_host) {
        const { error } = await admin.from("game_rooms").update({ status: "cancelled", cancelled_at: new Date().toISOString() }).eq("id", participant.room_id).eq("status", "waiting");
        if (error) return jsonError(error.message, 500);
        await broadcastRoom(admin, participant.room_id);
      }
      return NextResponse.json({ ok: true });
    }
    if (action === "ready") {
      const { data: currentRoom } = await admin.from("game_rooms").select("status").eq("id", participant.room_id).single();
      if (currentRoom?.status !== "waiting") return jsonError("Readiness is locked after the game starts.", 409);
      const { error } = await admin.from("game_room_participants").update({ is_ready: Boolean(body.ready), last_seen_at: new Date().toISOString() }).eq("id", participantId);
      if (error) return jsonError(error.message, 500);
      await broadcastRoom(admin, participant.room_id);
      return NextResponse.json({ ok: true });
    }
    if (action === "start") {
      if (!participant.is_host) return jsonError("Only the host can start the game.", 403);
      const { data, error } = await admin.rpc("start_friends_room", { p_room_id: participant.room_id });
      if (error) return jsonError(error.message, 409);
      await broadcastRoom(admin, participant.room_id);
      return NextResponse.json({ startedAt: data });
    }
    if (action === "answer") {
      const { data, error } = await admin.rpc("submit_friends_answer", {
        p_participant_id: participantId, p_question_order: Number(body.questionOrder),
        p_selected_movie_id: body.movieId ? String(body.movieId) : null,
        p_time_taken_ms: Number(body.timeTakenMs ?? 0), p_unanswered: Boolean(body.unanswered),
      });
      if (error) return jsonError(error.message, 409);
      await broadcastRoom(admin, participant.room_id);
      return NextResponse.json({ result: data?.[0] ?? null });
    }
    if (action === "state" || action === "results") {
      const { error: syncError } = await admin.rpc("sync_friends_participant", { p_participant_id: participantId });
      if (syncError) return jsonError(syncError.message, 500);
      const { data: roomBefore, error: roomError } = await admin.from("game_rooms").select("id,status,created_at,question_count,category_key,question_1_id,question_2_id,question_3_id,question_4_id,question_5_id,question_6_id,question_7_id,started_at,game_deadline_at,completed_at,results_expires_at,results_snapshot").eq("id", participant.room_id).single();
      if (roomError) return jsonError(roomError.message, 500);
      if (roomBefore.status === "in_progress") {
        const { error: finalizeError } = await admin.rpc("finalize_friends_room", { p_room_id: participant.room_id });
        if (finalizeError) return jsonError(finalizeError.message, 500);
      }
      if (roomBefore.status === "completed") await admin.rpc("expire_friends_room", { p_room_id: participant.room_id });
      const { data: room, error: refreshedRoomError } = await admin.from("game_rooms").select("id,status,created_at,question_count,category_key,question_1_id,question_2_id,question_3_id,question_4_id,question_5_id,question_6_id,question_7_id,started_at,game_deadline_at,completed_at,results_expires_at,results_snapshot").eq("id", participant.room_id).single();
      if (refreshedRoomError || !room) return jsonError("Could not retrieve room state.", 404);
      await admin.from("game_room_participants").update({ last_seen_at: new Date().toISOString() }).eq("id", participantId);
      const { data: players, error: playersError } = await admin.from("game_room_participants").select("id,username,is_host,is_ready,current_question_index,question_started_at,completed_at,last_seen_at").eq("room_id", participant.room_id).order("joined_at");
      if (playersError) return jsonError(playersError.message, 500);
      if (room.status === "waiting") {
        const { data: cancelled } = await admin.rpc("cancel_stale_friends_host", { p_room_id: participant.room_id });
        if (cancelled) { room.status = "cancelled"; await broadcastRoom(admin, participant.room_id); }
      }
      const qids = [room.question_1_id,room.question_2_id,room.question_3_id,room.question_4_id,room.question_5_id,room.question_6_id,room.question_7_id].filter(Boolean).slice(0,room.question_count);
      let qs: Array<Record<string, unknown>> = [];
      if (body.includeQuestions !== false) {
        const { data, error: qsError } = await admin.from("questions").select("id,badly_worded_plot").in("id", qids);
        if (qsError) return jsonError(qsError.message, 500);
        qs = data ?? [];
      }
      const visiblePlayers = (players ?? []).map(p => p.id === participantId ? p : ({ ...p, current_question_index: null, question_started_at: null, completed_at: null }));
      let results = room.status === "completed" ? (room.results_snapshot ?? null) : null;
      if (room.status === "completed" && !results) {
        const { data: resultRows, error: resultError } = await admin.rpc("get_friends_room_results", { p_room_id: participant.room_id });
        if (resultError) return jsonError(resultError.message, 500);
        results = resultRows ?? [];
      }
      const publicRoom = { id: room.id, status: room.status, created_at: room.created_at, question_count: room.question_count, category_key: room.category_key, started_at: room.started_at, game_deadline_at: room.game_deadline_at, completed_at: room.completed_at, results_expires_at: room.results_expires_at };
      return NextResponse.json({ room: publicRoom, players: visiblePlayers, participantCount: players?.length ?? 0, serverNow: new Date().toISOString(), answers: [], ownAnswers: [], results, questions: qids.map(id => (qs ?? []).find(q => q.id === id)).filter(Boolean) });
    }
    return jsonError("Unknown room action.");
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Unexpected room error.", 500);
  }
}
