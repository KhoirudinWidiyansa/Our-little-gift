import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** Client untuk Server Components / Route Handlers. Cookie store di-await di sini. */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Dipanggil dari Server Component — diabaikan jika proxy
            // (middleware) sudah menangani refresh sesi.
          }
        },
      },
    },
  );
}
