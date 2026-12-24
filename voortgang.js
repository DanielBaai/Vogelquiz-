const STORAGE_KEY = 'vogelquiz_voortgang_v1';

// Snellere intervallen in milliseconden (Level 1 t/m 7)
const INTERVALLEN = {
  1: 4 * 60 * 60 * 1000,         // 4 uur
  2: 12 * 60 * 60 * 1000,        // 12 uur
  3: 1 * 24 * 60 * 60 * 1000,    // 1 dag
  4: 3 * 24 * 60 * 60 * 1000,    // 3 dagen
  5: 7 * 24 * 60 * 60 * 1000,    // 1 week
  6: 14 * 24 * 60 * 60 * 1000,   // 2 weken
  7: 30 * 24 * 60 * 60 * 1000    // 1 maand
};

const MAX_LEVEL = 7;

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

// Lijst met vogels die nog geleerd moeten worden (nieuw of teruggestuurd naar leren)
function getTeLeren(vogelsLijst) {
  const data = laadVoortgang();
  return vogelsLijst.filter(v => !data[v.naam] || data[v.naam].level === 0);
}

// Lijst met vogels die NU klaarstaan om te herhalen
function getTeHerhalen(vogelsLijst) {
  const data = laadVoortgang();
  const nu = Date.now();
  return vogelsLijst.filter(v => {
    const info = data[v.naam];
    return info && info.level > 0 && nu >= info.volgende;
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

  if (isGoed) {
    info.goed++;
    info.foutOpLvl1 = 0;
    info.level = Math.min(info.level + 1, MAX_LEVEL);
    info.volgende = nu + INTERVALLEN[info.level];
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
  return info;
}

// Statistieken ophalen voor een overzichtspagina
function getStatistieken(vogelsLijst) {
  const data = laadVoortgang();
  let totaalGoed = 0;
  let totaalFout = 0;
  const perLevel = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };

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
    beheerst: perLevel[7],
    perLevel,
    totaalGoed,
    totaalFout,
    percentage
  };
}