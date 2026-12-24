// Vul hier je publishable key uit Supabase in (NIET de secret key!)
const SUPABASE_URL = "https://ezmriaqlhkozkrsoodud.supabase.co";
const SUPABASE_KEY = "sb_publishable_bbtFO5QTvuM3Q_5yjAGVxQ_rOl0Uddq";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Haal naam op uit localStorage (of vraag erom)
function getSpelerNaam() {
  return localStorage.getItem("vogelquiz_naam") || "";
}

function setSpelerNaam(naam) {
  const schoon = naam.trim().slice(0, 25);
  if (schoon) {
    localStorage.setItem("vogelquiz_naam", schoon);
  }
  return schoon;
}

// Zorg dat deze telefoon een anoniem Supabase-ID heeft (zonder wachtwoord)
async function zorgVoorSessie() {
  const { data: { session } } = await sb.auth.getSession();
  if (session) return session.user;

  const { data, error } = await sb.auth.signInAnonymously();
  if (error) {
    console.error("Kon anonieme sessie niet starten:", error);
    return null;
  }
  return data.user;
}

// Stuur jouw huidige score naar Supabase
async function syncScoreNaarSupabase(punten, beheerst) {
  const naam = getSpelerNaam();
  if (!naam) return; // Alleen syncen als er een naam is ingesteld

  const user = await zorgVoorSessie();
  if (!user) return;

  const { error } = await sb.from("ranglijst").upsert({
    user_id: user.id,
    naam: naam,
    punten: Math.max(0, Math.floor(punten)),
    beheerst: Math.max(0, Math.floor(beheerst)),
    updated_at: new Date().toISOString()
  });

  if (error) {
    console.error("Fout bij opslaan score:", error);
  }
}

// Haal een ranglijst op, gesorteerd op 'punten' of 'beheerst'
async function haalRanglijstOp(sorteerOp = "punten", limiet = 20) {
  const { data, error } = await sb
    .from("ranglijst")
    .select("naam, punten, beheerst, updated_at")
    .order(sorteerOp, { ascending: false })
    .limit(limiet);

  if (error) {
    console.error("Fout bij ophalen ranglijst:", error);
    return [];
  }
  return data || [];
}