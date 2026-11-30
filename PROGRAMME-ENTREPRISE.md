# Programme Entreprise — Plan d'implémentation (NAKA)

> Document de continuité : reprendre ici dans un nouveau chat.
> Date : 2026-11-26 · Projet : `C:\Users\Zerstorer\Desktop\naka pilot` (React 19 + Vite + TS + Tailwind v4, PWA)
> Repo : https://github.com/Tawiya247/Naka-Pilot · Déployé sur Vercel

## Contexte actuel (où on en est)

Prototype mobile **NAKA Pilot** fonctionnel et poussé sur GitHub :

- Parcours complet simulé : en ligne → offres toutes les ~3 min → file « Courses en attente » (max 3, sans popup) → accepter → écran `/mission` (carte Leaflet/OSM animée, PIN, chat simulé, appel factice) → gain crédité au wallet + historique
- 6 types de services : Course, Express, Colis, Repas (Naka Food), Transport, Course longue
- Visuels SVG par type (`src/features/mission-visual.tsx`), design forest/menthe, dark mode, PWA installable plein écran
- Store global `src/app/store.tsx` (useReducer + localStorage `naka-pilot-demo-v2`), données fictives dans `src/data/demo.ts`
- Écrans : `/home`, `/rides` (attente + historique), `/earnings`, `/profile`, `/verification`, `/settings`, `/help`, `/about`, `/mission`
- Vérifs : `npx tsc --noEmit`, `npm run format`, `npm run build`
- Serveur dev déjà sur :8443 (ne pas en relancer un)

## Le concept demandé

Programme **« Partenaire Entreprise »** pour les pilotes :

- Le pilote **s'inscrit au programme** et choisit les entreprises partenaires + ses créneaux
- Côté entreprise (autre app, **abonnement payant**) : l'entreprise place elle-même ses **points de dépôt** et programme ses livraisons → **pas besoin de demande de course** : la livraison est déjà attribuée
- Le pilote n'a qu'à **récupérer au dépôt et livrer**
- **Traçabilité** : chat obligatoire entre pilote et client (l'entreprise/le destinataire)

---

## Côté PILOTE — ce qu'on implémente dans CE projet

### Nouvelles données (`src/models/types.ts`, `src/data/demo.ts`)

```ts
type PartnerProgram = {
  id: string;
  name: string; // ex. "Chez Maman Restaurant"
  sector: string; // "Restauration", "Pharmacie"…
  depot: GeoPoint & { label: string }; // point de dépôt fixe
  zone: string; // quartier desservi
  subscribedUntil?: string;
};

type EnterpriseMission = Mission & {
  kind: "enterprise";
  partnerId: string;
  scheduledAt: number; // heure de départ planifiée
  deliverBefore: number; // deadline de livraison
  recipientName: string; // client final (distinct de l'entreprise)
  trackingRef: string; // ex. "ENT-2041"
  // messages: chat existant réutilisé
};
```

- `AppState` : `partnerPrograms: PartnerProgram[]` (liste des entreprises du programme), `enterpriseMissions: EnterpriseMission[]` (file dédiée), `enrolledPartners: string[]` (entreprises choisies)
- Seed : 2-3 entreprises fictives (restaurant, pharmacie, boutique) avec dépôts à Lomé
- Nouvelle file d'offres entreprises **séparée** de `missionOffers` classiques (les livraisons B2B ne se mélangent pas au dispatch classique)

### Écrans / écrans modifiés

1. **`/program` — « Programme Entreprise » (nouvel écran)**
   - Explication du programme + avantages (missions planifiées, pas de recherche)
   - Liste des entreprises partenaires disponibles : nom, secteur, zone, dépôt, badge « Abonnement actif »
   - Le pilote **coche les entreprises** auxquelles il veut être rattaché → `enrolledPartners`
   - Choix des **créneaux** (matin / après-midi / soir ou jours) — simple multi-select, pas de vrai calendrier
   - CTA « Rejoindre le programme » → `verification`-like statut ou flag `partnerEnrolled`
2. **Home** : si `partnerEnrolled` et en ligne → une carte/bandeau « Missions entreprise » avec compteur, à côté de la file classique
3. **`/rides`** : nouvelle sous-section ou onglet « Entreprise » dans EN ATTENTE — cartes de livraisons programmées (entreprise → destinataire, horaire, deadline, dépôt)
4. **`/mission`** : réutiliser l'écran existant avec adaptations :
   - Étapes légèrement différentes : `to_depot` (vers le point de dépôt) → `pickup` (récupération) → `delivering` → `completed`
   - Header affiche « Livraison entreprise » + référence `ENT-xxxx` + deadline
   - **Chat avec traçabilité** : obligatoire — proposer le chat dès le début de la mission entreprise, messages auto de l'entreprise (« Colis prêt au dépôt », « Le client attend ») via `clientBotReplies` étendu ou nouveau pool `enterpriseBotReplies`
   - Option : badge « Traçabilité » / historique des statuts horodatés
5. **Store** : actions `enrollPartner(id)`, `unenrollPartner(id)`, `setPartnerSlots(slots)`, `addEnterpriseMission`, `acceptEnterpriseMission(id)` (pré-assignée → accepte = démarre directement ou simple « prise en charge »), `declineEnterpriseMission` (avec motif optionnel — B2B a souvent des pénalités → toast « Retard signalé »)
6. **Simulation** : timer dédié — pendant les créneaux choisis et en ligne, une mission entreprise arrive toutes les ~5 min (rythme différent du B2C pour ne pas spammer)

### UX à respecter

- Ne **pas** réutiliser le popup — toujours file + liste
- Même design system (glass-card, forest, mission-visual : ajouter un `kind="enterprise"` avec icône `Building2`/`Store`)
- Missions entreprise = priorité visuelle (badge distinct) mais séparées

---

## Côté ENTREPRISE — spec pour l'AUTRE projet (ne pas implémenter ici)

> À documenter/transmettre à qui développe l'app client (NAKA Client).

### Modèle de données côté entreprise

```ts
type EnterpriseAccount = {
  id: string;
  subscription: "free" | "pro" | "business"; // l'abonnement qui débloque le programme
  company: { name: string; sector: string; siret?: string };
  depots: Depot[]; // points de dépôt géolocalisés (ajout sur carte)
  deliveries: ScheduledDelivery[]; // livraisons programmées
};

type ScheduledDelivery = {
  id: string;
  depotId: string;
  recipient: { name: string; phone: string; address: GeoPoint };
  contents: string; // description / photo / poids
  scheduledWindow: { depart: number; deliverBefore: number };
  status: "planned" | "assigned" | "picked_up" | "delivered" | "failed";
  assignedPilotId?: string; // choisi par le dispatch NAKA parmi les partenaires
  tracking: StatusEvent[]; // horodatage : assigné → récupéré → livré (traçabilité)
};
```

### Fonctionnalités côté entreprise (app client)

1. **Abonnement** : écran pricing (Free = missions classiques uniquement ; Pro/Business = programme pilote) — Stripe/local simulé
2. **Gestion des dépôts** : carte Leaflet, ajout d'un point de dépôt (nom, adresse, horaire d'ouverture, capacité)
3. **Planification des livraisons** : formulaire (destinataire, adresse sur carte, contenu, créneau) ou import CSV ; vue calendrier/journée
4. **Dispatch** : les livraisons `planned` dans la fenêtre sont poussées aux pilotes partenaires disponibles (algorithme simple : proximité dépôt + note + charge)
5. **Suivi en temps réel** : statut de chaque livraison, position pilote (plus tard : WebSocket), timeline de traçabilité
6. **Preuve de livraison** : photo/PIN/signature côté client ou entreprise selon config
7. **Chat** : canal pilote ↔ destinataire ↔ entreprise (modéré, historisé pour litiges)
8. **Facturation** : récap mensuel des livraisons effectuées + SLA (taux de retard = critère de pénalité pilote)

### Règles métier proposées

- Pilote : 1 entreprise à la fois en mission, délai de « prise en charge » (ex. 10 min) sinon réassignation
- Refus répété → désinscription du programme ou suspension temporaire
- Traçabilité = chat + événements horodatés obligatoires pour toute livraison entreprise

---

## Ordre d'implémentation conseillé (côté pilote)

1. Types + données démo (PartnerProgram, EnterpriseMission, seed)
2. Store : actions + persistance + migration localStorage
3. Écran `/program` (catalogue + inscription + créneaux)
4. File `enterpriseMissions` dans `/rides` + bandeau Home
5. Adaptation `/mission` pour le kind enterprise (étapes dépôt, deadline, chat prioritaire)
6. Timer de génération + pool `enterpriseBotReplies`
7. `ServiceVisual` : variante entreprise (icône building)
8. Vérifs : `npx tsc --noEmit && npm run format && npm run build` + test cycle complet
9. Commit + push → Vercel redéploie

## Notes techniques

- Réutiliser `Mission`, `ChatMessage`, `GeoPoint`, `missionStatusLabel` — étendre plutôt que dupliquer
- La carte Leaflet et le chat existants couvrent déjà 80 % des besoins
- Ne pas casser le flux B2C existant : les deux files cohabitent, priorité à la mission en cours
- PWA : pas de changement nécessaire (offline non requis)
