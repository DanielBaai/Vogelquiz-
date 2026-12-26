const STORAGE_KEY = 'vogelquiz_voortgang_v1';
const PUNTEN_KEY = 'vogelquiz_punten';
const BEHEERST_KEY = 'vogelquiz_beheerst';
const DAGXP_DATUM_KEY = 'vogelquiz_dagxp_datum';
const DAGXP_OVERHORING_KEY = 'vogelquiz_dagxp_overhoring';
const DAGXP_QUIZ_KEY = 'vogelquiz_dagxp_quiz';

const DAGLIMIET_OVERHORING = 1000;
const DAGLIMIET_QUIZ = 60;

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

// Punten per behaald level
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
    verdiendePunten = PUNTEN_PER_LEVEL[info.level] || 0;
  } else {
    info.fout++;
    if (info.level === 1) {
      info.foutOpLvl1 = (info.foutOpLvl1 || 0) + 1;
      if (info.foutOpLvl1 >= 2) {
        info.level = 0;
        info.volgende = 0;
        info.foutOpLvl1 = 0;
      } else {
        info.volgende = nu + INTERVALLEN[1];
      }
    } else if (info.level > 1) {
      info.level = 1;
      info.foutOpLvl1 = 0;
      info.volgende = nu + INTERVALLEN[1];
    }
  }

  slaVoortgangOp(data);

  const totaalPunten = getTotaalPunten() + verdiendePunten;
  const aantalBeheerst = telBeheerst(data);
  localStorage.setItem(PUNTEN_KEY, totaalPunten);
  localStorage.setItem(BEHEERST_KEY, aantalBeheerst);

  if (typeof syncScoreNaarSupabase === 'function') {
    syncScoreNaarSupabase(totaalPunten, aantalBeheerst);
  }

  return { ...info, verdiendePunten };
}
// Geeft de lokale datum als YYYY-MM-DD (houdt automatisch rekening met zomer-/wintertijd)
function getLokaleDatum(offsetDagen = 0) {
  const nu = new Date();
  // Uur op 12:00 zetten voorkomt randgevallen rond de klokwissel 's nachts
  const d = new Date(nu.getFullYear(), nu.getMonth(), nu.getDate() + offsetDagen, 12);
  const jaar = d.getFullYear();
  const maand = String(d.getMonth() + 1).padStart(2, '0');
  const dag = String(d.getDate()).padStart(2, '0');
  return `${jaar}-${maand}-${dag}`;
}

// Dag-XP tellers resetten als het een nieuwe dag is
function laadDagXP() {
  const vandaag = getLokaleDatum(0);
  if (localStorage.getItem(DAGXP_DATUM_KEY) !== vandaag) {
    localStorage.setItem(DAGXP_DATUM_KEY, vandaag);
    localStorage.setItem(DAGXP_OVERHORING_KEY, '0');
    localStorage.setItem(DAGXP_QUIZ_KEY, '0');
  }
  return {
    overhoring: Number(localStorage.getItem(DAGXP_OVERHORING_KEY) || 0),
    quiz: Number(localStorage.getItem(DAGXP_QUIZ_KEY) || 0)
  };
}
// Dag-XP tellers resetten als het een nieuwe dag is
function laadDagXP() {
  const vandaag = new Date().toISOString().slice(0, 10);
  if (localStorage.getItem(DAGXP_DATUM_KEY) !== vandaag) {
    localStorage.setItem(DAGXP_DATUM_KEY, vandaag);
    localStorage.setItem(DAGXP_OVERHORING_KEY, '0');
    localStorage.setItem(DAGXP_QUIZ_KEY, '0');
  }
  return {
    overhoring: Number(localStorage.getItem(DAGXP_OVERHORING_KEY) || 0),
    quiz: Number(localStorage.getItem(DAGXP_QUIZ_KEY) || 0)
  };
}

// Punten toekennen voor Overhoring / Vrije quiz / Sovon met daglimiet
function registreerQuizPunten(categorie, bedrag) {
  if (bedrag <= 0) return { toegekend: 0, limietBereikt: false };

  const dagXP = laadDagXP();
  const isOverhoring = categorie === 'overhoring';
  const key = isOverhoring ? DAGXP_OVERHORING_KEY : DAGXP_QUIZ_KEY;
  const limiet = isOverhoring ? DAGLIMIET_OVERHORING : DAGLIMIET_QUIZ;
  const gebruikt = isOverhoring ? dagXP.overhoring : dagXP.quiz;
  const over = Math.max(0, limiet - gebruikt);
  const toegekend = Math.min(bedrag, over);

  if (toegekend > 0) {
    localStorage.setItem(key, String(gebruikt + toegekend));
    const totaalPunten = getTotaalPunten() + toegekend;
    const aantalBeheerst = telBeheerst(laadVoortgang());
    localStorage.setItem(PUNTEN_KEY, totaalPunten);
    localStorage.setItem(BEHEERST_KEY, aantalBeheerst);

    if (typeof syncScoreNaarSupabase === 'function') {
      syncScoreNaarSupabase(totaalPunten, aantalBeheerst);
    }
  }

  return {
    toegekend,
    limietBereikt: gebruikt + toegekend >= limiet,
    overVandaag: Math.max(0, limiet - (gebruikt + toegekend))
  };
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