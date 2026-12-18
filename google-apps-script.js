/**
 * Google Apps Script — à copier dans Extensions → Apps Script de votre Google Sheet.
 * Reçoit les réservations du site, ajoute une ligne dans la feuille
 * et vous envoie un email.
 * (Ce fichier n'est pas utilisé par le site lui-même.)
 */

// Mettre à false pour ne plus recevoir d'email à chaque réservation.
const ENVOYER_EMAIL = true;

// Prix par heure : le total est recalculé ici, on ne fait pas confiance au navigateur.
const PRIX = {
  "Ménage régulier": 25,
  "Grand ménage": 35,
  "Fin de bail": 40,
};

const CHAMPS = ["nom", "telephone", "adresse", "service", "date", "heures"];

function doPost(e) {
  const p = (e && e.parameter) || {};

  // Champ piège : un humain ne le voit pas, un robot le remplit. On fait semblant d'accepter.
  if (p.site_web) return json({ ok: true });

  for (const champ of CHAMPS) {
    if (!p[champ] || !String(p[champ]).trim()) {
      return json({ error: "Merci de remplir tous les champs." });
    }
  }

  const prix = PRIX[p.service];
  if (!prix) return json({ error: "Service inconnu." });

  const heures = Number(p.heures);
  if (!(heures >= 2 && heures <= 8)) return json({ error: "La durée doit être entre 2 et 8 heures." });

  const total = prix * heures;
  const ligne = [
    new Date(),
    nettoyer(p.nom, 100),
    nettoyer(p.telephone, 30),
    nettoyer(p.adresse, 200),
    p.service,
    nettoyer(p.date, 20),
    heures,
    total,
  ];

  const verrou = LockService.getScriptLock();
  verrou.waitLock(10000);
  try {
    SpreadsheetApp.getActiveSpreadsheet().getSheets()[0].appendRow(ligne);
  } finally {
    verrou.releaseLock();
  }

  if (ENVOYER_EMAIL) {
    MailApp.sendEmail(
      Session.getEffectiveUser().getEmail(),
      "Nouvelle réservation – " + ligne[1],
      [
        "Nom : " + ligne[1],
        "Téléphone : " + ligne[2],
        "Adresse : " + ligne[3],
        "Service : " + ligne[4],
        "Date : " + ligne[5],
        "Durée : " + heures + " h",
        "Total estimé : " + total + " $",
      ].join("\n")
    );
  }

  return json({ ok: true, nom: ligne[1], date: ligne[5], total: total });
}

// Empêche qu'un texte commençant par = + - @ soit interprété comme une formule dans le Sheet.
function nettoyer(valeur, max) {
  let texte = String(valeur).trim().slice(0, max);
  if (/^[=+\-@]/.test(texte)) texte = "'" + texte;
  return texte;
}

function json(objet) {
  return ContentService.createTextOutput(JSON.stringify(objet)).setMimeType(ContentService.MimeType.JSON);
}
