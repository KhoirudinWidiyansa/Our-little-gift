import { assertRelationshipAccess } from "@/services/access";
import { getSupabaseClient } from "@/services/auth";
import type { Message, MessageCategory } from "@/types";

// Fase 3: Our Messages tersimpan di tabel `messages` (Supabase PostgreSQL).
// Isolasi relationship dijamin RLS; klien tetap memvalidasi akses di sisi
// service (assertRelationshipAccess) untuk pesan error yang ramah.

interface MessagesRow {
  id: string;
  relationship_id: string;
  sender_id: string;
  recipient_id: string;
  category: MessageCategory;
  title: string;
  content: string;
  photo_url: string | null;
  read_at: string | null;
  created_at: string;
  updated_at: string;
}

function mapMessageRow(row: MessagesRow): Message {
  return {
    id: row.id,
    relationshipId: row.relationship_id,
    senderId: row.sender_id,
    recipientId: row.recipient_id,
    category: row.category,
    title: row.title,
    content: row.content,
    photoUrl: row.photo_url,
    readAt: row.read_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface CreateMessageInput {
  relationshipId: string;
  senderId: string;
  recipientId: string;
  category: MessageCategory;
  title: string;
  content: string;
}

export interface UpdateMessageInput {
  category?: MessageCategory;
  title?: string;
  content?: string;
}

/** Daftar pesan relationship, terbaru dulu (RLS menyaring milik pengirim/penerima). */
export async function listMessages(
  relationshipId: string,
): Promise<Message[]> {
  assertRelationshipAccess(relationshipId);

  const { data, error } = await getSupabaseClient()
    .from("messages")
    .select("*")
    .eq("relationship_id", relationshipId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error("Gagal memuat pesan.");
  }
  return (data as MessagesRow[] | null)?.map(mapMessageRow) ?? [];
}

export async function getMessage(id: string): Promise<Message | null> {
  const { data } = await getSupabaseClient()
    .from("messages")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return data ? mapMessageRow(data as MessagesRow) : null;
}

export async function createMessage(
  input: CreateMessageInput,
): Promise<Message> {
  if (!input.title.trim()) {
    throw new Error("Judul pesan tidak boleh kosong.");
  }
  if (!input.content.trim()) {
    throw new Error("Isi pesan tidak boleh kosong.");
  }

  // Pengirim selalu pengguna saat ini; penerima dari pasangan di sesi.
  const { data, error } = await getSupabaseClient()
    .from("messages")
    .insert({
      relationship_id: input.relationshipId,
      sender_id: input.senderId,
      recipient_id: input.recipientId,
      category: input.category,
      title: input.title.trim(),
      content: input.content.trim(),
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error("Gagal mengirim pesan.");
  }
  return mapMessageRow(data as MessagesRow);
}

export async function updateMessage(
  id: string,
  input: UpdateMessageInput,
): Promise<Message> {
  const patch: Partial<MessagesRow> = {};
  if (input.category !== undefined) patch.category = input.category;
  if (input.title !== undefined) {
    if (!input.title.trim()) {
      throw new Error("Judul pesan tidak boleh kosong.");
    }
    patch.title = input.title.trim();
  }
  if (input.content !== undefined) {
    if (!input.content.trim()) {
      throw new Error("Isi pesan tidak boleh kosong.");
    }
    patch.content = input.content.trim();
  }
  if (Object.keys(patch).length === 0) {
    const existing = await getMessage(id);
    if (!existing) throw new Error("Pesan tidak ditemukan.");
    return existing;
  }

  const { data, error } = await getSupabaseClient()
    .from("messages")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  // 0 baris ter-update: bukan milik pengirim atau tidak ada.
  if (error || !data) {
    throw new Error("Pesan tidak ditemukan atau bukan milikmu.");
  }
  return mapMessageRow(data as MessagesRow);
}

export async function deleteMessage(id: string): Promise<boolean> {
  const { data, error } = await getSupabaseClient()
    .from("messages")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) return false;
  return (data as { id: string }[] | null)?.length === 1;
}

export async function markMessageRead(id: string): Promise<Message> {
  const { data, error } = await getSupabaseClient()
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error("Pesan tidak ditemukan atau bukan untukmu.");
  }
  return mapMessageRow(data as MessagesRow);
}
