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

// Limites contre les envois en rafale (l'URL du script est publique).
const MAX_PAR_HEURE = 20;          // réservations acceptées par heure, tous clients confondus
const MAX_PAR_TELEPHONE = 3;       // réservations par numéro de téléphone sur 6 heures
const EMAILS_DE_RESERVE = 10;      // emails du quota Gmail du jour gardés pour vos autres usages

const CHAMPS = ["nom", "telephone", "adresse", "service", "date", "heures"];

function doPost(e) {
  try {
    return traiter((e && e.parameter) || {});
  } catch (err) {
    console.error(err);
    return json({ error: "Une erreur est survenue. Merci de réessayer dans quelques minutes." });
  }
}

function traiter(p) {
  // Champ piège : un humain ne le voit pas, un robot le remplit. On fait semblant d'accepter.
  if (p.site_web) return json({ ok: true });

  for (const champ of CHAMPS) {
    if (!p[champ] || !String(p[champ]).trim()) {
      return json({ error: "Merci de remplir tous les champs." });
    }
  }

  // hasOwnProperty : refuse "constructor", "toString"… qui ne sont pas des services.
  if (!Object.prototype.hasOwnProperty.call(PRIX, p.service)) return json({ error: "Service inconnu." });
  const prix = PRIX[p.service];

  const heures = Number(p.heures);
  if (!(Number.isInteger(heures) && heures >= 2 && heures <= 8)) {
    return json({ error: "La durée doit être entre 2 et 8 heures." });
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(p.date).trim())) return json({ error: "Date invalide." });

  const chiffres = String(p.telephone).replace(/\D/g, "");
  if (chiffres.length < 7 || chiffres.length > 15) return json({ error: "Numéro de téléphone invalide." });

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
  if (!verrou.tryLock(10000)) {
    return json({ error: "Le site reçoit beaucoup de demandes. Merci de réessayer dans une minute." });
  }
  try {
    const cache = CacheService.getScriptCache();
    const cleHeure = "heure-" + Math.floor(Date.now() / 3600000);
    const cleTel = "tel-" + chiffres;
    const parHeure = Number(cache.get(cleHeure)) || 0;
    const parTel = Number(cache.get(cleTel)) || 0;

    if (parTel >= MAX_PAR_TELEPHONE) {
      return json({ error: "Nous avons déjà reçu plusieurs réservations pour ce numéro. Nous vous rappelons rapidement." });
    }
    if (parHeure >= MAX_PAR_HEURE) {
      return json({ error: "Trop de réservations en ce moment. Merci de réessayer un peu plus tard." });
    }

    SpreadsheetApp.getActiveSpreadsheet().getSheets()[0].appendRow(ligne);
    cache.put(cleHeure, String(parHeure + 1), 3600);
    cache.put(cleTel, String(parTel + 1), 21600);
  } finally {
    verrou.releaseLock();
  }

  // La réservation est enregistrée : un problème d'email ne doit plus la faire échouer.
  if (ENVOYER_EMAIL) {
    try {
      if (MailApp.getRemainingDailyQuota() > EMAILS_DE_RESERVE) {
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
      } else {
        console.warn("Quota d'emails presque épuisé : réservation enregistrée sans email.");
      }
    } catch (err) {
      console.warn("Email non envoyé : " + err);
    }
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
