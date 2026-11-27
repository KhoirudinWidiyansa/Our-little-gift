import quizData from "@/data/quiz-content.json";
import { createMessage } from "@/services/messages";
import { getSupabaseClient } from "@/services/auth";
import type { ISODateString } from "@/types";

export interface QuizOption {
  id: string;
  text: string;
  is_correct: boolean;
}

export interface QuizQuestion {
  id: string;
  text: string;
  type: string;
  hint: string;
  options: QuizOption[];
  explanation: string;
}

export interface GameRewardConfig {
  perfect_score_message: string;
  good_score_message: string;
  low_score_message: string;
  perfect_threshold: number;
  good_threshold: number;
}

export interface GameSession {
  id: string;
  relationshipId: string;
  gameId: string;
  userId: string;
  score: number;
  maxScore: number;
  percentage: number;
  completedAt: ISODateString;
  rewardMessageId?: string;
}

export interface GameInfo {
  id: string;
  title: string;
  description: string;
  difficulty: "Mudah" | "Sedang" | "Menantang";
  duration: string;
  icon: "sparkles" | "game" | "heart";
  tag: "MVP Wajib" | "Puzzle Kenangan" | "Game Santai";
}

export const AVAILABLE_GAMES: GameInfo[] = [
  {
    id: "quiz",
    title: "How Well Do You Know Us?",
    description: "Kuis 10 pertanyaan seputar detail, tanggal penting, dan momen manis perjalanan hubungan kalian.",
    difficulty: "Mudah",
    duration: "3-5 menit",
    icon: "sparkles",
    tag: "MVP Wajib",
  },
  {
    id: "puzzle",
    title: "Memory Puzzle",
    description: "Susun kembali kepingan foto kenangan semesta kecil kalian hingga utuh dan indah.",
    difficulty: "Sedang",
    duration: "2-4 menit",
    icon: "game",
    tag: "Puzzle Kenangan",
  },
  {
    id: "catcher",
    title: "Catch Our Hearts",
    description: "Kumpulkan hati dan bintang cinta yang berjatuhan di orbit kalian sebelum waktu habis.",
    difficulty: "Mudah",
    duration: "1 menit",
    icon: "heart",
    tag: "Game Santai",
  },
];

export function getQuizQuestions(): QuizQuestion[] {
  return (quizData.questions as QuizQuestion[]) || [];
}

export function getQuizRewardConfig(): GameRewardConfig {
  return quizData.reward.config as GameRewardConfig;
}

// Fase 3: riwayat sesi tersimpan di tabel game_sessions. Id game dari
// katalog seeded di migrasi 007 dipetakan dari slug UI (quiz/puzzle/catcher).

const GAME_SLUG_TO_TYPE: Record<string, "quiz" | "puzzle" | "heart_catcher"> = {
  quiz: "quiz",
  puzzle: "puzzle",
  catcher: "heart_catcher",
};

// UUID katalog dari migrasi 007 (stabil, dipakai untuk game_id).
const GAME_TYPE_TO_ID: Record<string, string> = {
  quiz: "a1111111-1111-4a11-8a11-000000000001",
  puzzle: "a2222222-2222-4a22-8a22-000000000002",
  heart_catcher: "a3333333-3333-4a33-8a33-000000000003",
};

interface GameSessionsRow {
  id: string;
  game_id: string;
  relationship_id: string;
  user_id: string;
  score: number;
  result: {
    max_score?: number;
    percentage?: number;
    reward_message_id?: string;
  };
  completed_at: string;
}

function mapSessionRow(row: GameSessionsRow): GameSession {
  const maxScore = row.result?.max_score ?? 0;
  return {
    id: row.id,
    relationshipId: row.relationship_id,
    gameId: row.game_id,
    userId: row.user_id,
    score: row.score,
    maxScore,
    percentage: row.result?.percentage ?? 0,
    completedAt: row.completed_at,
    rewardMessageId: row.result?.reward_message_id,
  };
}

export async function saveGameSession(params: {
  relationshipId: string;
  gameId: string;
  userId: string;
  partnerId: string;
  score: number;
  maxScore: number;
}): Promise<{ session: GameSession; rewardMessage: string }> {
  const percentage = params.maxScore > 0 ? params.score / params.maxScore : 0;
  const config = getQuizRewardConfig();

  let rewardText = config.low_score_message;
  if (percentage >= config.perfect_threshold) {
    rewardText = config.perfect_score_message;
  } else if (percentage >= config.good_threshold) {
    rewardText = config.good_score_message;
  }

  // INT-FR-01: Kirim reward sebagai surat pesan cinta
  let createdMessageId: string | undefined;
  try {
    const msg = await createMessage({
      relationshipId: params.relationshipId,
      senderId: params.userId,
      recipientId: params.partnerId,
      category: "special_moment",
      title: `Hadiah Kuis: Skor ${Math.round(percentage * 100)}% ✨`,
      content: `${rewardText}

(Skor kuis "How Well Do You Know Us?": ${params.score}/${params.maxScore})`,
    });
    createdMessageId = msg.id;
  } catch {
    // Abaikan jika service pesan gagal, sesi game tetap tersimpan
  }

  const gameId = GAME_TYPE_TO_ID[GAME_SLUG_TO_TYPE[params.gameId] ?? ""];
  if (!gameId) {
    throw new Error("Permainan tidak dikenal.");
  }

  const { data, error } = await getSupabaseClient()
    .from("game_sessions")
    .insert({
      game_id: gameId,
      relationship_id: params.relationshipId,
      user_id: params.userId,
      score: params.score,
      result: {
        max_score: params.maxScore,
        percentage: Math.round(percentage * 100),
        reward_message_id: createdMessageId,
      },
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error("Gagal menyimpan sesi permainan.");
  }

  return {
    session: mapSessionRow(data as GameSessionsRow),
    rewardMessage: rewardText,
  };
}

export async function listGameSessions(
  relationshipId: string,
): Promise<GameSession[]> {
  const { data, error } = await getSupabaseClient()
    .from("game_sessions")
    .select("*")
    .eq("relationship_id", relationshipId)
    .order("completed_at", { ascending: false });
  if (error) return [];
  return ((data as GameSessionsRow[] | null) ?? []).map(mapSessionRow);
}
