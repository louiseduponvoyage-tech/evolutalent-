# Bot WhatsApp — Route Canada

Réponses automatiques pour : Immigration, Travail, Études, Voyage, Installation au Canada.

Ce bot utilise **WhatsApp Cloud API**, la solution officielle et gratuite de Meta (le "WhatsApp Business App" classique sur votre téléphone ne permet pas l'automatisation — il faut passer par cette API).

---

## Vue d'ensemble du fonctionnement

1. Un client vous écrit sur WhatsApp.
2. Meta transmet le message à votre serveur (`server.js`) via un "webhook".
3. Le bot détecte le sujet (immigration, travail, études, voyage, installation) et répond automatiquement.
4. Vous prenez le relais humain quand vous le souhaitez, directement depuis l'app WhatsApp Business sur votre téléphone (le numéro reste le même).

---

## Étape 1 — Créer le compte développeur Meta

1. Allez sur **https://developers.facebook.com** et connectez-vous avec un compte Facebook.
2. Cliquez sur **"Mes apps" → "Créer une app"**.
3. Choisissez le type **"Entreprise"**, donnez un nom (ex: `Route Canada Bot`).
4. Dans le tableau de bord de l'app, ajoutez le produit **WhatsApp**.

## Étape 2 — Connecter votre numéro WhatsApp Business

Dans **WhatsApp → Configuration de l'API** :

- Meta vous donne un **numéro de test gratuit** pour essayer immédiatement.
- Pour utiliser votre **vrai numéro** (+1 438-770-2179) :
  1. Cliquez sur **"Ajouter un numéro de téléphone"**.
  2. ⚠️ Ce numéro ne doit **pas** être déjà actif dans l'app WhatsApp Business classique sur un téléphone (il faut le libérer/désinscrire d'abord, ou utiliser un numéro dédié).
  3. Vérifiez-le par SMS ou appel.
  4. Notez le **"Phone number ID"** affiché — vous en aurez besoin.

## Étape 3 — Générer votre token d'accès

- Dans la même page **"Configuration de l'API"**, copiez le **token d'accès temporaire** (valide 24h, utile pour tester).
- Pour un token **permanent** (recommandé avant de mettre en production) :
  1. Allez dans **"Paramètres de l'entreprise" → "Utilisateurs système"**.
  2. Créez un utilisateur système, assignez-lui l'app WhatsApp.
  3. Générez un token avec la permission `whatsapp_business_messaging`.

## Étape 4 (optionnelle) — Tester en local avec ngrok, avant de déployer

Utile pour tester rapidement sur votre ordinateur, sans encore déployer en ligne.

1. Installez les dépendances et démarrez le serveur localement :
   ```
   npm install
   npm start
   ```
   Le serveur tourne alors sur `http://localhost:3000`.
2. Installez **ngrok** (https://ngrok.com/download) — il crée une adresse publique temporaire vers votre ordinateur.
3. Dans un second terminal, lancez :
   ```
   ngrok http 3000
   ```
4. ngrok affiche une URL du type `https://xxxx-xx-xx.ngrok-free.app`. C'est cette URL (+ `/webhook`) qu'il faut utiliser à l'étape 5 ci-dessous, tant que le terminal ngrok reste ouvert.
5. ⚠️ Cette URL change à chaque redémarrage de ngrok (sauf compte payant) — il faut alors remettre à jour le webhook dans Meta. Pour un usage permanent, passez à l'étape 5 avec un vrai hébergement (Render).

## Étape 5 — Déployer le serveur en ligne (permanent)

Le bot doit tourner sur un serveur accessible publiquement (Meta doit pouvoir lui envoyer des messages).

**Option recommandée : Render.com (gratuit pour démarrer)**

1. Créez un compte sur **https://render.com**.
2. Mettez ce dossier (`whatsapp-bot`) sur GitHub (créez un dépôt et poussez les fichiers).
3. Sur Render : **"New" → "Web Service"** → connectez votre dépôt GitHub.
4. Configuration :
   - **Build command** : `npm install`
   - **Start command** : `npm start`
5. Dans l'onglet **"Environment"**, ajoutez les variables (mêmes noms que dans `.env.example`) :
   - `VERIFY_TOKEN`
   - `WHATSAPP_TOKEN`
   - `PHONE_NUMBER_ID`
6. Déployez. Render vous donne une URL du type `https://route-canada-bot.onrender.com`.

*(Alternative : Railway.app fonctionne de façon très similaire.)*

## Étape 6 — Configurer le webhook dans Meta

1. Retournez dans **Meta for Developers → WhatsApp → Configuration**.
2. Dans **"Webhook"**, cliquez sur **"Modifier"** :
   - **URL de rappel** : `https://votre-app.onrender.com/webhook` (production) ou `https://xxxx.ngrok-free.app/webhook` (test local)
   - **Token de vérification** : la même valeur que `VERIFY_TOKEN` dans vos variables d'environnement.
3. Cliquez sur **"Vérifier et enregistrer"**.
4. Dans **"Champs de webhook"**, abonnez-vous au champ **`messages`**.

## Étape 7 — Tester

Envoyez un message WhatsApp à votre numéro de test (ou votre numéro réel une fois configuré). Le bot doit répondre avec le menu de bienvenue, puis avec la réponse liée à la catégorie choisie ou détectée.

---

## Passer votre numéro en production (au-delà du mode test)

Par défaut, le numéro de test ne peut écrire qu'à des numéros ajoutés manuellement à une liste blanche. Pour répondre à **n'importe quel client** :

1. Complétez la **vérification de l'entreprise** (Meta Business Verification) dans Meta Business Manager — documents d'entreprise requis.
2. Une fois vérifié, votre numéro WhatsApp Business (+1 438-770-2179) peut envoyer et recevoir des messages sans restriction.
3. Vous pourrez aussi obtenir la **coche verte** (compte officiel) si souhaité.

## Personnaliser les réponses

Toutes les réponses automatiques sont dans `server.js`, dans l'objet `REPLIES`. Modifiez simplement les textes entre guillemets pour changer le contenu — aucune autre étape n'est nécessaire, il suffit de redéployer.

## Limites importantes à connaître

- WhatsApp impose une **fenêtre de 24h** : vous pouvez répondre librement à un client dans les 24h suivant son dernier message. Passé ce délai, il faut utiliser un "message modèle" pré-approuvé par Meta pour relancer la conversation.
- Ce bot répond automatiquement par mots-clés — il ne remplace pas un conseil humain personnalisé sur un dossier réel. Le message de suivi humain est volontairement inclus dans chaque réponse.
