const STORAGE_KEY = 'vogelquiz_voortgang_v1';
const PUNTEN_KEY = 'vogelquiz_punten';
const BEHEERST_KEY = 'vogelquiz_beheerst';

// Intervallen in milliseconden (Level 1 t/m 8)
const INTERVALLEN = {
  1: 15 * 60 * 1000,             // 15 minuten
  2: 4 * 60 * 60 * 1000,         // 4 uur
  3: 12 * 60 * 60 * 1000,        // 12 uur
  4: 1 * 24 * 60 * 60 * 1000,    // 1 dag
  5: 3 * 24 * 60 * 60 * 1000,    // 3 dagen
  6: 7 * 24 * 60 * 60 * 1000,    // 1 week
  7: 14 * 24 * 60 * 60 * 1000,   // 2 weken
  8: 30 * 24 * 60 * 60 * 1000    // 1 maand
};

// Punten per behaald level (pas aan naar smaak)
const PUNTEN_PER_LEVEL = {
  1: 2,
  2: 5,
  3: 10,
  4: 15,
  5: 25,
  6: 40,
  7: 60,
  8: 100
};

const MAX_LEVEL = 8;

// Alle voortgang ophalen uit localStorage
function laadVoortgang() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch (e) {
    return {};
  }
}

// Voortgang opslaan
function slaVoortgangOp(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// Totaal punten ophalen uit localStorage
function getTotaalPunten() {
  return Number(localStorage.getItem(PUNTEN_KEY) || 0);
}

// Tel hoeveel vogels in de opgeslagen voortgang op MAX_LEVEL (8) staan
function telBeheerst(data) {
  return Object.values(data).filter(info => info && info.level >= MAX_LEVEL).length;
}

// Lijst met vogels die nog geleerd moeten worden (nieuw of teruggestuurd naar leren)
function getTeLeren(vogelsLijst) {
  const data = laadVoortgang();
  return vogelsLijst.filter(v => !data[v.naam] || data[v.naam].level === 0);
}

// Lijst met vogels die NU klaarstaan om te herhalen
// Lijst met vogels die NU klaarstaan om te herhalen (langst wachtend eerst)
function getTeHerhalen(vogelsLijst) {
  const data = laadVoortgang();
  const nu = Date.now();
  return vogelsLijst
    .filter(v => {
      const info = data[v.naam];
      return info && info.level > 0 && nu >= info.volgende;
    })
    .sort((a, b) => {
      const verschil = data[a.naam].volgende - data[b.naam].volgende;
      return verschil !== 0 ? verschil : Math.random() - 0.5;
    });
}

// Registreer een antwoord in de Leren- of Herhalen-modus
function registreerAntwoord(vogelNaam, isGoed) {
  const data = laadVoortgang();
  if (!data[vogelNaam]) {
    data[vogelNaam] = { level: 0, volgende: 0, goed: 0, fout: 0, foutOpLvl1: 0 };
  }

  const info = data[vogelNaam];
  const nu = Date.now();
  let verdiendePunten = 0;

  if (isGoed) {
    info.goed++;
    info.foutOpLvl1 = 0;
    info.level = Math.min(info.level + 1, MAX_LEVEL);
    info.volgende = nu + INTERVALLEN[info.level];

    // Punten op basis van het nieuwe level toekennen
    verdiendePunten = PUNTEN_PER_LEVEL[info.level] || 0;
  } else {
    info.fout++;
    if (info.level === 1) {
      info.foutOpLvl1 = (info.foutOpLvl1 || 0) + 1;
      if (info.foutOpLvl1 >= 2) {
        // 2x fout op level 1 -> terug naar het stapeltje 'Leren'!
        info.level = 0;
        info.volgende = 0;
        info.foutOpLvl1 = 0;
      } else {
        info.volgende = nu + INTERVALLEN[1];
      }
    } else if (info.level > 1) {
      // Zakt terug naar level 1
      info.level = 1;
      info.foutOpLvl1 = 0;
      info.volgende = nu + INTERVALLEN[1];
    }
    // Als info.level === 0 (tijdens eerste keer leren): blijft op 0
  }

  slaVoortgangOp(data);

  // Punten & aantal beheerst opslaan in localStorage
  const totaalPunten = getTotaalPunten() + verdiendePunten;
  const aantalBeheerst = telBeheerst(data);
  localStorage.setItem(PUNTEN_KEY, totaalPunten);
  localStorage.setItem(BEHEERST_KEY, aantalBeheerst);

  // Direct naar Supabase sturen (als ranglijst.js op de pagina is geladen)
  if (typeof syncScoreNaarSupabase === 'function') {
    syncScoreNaarSupabase(totaalPunten, aantalBeheerst);
  }

  return info;
}

// Statistieken ophalen voor een overzichtspagina
function getStatistieken(vogelsLijst) {
  const data = laadVoortgang();
  let totaalGoed = 0;
  let totaalFout = 0;
  const perLevel = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0 };

  vogelsLijst.forEach(v => {
    const info = data[v.naam];
    if (!info || info.level === 0) {
      perLevel[0]++;
    } else {
      perLevel[info.level]++;
    }
    if (info) {
      totaalGoed += info.goed || 0;
      totaalFout += info.fout || 0;
    }
  });

  const totaalAntwoorden = totaalGoed + totaalFout;
  const percentage = totaalAntwoorden > 0 ? Math.round((totaalGoed / totaalAntwoorden) * 100) : 0;

  return {
    totaalVogels: vogelsLijst.length,
    teLeren: getTeLeren(vogelsLijst).length,
    teHerhalen: getTeHerhalen(vogelsLijst).length,
    beheerst: perLevel[MAX_LEVEL],
    perLevel,
    totaalGoed,
    totaalFout,
    percentage,
    totaalPunten: getTotaalPunten()
  };
}