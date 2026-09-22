import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const roles = ["Batsman", "Bowler", "All-Rounder", "Wicketkeeper"] as const;

function assertPin(pin: string) {
  if (pin !== "932010") throw new Error("Incorrect admin PIN");
}

// NOTE: server-only imports (client.server) must stay inside .handler() bodies
// via await import() — anything at module scope ships to the client bundle.

export const verifyAdminPin = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ pin: z.string().length(6) }).parse(data))
  .handler(async ({ data }) => {
    assertPin(data.pin);
    return { ok: true };
  });

export const addPlayer = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ pin: z.string(), name: z.string().trim().min(1).max(80), role: z.enum(roles) }).parse(data))
  .handler(async ({ data }) => {
    assertPin(data.pin);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("players").insert({ name: data.name, role: data.role, base_price: 5 });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deletePlayer = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ pin: z.string(), id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    assertPin(data.pin);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("players").delete().eq("id", data.id).eq("status", "available");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const actionSchema = z.object({ pin: z.string() });

// Declared explicitly (no factory) so the server-function splitter strips
// handler bodies from the client bundle correctly.

export const nextPlayer = createServerFn({ method: "POST" })
  .inputValidator((data) => actionSchema.parse(data))
  .handler(async ({ data }) => {
    assertPin(data.pin);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("next_auction_player");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const undoBid = createServerFn({ method: "POST" })
  .inputValidator((data) => actionSchema.parse(data))
  .handler(async ({ data }) => {
    assertPin(data.pin);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("undo_auction_bid");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const sellPlayer = createServerFn({ method: "POST" })
  .inputValidator((data) => actionSchema.parse(data))
  .handler(async ({ data }) => {
    assertPin(data.pin);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("sell_current_player");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const markUnsold = createServerFn({ method: "POST" })
  .inputValidator((data) => actionSchema.parse(data))
  .handler(async ({ data }) => {
    assertPin(data.pin);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("mark_current_player_unsold");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const placeBid = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ pin: z.string(), teamId: z.string().uuid(), increment: z.union([z.literal(5), z.literal(10), z.literal(15)]) }).parse(data))
  .handler(async ({ data }) => {
    assertPin(data.pin);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("place_auction_bid", { p_team_id: data.teamId, p_increment: data.increment });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
