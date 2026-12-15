import championTitansLogo from "@/assets/champion-titans.png.asset.json";
import fearlessFightersLogo from "@/assets/fearless-fighters.png.asset.json";
import royalStrikersLogo from "@/assets/royal-strikers.png.asset.json";
import palamPredatorsLogo from "@/assets/palam-predators.png.asset.json";
import season5Badge from "@/assets/scl-season-5-badge.png.asset.json";
import season5Poster from "@/assets/scl-season-5-poster.jpeg.asset.json";
import spartanSmashersLogo from "@/assets/spartan-smashers.png.asset.json";
import theOgsLogo from "@/assets/the-ogs.png.asset.json";
import xiArchersLogo from "@/assets/xi-archers.png.asset.json";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Download, Flame, Gavel, Monitor, Plus, RotateCcw, ShieldCheck, Trash2, Trophy, Users, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { addPlayer, deletePlayer, markUnsold, nextPlayer, placeBid, sellPlayer, undoBid, verifyAdminPin } from "@/lib/auction.functions";
import backgroundVideo from "@/assets/scl-auction-background.mp4.asset.json";

type Tab = "landing" | "admin" | "live" | "summary";
type Role = "Batsman" | "Bowler" | "All-Rounder" | "Wicketkeeper";
type Player = Tables<"players">;
type Team = Tables<"teams">;
type AuctionState = Tables<"auction_state">;

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Super Cricket League Season 5 — Live Auction" },
    { name: "description", content: "Follow the Super Cricket League Season 5 player auction live, including bids, team purses, and final rosters." },
    { property: "og:title", content: "Super Cricket League Season 5 — Live Auction" },
    { property: "og:description", content: "Live player bidding, team standings, and final SCL Season 5 rosters." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Index,
});

const roles: Role[] = ["Batsman", "Bowler", "All-Rounder", "Wicketkeeper"];
const shortRole: Record<Role, string> = { Batsman: "Bat", Bowler: "Bowl", "All-Rounder": "AR", Wicketkeeper: "WK" };
const season5TeamOrder = ["Fearless Fighters", "Champion Titans", "The OG's", "Spartan Smashers", "XI Archers", "Royal Strikers", "Palam Predators"];
const teamLogos: Record<string, { url: string }> = {
  "Fearless Fighters": fearlessFightersLogo,
  "Champion Titans": championTitansLogo,
  "The OG's": theOgsLogo,
  "Spartan Smashers": spartanSmashersLogo,
  "XI Archers": xiArchersLogo,
  "Royal Strikers": royalStrikersLogo,
  "Palam Predators": palamPredatorsLogo,
};
function TeamMark({ team, className = "h-10 w-12" }: { team: Team; className?: string }) {
  const logo = teamLogos[team.name];
  return logo ? <img src={logo.url} alt={`${team.name} logo`} className={`${className} object-contain`} decoding="async" /> : null;
}

function Index() {
  const [tab, setTab] = useState<Tab>("landing");
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [auction, setAuction] = useState<AuctionState | null>(null);
  const [connected, setConnected] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [adminPin, setAdminPin] = useState("");
  const [error, setError] = useState("");

  const verifyPin = useServerFn(verifyAdminPin);
  const refresh = useCallback(async () => {
    const [teamResult, playerResult, auctionResult] = await Promise.all([
      supabase.from("teams").select("*").order("created_at"),
      supabase.from("players").select("*").order("created_at"),
      supabase.from("auction_state").select("*").eq("id", 1).maybeSingle(),
    ]);
    if (teamResult.error || playerResult.error || auctionResult.error) {
      setError("Live auction data could not be loaded. Please refresh.");
      return;
    }
    setTeams((teamResult.data ?? []).filter((team) => season5TeamOrder.includes(team.name)).sort((a, b) => season5TeamOrder.indexOf(a.name) - season5TeamOrder.indexOf(b.name)));
    setPlayers(playerResult.data ?? []);
    setAuction(auctionResult.data);
  }, []);

  useEffect(() => {
    void refresh();
    const channel = supabase.channel("scl-live-auction")
      .on("postgres_changes", { event: "*", schema: "public", table: "teams" }, () => void refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "players" }, () => void refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "auction_state" }, () => void refresh())
      .subscribe((status) => setConnected(status === "SUBSCRIBED"));
    return () => { void supabase.removeChannel(channel); };
  }, [refresh]);

  const currentPlayer = players.find((player) => player.id === auction?.current_player_id) ?? null;
  const highestTeam = teams.find((team) => team.id === auction?.highest_team_id) ?? null;

  const goAdmin = () => adminPin ? setTab("admin") : setPinOpen(true);
  const unlock = async (event: FormEvent) => {
    event.preventDefault(); setError("");
    try { await verifyPin({ data: { pin } }); setAdminPin(pin); setPin(""); setPinOpen(false); setTab("admin"); }
    catch { setError("Incorrect PIN. Try again."); }
  };

  return (
    <main className="min-h-screen overflow-x-hidden bg-background pb-20 text-foreground sm:pb-0">
      <Header tab={tab} setTab={setTab} goAdmin={goAdmin} connected={connected} />
      {error && <div className="fixed left-1/2 top-24 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-3 rounded-md border border-destructive bg-background px-4 py-3 text-sm shadow-xl"><span>{error}</span><button aria-label="Dismiss" onClick={() => setError("")}><X className="size-4" /></button></div>}
      {tab === "landing" && <Landing teams={teams} goAdmin={goAdmin} goLive={() => setTab("live")} />}
      {tab === "admin" && <Admin teams={teams} players={players} auction={auction} currentPlayer={currentPlayer} highestTeam={highestTeam} pin={adminPin} refresh={refresh} fail={setError} />}
      {tab === "live" && <Live teams={teams} players={players} auction={auction} currentPlayer={currentPlayer} highestTeam={highestTeam} />}
      {tab === "summary" && <Summary teams={teams} players={players} />}
      <MobileNav tab={tab} setTab={setTab} goAdmin={goAdmin} />
      {pinOpen && <PinModal pin={pin} setPin={setPin} close={() => { setPinOpen(false); setError(""); }} unlock={unlock} error={error} />}
    </main>
  );
}

function Header({ tab, setTab, goAdmin, connected }: { tab: Tab; setTab: (tab: Tab) => void; goAdmin: () => void; connected: boolean }) {
  return <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-xl">
    <div className="mx-auto flex min-h-16 max-w-[1500px] items-center justify-between gap-3 px-4 lg:px-8">
      <button className="flex items-center gap-2" onClick={() => setTab("landing")}><img src={season5Badge.url} alt="Super Cricket League Season 5 logo" className="size-11 object-contain" decoding="async" /><span className="hidden font-display text-lg font-black uppercase sm:block">Super Cricket League</span></button>
      <nav className="hidden items-center gap-1 overflow-x-auto sm:flex" aria-label="Main navigation">
        {(["landing", "admin", "live", "summary"] as Tab[]).map((item) => <button key={item} onClick={() => item === "admin" ? goAdmin() : setTab(item)} className={`h-10 whitespace-nowrap rounded-md px-3 text-xs font-extrabold uppercase sm:text-sm ${tab === item ? "bg-primary text-primary-foreground shadow-fire" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>{item === "landing" ? "Home" : item}</button>)}
      </nav>
      <span className={`flex items-center gap-2 text-[10px] font-bold sm:text-xs ${connected ? "text-success" : "text-muted-foreground"}`}><span className={`size-2 rounded-full ${connected ? "live-dot bg-success shadow-green" : "bg-muted-foreground"}`} />{connected ? "LIVE" : "CONNECTING"}</span>
    </div>
  </header>;
}

function MobileNav({ tab, setTab, goAdmin }: { tab: Tab; setTab: (tab: Tab) => void; goAdmin: () => void }) {
  const items: { id: Tab; label: string; icon: typeof Flame }[] = [
    { id: "landing", label: "Home", icon: Flame },
    { id: "admin", label: "Admin", icon: ShieldCheck },
    { id: "live", label: "Live", icon: Monitor },
    { id: "summary", label: "Summary", icon: Trophy },
  ];
  return <nav className="fixed inset-x-0 bottom-0 z-40 grid h-20 grid-cols-4 border-t border-border bg-background/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden" aria-label="Mobile navigation">{items.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => id === "admin" ? goAdmin() : setTab(id)} className={`flex min-w-0 flex-col items-center justify-center gap-1 text-[10px] font-extrabold uppercase ${tab === id ? "text-primary" : "text-muted-foreground"}`}><Icon className="size-5" /><span>{label}</span></button>)}</nav>;
}

function Landing({ teams, goAdmin, goLive }: { teams: Team[]; goAdmin: () => void; goLive: () => void }) {
  return <section className="relative min-h-[calc(100vh-4rem)] overflow-hidden">
    <video className="absolute inset-0 size-full object-cover opacity-50" autoPlay muted loop playsInline poster={season5Poster.url}><source src={backgroundVideo.url} type="video/mp4" /></video>
    <div className="absolute inset-0 bg-[linear-gradient(to_bottom,oklch(0.12_0.03_285/.35),oklch(0.12_0.03_285/.72)_60%,var(--background))]" />
    <div className="relative mx-auto flex min-h-[calc(100vh-4rem)] max-w-7xl flex-col justify-end px-4 pb-6 pt-16 text-center sm:justify-center sm:px-5 sm:py-14">
      <p className="mb-3 flex items-center justify-center gap-2 font-display text-base font-bold uppercase text-success sm:text-2xl"><Trophy className="size-5" /> Live Player Auction 2026</p>
      <h1 className="mx-auto max-w-5xl font-display text-4xl font-black uppercase leading-[.9] sm:text-7xl lg:text-9xl"><span className="block text-foreground">Super Cricket League</span><span className="fire-text block">Season 5</span></h1>
      <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row"><Button size="lg" onClick={goAdmin}><ShieldCheck /> Admin Panel</Button><Button size="lg" variant="outline" onClick={goLive}><Monitor /> Live Display</Button></div>
      <div className="mt-10 grid grid-cols-2 gap-2 sm:mx-auto sm:w-full sm:max-w-5xl sm:grid-cols-3 xl:grid-cols-7">
        {teams.map((team) => <article key={team.id} className="border border-border bg-card/80 p-3 text-left backdrop-blur-md sm:p-4"><TeamMark team={team} /><h2 className="mt-2 font-display text-lg font-black uppercase leading-none">{team.name}</h2><p className="mt-2 text-xs text-muted-foreground">Captain <strong className="text-foreground">{team.captain}</strong></p></article>)}
      </div>
    </div>
  </section>;
}

function Panel({ title, icon, children, className = "" }: { title: string; icon: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <section className={`border border-border bg-card/75 ${className}`}><div className="flex items-center gap-2 border-b border-border px-3 py-3 font-display text-base font-black uppercase sm:px-4 sm:text-lg">{icon}{title}</div><div className="p-3 sm:p-4">{children}</div></section>;
}

function Admin(props: { teams: Team[]; players: Player[]; auction: AuctionState | null; currentPlayer: Player | null; highestTeam: Team | null; pin: string; refresh: () => Promise<void>; fail: (message: string) => void }) {
  const { teams, players, auction, currentPlayer, highestTeam, pin, refresh, fail } = props;
  const [name, setName] = useState(""); const [role, setRole] = useState<Role>("Batsman"); const [increment, setIncrement] = useState<5 | 10 | 15>(5); const [busy, setBusy] = useState(false);
  const add = useServerFn(addPlayer), remove = useServerFn(deletePlayer), next = useServerFn(nextPlayer), bid = useServerFn(placeBid), undo = useServerFn(undoBid), sold = useServerFn(sellPlayer), unsold = useServerFn(markUnsold);
  const run = async (action: () => Promise<unknown>) => { setBusy(true); fail(""); try { await action(); await refresh(); } catch (e) { fail(e instanceof Error ? e.message : "Action failed"); } finally { setBusy(false); } };
  const submit = (event: FormEvent) => { event.preventDefault(); void run(async () => { await add({ data: { pin, name, role } }); setName(""); }); };
  return <div className="mx-auto max-w-[1500px] space-y-4 px-3 py-4 sm:space-y-5 sm:px-4 sm:py-6 lg:px-8">
    <div><p className="text-xs font-bold uppercase text-primary">Control room</p><h1 className="font-display text-3xl font-black uppercase sm:text-4xl">Auction Admin</h1></div>
    <div className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]">
      <div className="space-y-5"><Panel title="Add Player" icon={<Plus className="size-5 text-primary" />}><form className="grid gap-3 sm:grid-cols-2" onSubmit={submit}><label className="text-xs font-bold uppercase text-muted-foreground">Player name<input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground outline-none focus:border-primary" /></label><label className="text-xs font-bold uppercase text-muted-foreground">Role<select value={role} onChange={(e) => setRole(e.target.value as Role)} className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus:border-primary">{roles.map((item) => <option key={item}>{item}</option>)}</select></label><div className="flex h-11 items-center rounded-md border border-border bg-secondary px-3 font-bold">Base: 5 pts</div><Button disabled={busy || !name.trim()} type="submit"><Plus className="size-4" /> Add Player</Button></form></Panel>
      <Panel title="Player Pool" icon={<Users className="size-5 text-primary" />}><div className="max-h-[430px] overflow-auto"><table className="w-full text-left text-xs sm:text-sm"><thead className="sticky top-0 bg-card text-xs uppercase text-muted-foreground"><tr>{["Name","Role","Base","Status",""] .map((h) => <th className={`px-2 py-3 ${h === "Role" || h === "Base" ? "hidden min-[440px]:table-cell" : ""}`} key={h}>{h}</th>)}</tr></thead><tbody>{players.map((p) => <tr key={p.id} className="border-t border-border"><td className="px-2 py-3 font-bold">{p.name}</td><td className="hidden px-2 py-3 text-muted-foreground min-[440px]:table-cell">{p.role}</td><td className="hidden px-2 py-3 min-[440px]:table-cell">{p.sold_price === 0 ? "—" : "5 pts"}</td><td className="px-2 py-3">{p.sold_price === 0 ? <span className="rounded-md bg-flare/15 px-2 py-1 text-xs font-black uppercase text-flare">Retained</span> : <Status status={p.status} />}</td><td className="px-2 py-3"><Button size="icon" variant="ghost" aria-label={`Delete ${p.name}`} disabled={p.status !== "available" || busy} onClick={() => void run(() => remove({ data: { pin, id: p.id } }))}><Trash2 className="size-4" /></Button></td></tr>)}</tbody></table>{players.length === 0 && <p className="py-10 text-center text-muted-foreground">Add the first player to begin.</p>}</div></Panel></div>
      <Panel title="Auction Control Center" icon={<Gavel className="size-5 text-primary" />} className="border-primary/60 shadow-fire"><div className="space-y-5"><Button className="w-full" size="lg" disabled={busy || currentPlayer?.status === "on_block" || !players.some((p) => p.status === "available")} onClick={() => void run(() => next({ data: { pin } }))}><Gavel className="size-5" /> Next Player</Button><CurrentPlayer player={currentPlayer} bid={auction?.current_bid ?? 0} team={highestTeam} compact />
        <div className="flex flex-col gap-2 min-[390px]:flex-row min-[390px]:items-center min-[390px]:justify-between"><span className="text-xs font-bold uppercase text-muted-foreground">Bid increment</span><div className="grid grid-cols-3 gap-1">{([5,10,15] as const).map((value) => <button key={value} onClick={() => setIncrement(value)} className={`h-10 min-w-16 rounded-md border px-3 text-sm font-black ${increment === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}>{value}</button>)}</div></div>
        <div className="grid grid-cols-2 gap-2">{teams.map((team) => { const count = players.filter((p) => p.sold_to_team_id === team.id).length; const cost = (auction?.current_bid ?? 0) + increment; const disabled = busy || !currentPlayer || currentPlayer.status !== "on_block" || team.purse < cost || count >= 15; return <Button variant="outline" className="h-20 min-w-0 justify-start px-2 text-left normal-case sm:h-16 sm:px-3" key={team.id} disabled={disabled} onClick={() => void run(() => bid({ data: { pin, teamId: team.id, increment } }))}><TeamMark team={team} className="hidden size-6 shrink-0 min-[360px]:block" /><span className="min-w-0"><strong className="block truncate leading-none">{team.name === "The OG's" ? "The OG's" : team.name.split(" ")[0]}</strong><small className="text-muted-foreground">Bid {cost} pts</small></span></Button>; })}</div>
        <p className="rounded-md border border-border bg-secondary/60 px-3 py-2 text-center text-xs font-bold uppercase text-muted-foreground">{currentPlayer?.status !== "on_block" ? "Step 1 — press Next Player to put a player on the block" : !highestTeam ? "Step 2 — tap a team button to place a bid, then Sold. Unsold works right away." : `Step 3 — press Sold to give ${currentPlayer.name} to ${highestTeam.name} for ${auction?.current_bid ?? 0} pts`}</p>
        <div className="grid grid-cols-2 gap-2"><Button variant="green" disabled={busy || !highestTeam || currentPlayer?.status !== "on_block"} onClick={() => void run(() => sold({ data: { pin } }))}><Trophy className="size-4" /> Sold</Button><Button variant="danger" disabled={busy || currentPlayer?.status !== "on_block"} onClick={() => void run(() => unsold({ data: { pin } }))}><X className="size-4" /> Unsold</Button><Button className="col-span-2" variant="outline" disabled={busy || !auction?.previous_bid} onClick={() => void run(() => undo({ data: { pin } }))}><RotateCcw className="size-4" /> Undo bid</Button></div>
      </div></Panel>
    </div><TeamStrip teams={teams} players={players} />
  </div>;
}

function CurrentPlayer({ player, bid, team, compact = false }: { player: Player | null; bid: number; team: Team | null; compact?: boolean }) {
  return <div className={`relative overflow-hidden border border-primary/40 bg-background text-center ${compact ? "p-4 sm:p-6" : "px-3 py-10 sm:px-5 sm:py-20"}`}><div className="absolute inset-x-0 top-0 h-1 bg-primary shadow-fire" />{player ? <><p className="text-xs font-bold uppercase text-success">{player.status === "on_block" ? "Now on the block" : "Last lot"}</p><h2 className={`mt-2 break-words font-display font-black uppercase leading-none ${compact ? "text-3xl sm:text-4xl" : "text-5xl sm:text-8xl"}`}>{player.name}</h2><p className="mt-2 font-semibold text-muted-foreground">{player.role} · Base 5 pts</p><div key={`${bid}-${team?.id ?? "none"}`} className={`bid-pop fire-text mt-6 font-display font-black leading-none ${compact ? "text-5xl sm:text-6xl" : "text-7xl sm:text-[10rem]"}`}>{bid} <span className="text-2xl">pts</span></div><div className="mt-4 flex items-center justify-center gap-2 text-sm font-extrabold uppercase text-foreground">{team ? <><TeamMark team={team} className="size-4" />{team.name} leads</> : "Opening bid"}</div></> : <div className="py-8 sm:py-12"><Gavel className="mx-auto size-12 text-muted-foreground" /><h2 className="mt-4 font-display text-3xl font-black uppercase sm:text-4xl">Waiting for next player</h2></div>}</div>;
}

function TeamStrip({ teams, players }: { teams: Team[]; players: Player[] }) { return <section className="grid grid-cols-1 gap-2 min-[390px]:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">{teams.map((team) => { const count = players.filter((p) => p.status === "sold" && p.sold_to_team_id === team.id).length; return <article key={team.id} className="border border-border bg-card p-4"><div className="flex items-start justify-between"><TeamMark team={team} /><span className="text-xs font-bold text-muted-foreground">{count}/15</span></div><h3 className="mt-3 font-display text-xl font-black uppercase leading-none">{team.name}</h3><p className="mt-1 text-xs text-muted-foreground">Captain {team.captain}</p><div className="mt-4 flex justify-between border-t border-border pt-3 text-sm"><strong>{team.purse}/200 pts</strong><span>{count} players</span></div></article>; })}</section>; }

function Live({ teams, players, auction, currentPlayer, highestTeam }: { teams: Team[]; players: Player[]; auction: AuctionState | null; currentPlayer: Player | null; highestTeam: Team | null }) {
  return <div className="mx-auto max-w-[1500px] px-3 py-4 sm:px-4 sm:py-6 lg:px-8"><div className="mb-4 flex items-center justify-center gap-2 text-center sm:mb-5"><Flame className="size-5 text-primary" /><p className="font-display text-xl font-black uppercase text-primary">Highest bid: {highestTeam?.name ?? "Awaiting first bid"}</p></div><CurrentPlayer player={currentPlayer} bid={auction?.current_bid ?? 0} team={highestTeam} /><Standings teams={teams} players={players} nextBid={(auction?.current_bid ?? 0) + 5} /></div>;
}

function Standings({ teams, players, nextBid }: { teams: Team[]; players: Player[]; nextBid: number }) {
  const teamStats = teams.map((team) => {
    const roster = players.filter((player) => player.status === "sold" && player.sold_to_team_id === team.id);
    const count = (role: Role) => roster.filter((player) => player.role === role).length;
    return { team, roster, count, blocked: team.purse < nextBid || roster.length >= 15 };
  });
  return <div className="mt-4 sm:mt-5">
    <div className="grid gap-2 sm:hidden">{teamStats.map(({ team, roster, count, blocked }) => <article key={team.id} className={`border border-border bg-card p-3 ${blocked ? "opacity-35" : ""}`}><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-2"><TeamMark team={team} className="size-5 shrink-0" /><strong className="truncate font-display text-lg uppercase">{team.name}</strong></div><strong className="whitespace-nowrap text-success">{team.purse} pts</strong></div><div className="mt-3 grid grid-cols-5 border-t border-border pt-3 text-center text-xs"><span><b className="block">{roster.length}/15</b>Players</span><span><b className="block">{count("Batsman")}</b>Bat</span><span><b className="block">{count("Bowler")}</b>Bowl</span><span><b className="block">{count("All-Rounder")}</b>AR</span><span><b className="block">{count("Wicketkeeper")}</b>WK</span></div></article>)}</div>
    <div className="hidden overflow-x-auto border border-border bg-card sm:block"><table className="w-full min-w-[760px] text-left"><thead className="bg-secondary text-xs uppercase text-muted-foreground"><tr>{["Team","Purse Left","Players","Bat","Bowl","AR","WK"].map((heading) => <th className="px-4 py-3" key={heading}>{heading}</th>)}</tr></thead><tbody>{teamStats.map(({ team, roster, count, blocked }) => <tr key={team.id} className={`border-t border-border ${blocked ? "opacity-35" : ""}`}><td className="px-4 py-4"><div className="flex items-center gap-2 font-display text-xl font-black uppercase"><TeamMark team={team} className="size-5" />{team.name}</div></td><td className="px-4 py-4 font-black text-success">{team.purse} pts</td><td className="px-4 py-4">{roster.length}/15</td><td className="px-4 py-4">{count("Batsman")}</td><td className="px-4 py-4">{count("Bowler")}</td><td className="px-4 py-4">{count("All-Rounder")}</td><td className="px-4 py-4">{count("Wicketkeeper")}</td></tr>)}</tbody></table></div>
  </div>;
}

function Summary({ teams, players }: { teams: Team[]; players: Player[] }) {
  const sold = players.filter((p) => p.status === "sold"); const top = [...sold].filter((p) => p.sold_price !== 0).sort((a,b) => (b.sold_price ?? 0) - (a.sold_price ?? 0)).slice(0,5);
  const exportCsv = () => { const rows = [["Team","Captain","Player","Role","Price (pts)"], ...sold.map((p) => { const team = teams.find((t) => t.id === p.sold_to_team_id); return [team?.name ?? "", team?.captain ?? "", p.name, p.role, p.sold_price === 0 ? "Retained" : String(p.sold_price ?? 0)]; })]; const csv = rows.map((r) => r.map((v) => `"${v.replaceAll('"','""')}"`).join(",")).join("\n"); const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); const a = document.createElement("a"); a.href = url; a.download = "scl-season-5-rosters.csv"; a.click(); URL.revokeObjectURL(url); };
  return <div className="mx-auto max-w-[1500px] px-3 py-4 sm:px-4 sm:py-6 lg:px-8"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase text-primary">Season 5 results</p><h1 className="font-display text-3xl font-black uppercase sm:text-4xl">Auction Summary</h1></div><Button variant="outline" onClick={exportCsv} disabled={!sold.length}><Download className="size-4" /> Export CSV</Button></div><div className="mt-6 grid gap-4 xl:grid-cols-[1fr_.45fr]"><div className="grid gap-4 sm:grid-cols-2">{teams.map((team) => { const roster = sold.filter((p) => p.sold_to_team_id === team.id); return <section key={team.id} className="border border-border bg-card"><header className="flex flex-col gap-3 border-b border-border p-4 min-[390px]:flex-row min-[390px]:items-center min-[390px]:justify-between"><div><h2 className="flex items-center gap-2 font-display text-2xl font-black uppercase"><TeamMark team={team} className="size-6" />{team.name}</h2><p className="text-xs text-muted-foreground">Captain {team.captain}</p></div><div className="text-right"><strong className="text-xl text-primary">{200-team.purse} pts</strong><small className="block text-muted-foreground">total spend</small></div></header><div className="p-4">{roster.length ? roster.map((p) => <div key={p.id} className="flex items-center justify-between border-b border-border py-3 last:border-0"><span><strong>{p.name}</strong><small className="ml-2 text-muted-foreground">{shortRole[p.role as Role] ?? p.role}</small></span><strong>{p.sold_price === 0 ? "Retained" : `${p.sold_price} pts`}</strong></div>) : <p className="py-6 text-center text-muted-foreground">No players bought yet.</p>}</div></section>; })}</div><Panel title="Top 5 Buys" icon={<Trophy className="size-5 text-primary" />}>{top.length ? top.map((p,i) => <div className="flex items-center gap-3 border-b border-border py-4 last:border-0" key={p.id}><span className="font-display text-3xl font-black text-muted-foreground">{i+1}</span><div className="min-w-0 flex-1"><strong className="block truncate">{p.name}</strong><small className="text-muted-foreground">{teams.find((t) => t.id === p.sold_to_team_id)?.name}</small></div><strong className="text-primary">{p.sold_price} pts</strong></div>) : <p className="py-8 text-center text-muted-foreground">Top buys will appear after sales.</p>}</Panel></div></div>;
}

function Status({ status }: { status: string }) { const styles: Record<string,string> = { available: "bg-secondary text-muted-foreground", on_block: "live-dot bg-primary/20 text-primary", sold: "bg-success/15 text-success", unsold: "bg-destructive/15 text-destructive" }; return <span className={`inline-flex rounded px-2 py-1 text-[10px] font-black uppercase ${styles[status] ?? "bg-secondary text-muted-foreground"}`}>{status.replace("_", " ")}</span>; }

function PinModal({ pin, setPin, close, unlock, error }: { pin: string; setPin: (v: string) => void; close: () => void; unlock: (e: FormEvent) => void; error: string }) { return <div className="fixed inset-0 z-50 grid place-items-center bg-background/85 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="pin-title"><form onSubmit={unlock} className="w-full max-w-sm border border-primary/50 bg-card p-6 shadow-fire"><div className="flex items-start justify-between"><div><Flame className="mb-3 size-8 text-primary" /><h2 id="pin-title" className="font-display text-3xl font-black uppercase">Admin access</h2><p className="mt-1 text-sm text-muted-foreground">Enter the 6-digit auction PIN.</p></div><button type="button" aria-label="Close" onClick={close}><X className="size-5 text-muted-foreground" /></button></div><input autoFocus inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="mt-6 h-14 w-full rounded-md border border-input bg-background text-center font-display text-3xl font-black tracking-[.35em] outline-none focus:border-primary" aria-label="Admin PIN" />{error && <p className="mt-2 text-sm text-destructive">{error}</p>}<Button className="mt-4 w-full" size="lg" disabled={pin.length !== 6} type="submit"><ShieldCheck className="size-5" /> Unlock panel</Button></form></div>; }