// server.js
// Bot WhatsApp — réponses automatiques (Immigration, Travail, Études, Voyage, Installation au Canada)
// Utilise l'API officielle WhatsApp Cloud API (Meta) + historique SQLite + boutons interactifs

require('dotenv').config();
const express = require('express');
const axios = require('axios');
const { saveMessage, getHistory } = require('./db');

const app = express();
app.use(express.json());

const {
  VERIFY_TOKEN,
  WHATSAPP_TOKEN,
  PHONE_NUMBER_ID,
  PORT = 3000,
} = process.env;

const GRAPH_API = `https://graph.facebook.com/v20.0/${PHONE_NUMBER_ID}/messages`;

// Mémoire simple en RAM pour savoir qui a déjà reçu le message de bienvenue.
const seenUsers = new Set();

// ---------------------------------------------------------------------------
// 1. Vérification du webhook (Meta appelle cette route une seule fois, à la configuration)
// ---------------------------------------------------------------------------
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('Webhook vérifié avec succès.');
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// ---------------------------------------------------------------------------
// 2. Réception des messages entrants
// ---------------------------------------------------------------------------
app.post('/webhook', async (req, res) => {
  res.sendStatus(200); // On répond tout de suite à Meta (obligatoire)

  try {
    const entry = req.body.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;
    const message = value?.messages?.[0];

    if (!message) return; // pas un nouveau message (ex: accusé de lecture) -> on ignore

    const from = message.from;
    const textBody = message.text?.body?.trim() || '';
    const listReplyId = message.interactive?.list_reply?.id;
    const buttonReplyId = message.interactive?.button_reply?.id;
    const selectionId = listReplyId || buttonReplyId;

    // On journalise le message entrant du client
    await saveMessage(from, textBody || `[choix: ${selectionId}]`, false);

    // Cas 1 : le client a choisi une option (liste ou bouton)
    if (selectionId) {
      if (selectionId === 'conseiller') {
        await sendText(from, "Parfait 🙌 Un conseiller humain va vous répondre directement ici sous peu. Vous pouvez déjà préciser votre besoin si vous le souhaitez.");
        return;
      }
      if (selectionId === 'autres_sujets') {
        await sendWelcomeMenu(from);
        return;
      }
      await sendCategoryReply(from, selectionId);
      return;
    }

    // Cas 2 : premier contact -> message de bienvenue + menu
    if (!seenUsers.has(from)) {
      seenUsers.add(from);
      await sendWelcomeMenu(from);
      return;
    }

    // Cas 3 : message texte libre -> on détecte la catégorie par mots-clés
    const category = detectCategory(textBody);
    if (category) {
      await sendCategoryReply(from, category);
    } else {
      const fallback =
        "Merci pour votre message 🙏\n\n" +
        "Pour vous orienter rapidement, précisez si votre question concerne :\n" +
        "1️⃣ Immigration\n2️⃣ Travail\n3️⃣ Études\n4️⃣ Voyage\n5️⃣ Installation au Canada\n\n" +
        "Un membre de notre équipe vous répondra aussi personnellement sous peu.";
      await sendText(from, fallback);
    }
  } catch (err) {
    console.error('Erreur de traitement du webhook :', err.response?.data || err.message);
  }
});

// ---------------------------------------------------------------------------
// Route utilitaire pour consulter l'historique d'un client depuis le navigateur
// Exemple : /historique/14385551234
// ---------------------------------------------------------------------------
app.get('/historique/:numero', async (req, res) => {
  try {
    const rows = await getHistory(req.params.numero, 50);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// Détection de catégorie par mots-clés (français, insensible aux accents/majuscules)
// ---------------------------------------------------------------------------
function normalize(str) {
  return str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const KEYWORDS = {
  immigration: ['immigration', 'residence permanente', 'rp', 'entree express', 'parrainage', 'pnp', 'programme provincial', 'citoyennete'],
  travail: ['travail', 'emploi', 'job', 'permis de travail', 'eimt', 'lmia', "offre d'emploi", 'employeur'],
  etudes: ['etude', 'etudes', "permis d'etudes", 'universite', 'college', 'cegep', 'etudiant'],
  voyage: ['voyage', 'visa visiteur', 'ave', 'tourisme', 'visiter', 'billet'],
  installation: ['installation', 'installer', 'vie au canada', 'logement', 'appartement', 'banque', 'nas', 'assurance maladie', 'arrivee'],
};

function detectCategory(text) {
  const norm = normalize(text);
  for (const [category, words] of Object.entries(KEYWORDS)) {
    if (words.some((w) => norm.includes(normalize(w)))) return category;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Contenus des réponses par catégorie
// ---------------------------------------------------------------------------
const REPLIES = {
  immigration:
    "🇨🇦 *Immigration & résidence permanente*\n\n" +
    "On peut vous orienter sur : Entrée express, parrainage familial, ou les programmes des provinces (PNP).\n\n" +
    "Pour vous conseiller précisément, dites-nous :\n" +
    "• Votre pays de résidence actuel\n• Votre niveau d'études\n• Votre expérience de travail",
  travail:
    "💼 *Travail au Canada*\n\n" +
    "On peut vous orienter sur : le permis de travail, l'EIMT (LMIA), et les programmes pour travailleurs qualifiés.\n\n" +
    "Pour vous conseiller précisément, dites-nous :\n" +
    "• Votre domaine d'expérience\n• Si vous avez déjà une offre d'emploi au Canada",
  etudes:
    "🎓 *Études au Canada*\n\n" +
    "On peut vous orienter sur : le permis d'études, le choix d'établissement, et la preuve de fonds.\n\n" +
    "Pour vous conseiller précisément, dites-nous :\n" +
    "• Le programme ou domaine visé\n• Le niveau visé (collégial, universitaire...)",
  voyage:
    "✈️ *Voyage & visa visiteur*\n\n" +
    "On peut vous orienter sur : le visa de visiteur, l'AVE, et les documents nécessaires pour un séjour.\n\n" +
    "Pour vous conseiller précisément, dites-nous :\n" +
    "• La date prévue du voyage\n• La durée du séjour",
  installation:
    "🏡 *Installation & vie au Canada*\n\n" +
    "On peut vous orienter sur : le logement, l'ouverture d'un compte bancaire, le NAS, et l'assurance maladie.\n\n" +
    "Pour vous conseiller précisément, dites-nous :\n" +
    "• Votre ville d'arrivée prévue\n• Votre date d'arrivée",
};

async function sendCategoryReply(to, category) {
  const text = REPLIES[category];
  if (!text) return;
  await sendText(to, text);
  // Après la réponse, on propose un choix rapide via boutons (max 3 autorisés par WhatsApp)
  await sendButtons(to, "Souhaitez-vous autre chose ?", [
    { id: 'conseiller', title: 'Parler à un conseiller' },
    { id: 'autres_sujets', title: 'Voir d\'autres sujets' },
  ]);
}

// ---------------------------------------------------------------------------
// Message de bienvenue avec menu interactif (liste à choix, jusqu'à 10 options)
// ---------------------------------------------------------------------------
async function sendWelcomeMenu(to) {
  const payload = {
    messaging_product: 'whatsapp',
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      header: { type: 'text', text: 'Bienvenue 👋' },
      body: { text: 'Merci de nous écrire ! Quel est le sujet de votre question ?' },
      footer: { text: 'ÉvoluTalent Canada – IAIC Recrutement' },
      action: {
        button: 'Choisir un sujet',
        sections: [{
          title: 'Nos services',
          rows: [
            { id: 'immigration', title: 'Immigration', description: 'Résidence permanente, entrée express...' },
            { id: 'travail', title: 'Travail', description: 'Permis de travail, EIMT...' },
            { id: 'etudes', title: 'Études', description: "Permis d'études, université, collège" },
            { id: 'voyage', title: 'Voyage', description: 'Visa visiteur, AVE, tourisme' },
            { id: 'installation', title: 'Installation', description: 'Logement, banque, NAS, assurance' },
          ],
        }],
      },
    },
  };
  await axios.post(GRAPH_API, payload, authHeaders());
  await saveMessage(to, '[menu de bienvenue envoyé]', true);
}

// ---------------------------------------------------------------------------
// Envoi d'un simple message texte
// ---------------------------------------------------------------------------
async function sendText(to, body) {
  await axios.post(GRAPH_API, {
    messaging_product: 'whatsapp',
    to,
    type: 'text',
    text: { body },
  }, authHeaders());
  await saveMessage(to, body, true);
}

// ---------------------------------------------------------------------------
// Envoi de boutons interactifs (maximum 3 boutons — limite imposée par WhatsApp)
// buttons = [{ id: 'xxx', title: 'Texte du bouton' }, ...]
// ---------------------------------------------------------------------------
async function sendButtons(to, bodyText, buttons) {
  const data = {
    messaging_product: 'whatsapp',
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: bodyText },
      action: {
        buttons: buttons.slice(0, 3).map((b) => ({
          type: 'reply',
          reply: { id: b.id, title: b.title },
        })),
      },
    },
  };
  await axios.post(GRAPH_API, data, authHeaders());
  await saveMessage(to, `[boutons: ${bodyText}]`, true);
}

function authHeaders() {
  return { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' } };
}

// ---------------------------------------------------------------------------
app.get('/', (req, res) => res.send('Bot WhatsApp ÉvoluTalent Canada — en ligne ✅'));

app.listen(PORT, () => console.log(`Serveur démarré sur le port ${PORT}`));
