import { type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/proxy";

/**
 * Middleware Next.js 16 (proxy) — menyegarkan sesi Supabase Auth
 * di setiap request agar token akses tidak kadaluarsa.
 */
export async function proxy(request: NextRequest) {
  const { supabase, supabaseResponse } = createClient(request);

  // Trigger refresh sesi bila token akses hampir kadaluarsa.
  await supabase.auth.getUser();

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Semua request kecuali:
     * - _next/static, _next/image (asset build)
     * - favicon.ico dan berkas statis lainnya (svg, png, jpg, dll.)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|glb|patt)$).*)",
  ],
};
