# Maison Nette — Ménage à domicile

Site 100 % statique (aucun serveur), hébergé gratuitement sur GitHub Pages :
**https://karimlak.github.io/menage-a-domicile/**

Chaque réservation arrive dans un **Google Sheet**, et vous recevez un **email**.

```
Navigateur ──(formulaire)──▶ Google Apps Script ──▶ Google Sheet + email
     ▲
GitHub Pages (public/index.html)
```

## 1. Relier le formulaire à un Google Sheet (environ 2 minutes)

1. Créez un Google Sheet (https://sheets.new) et mettez en ligne 1 :
   `Reçu le | Nom | Téléphone | Adresse | Service | Date | Heures | Total ($)`
2. Dans le Sheet, ouvrez **Extensions → Apps Script**, remplacez le contenu par celui de `google-apps-script.js`, puis enregistrez.
3. Cliquez sur **Déployer → Nouveau déploiement**, puis l'engrenage → **Application Web** :
   - Exécuter en tant que : **Moi**
   - Qui a accès : **Tout le monde**
4. Cliquez sur **Déployer** et autorisez l'accès. Google peut afficher « application non validée » : cliquez sur *Paramètres avancés*, puis *Accéder au projet*.
5. Copiez l'**URL de l'application Web** (elle se termine par `/exec`) et collez-la dans `public/index.html` :
   ```js
   const URL_SHEET = "https://script.google.com/macros/s/…/exec";
   ```

> Si vous modifiez le script plus tard : **Déployer → Gérer les déploiements → ✏️ → Version : Nouvelle version**, pour garder la même URL.

## 2. Tester en local

```
npm run dev   (ou : python3 -m http.server 3000 --directory public)
```
Ouvrez http://localhost:3000 et faites une réservation : une ligne doit apparaître dans le Sheet.

## 3. Mettre en ligne (GitHub Pages)

Le site est publié par le workflow `.github/workflows/pages.yml`, qui met en ligne le dossier `public/`.
Pour publier une modification, il suffit de la pousser sur `main` :

```
git add -A && git commit -m "Mise à jour du site" && git push
```
Le site est à jour une minute plus tard, à la même adresse. Le suivi des publications se trouve dans l'onglet **Actions** du dépôt.

## Limites à connaître

- L'URL Apps Script est publique. Un champ caché (« piège ») bloque les robots simples, et le script limite les envois en rafale : 20 réservations par heure au total et 3 par numéro de téléphone sur 6 heures (`MAX_PAR_HEURE` et `MAX_PAR_TELEPHONE` en haut du script).
- Un compte Gmail gratuit envoie environ 100 emails par jour. Le script garde 10 emails de réserve (`EMAILS_DE_RESERVE`). Si le quota est épuisé, la réservation est quand même enregistrée dans le Sheet, sans email. Mettez `ENVOYER_EMAIL = false` dans le script pour ne plus en recevoir.
- Les prix sont définis à deux endroits : `public/index.html` (pour l'affichage) et `google-apps-script.js` (pour le total enregistré).
