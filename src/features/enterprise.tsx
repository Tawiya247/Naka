import { FormEvent, lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Camera,
  Check,
  ChevronRight,
  Clock3,
  KeyRound,
  MapPin,
  MessageCircle,
  Package,
  PenLine,
  Search,
  Send,
  ShieldCheck,
  Store,
  Trash2,
  Truck,
  X,
  Zap,
} from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { useDemoApp } from "@/app/store";
import type { NakaMapProps } from "@/components/map";
import { ConfirmSheet, DemoNotice, EmptyState, MenuRow, PageHeader, UserAvatar } from "@/components/ui";
import {
  addressCoords,
  deliveryFee,
  deliveryStatusLabels,
  deliverySteps,
  deliveryStepIndex,
  demoAddresses,
  demoDepotAddresses,
  enterpriseBotReplies,
  expressFee,
  formatMoney,
  pilotNames,
  planFeatures,
  planLabels,
  planPrices,
  uid,
} from "@/data/demo";
import type {
  Depot,
  GeoPoint,
  ProofOfDelivery,
  ScheduledDelivery,
  SubscriptionPlan,
} from "@/models/types";

const NakaMap = lazy(() =>
  import("@/components/map").then((module) => ({ default: module.NakaMap })),
);

function SuspendedMap(props: NakaMapProps) {
  return (
    <Suspense
      fallback={<div className={`naka-map ${props.compact ? "compact" : ""} map-loading`} />}
    >
      <NakaMap {...props} />
    </Suspense>
  );
}

const depotLimit: Record<SubscriptionPlan, number> = { free: 1, pro: 3, business: 99 };
const deliveryLimit: Record<SubscriptionPlan, number> = { free: 5, pro: 50, business: 999 };

const departSlots = [
  "Aujourd’hui · 08:00",
  "Aujourd’hui · 10:00",
  "Aujourd’hui · 14:00",
  "Aujourd’hui · 17:00",
  "Demain · 08:00",
  "Demain · 09:00",
  "Demain · 14:00",
];

const deadlineSlots = ["Avant 10:00", "Avant 12:00", "Avant 14:00", "Avant 16:00", "Avant 18:00"];

const proofMethods: {
  key: ProofOfDelivery["method"];
  label: string;
  icon: typeof KeyRound;
}[] = [
  { key: "pin", label: "Code PIN", icon: KeyRound },
  { key: "photo", label: "Photo", icon: Camera },
  { key: "signature", label: "Signature", icon: PenLine },
];

function EntStatusBadge({ status }: { status: ScheduledDelivery["status"] }) {
  return <span className={`status ent-${status}`}>{deliveryStatusLabels[status]}</span>;
}

function activeStatuses(status: ScheduledDelivery["status"]) {
  return status === "assigned" || status === "picked_up";
}

function nextEntId(deliveries: ScheduledDelivery[]) {
  const max = deliveries.reduce((acc, delivery) => {
    const n = parseInt(delivery.id.replace(/\D/g, ""), 10);
    return Number.isFinite(n) ? Math.max(acc, n) : acc;
  }, 2040);
  return `ENT-${max + 1}`;
}

export function EnterpriseHub() {
  const { state, dispatch } = useDemoApp();
  const navigate = useNavigate();
  const ent = state.enterprise;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(ent.company.name);
  const [sector, setSector] = useState(ent.company.sector);

  const deliveries = ent.deliveries;
  const active = deliveries.filter((delivery) => activeStatuses(delivery.status));
  const done = deliveries.filter((delivery) => delivery.status === "delivered");
  const failed = deliveries.filter((delivery) => delivery.status === "failed");
  const billed = deliveries.filter((delivery) => delivery.status !== "cancelled");
  const sla =
    done.length + failed.length > 0
      ? Math.round((done.length / (done.length + failed.length)) * 100)
      : 100;
  const monthTotal =
    planPrices[ent.plan] + billed.reduce((sum, delivery) => sum + delivery.amount, 0);

  function saveCompany() {
    if (!name.trim()) return;
    dispatch({
      type: "setCompany",
      payload: { name: name.trim(), sector: sector.trim() || "Entreprise" },
    });
    setEditing(false);
  }

  return (
    <div>
      <PageHeader
        title="Espace Entreprise"
        subtitle="Programme Partenaire NAKA"
        backTo="/profile"
      />
      <div className="page-pad enterprise-page">
        <div className="ent-hero glass">
          <span className="ent-hero-icon">
            <Building2 size={24} />
          </span>
          {editing ? (
            <div className="ent-company-form">
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nom de l’entreprise"
                aria-label="Nom de l’entreprise"
              />
              <input
                value={sector}
                onChange={(event) => setSector(event.target.value)}
                placeholder="Secteur d’activité"
                aria-label="Secteur d’activité"
              />
              <div className="ent-company-actions">
                <button className="secondary-button" onClick={() => setEditing(false)}>
                  Annuler
                </button>
                <button className="primary-button" onClick={saveCompany}>
                  <Check size={16} /> Enregistrer
                </button>
              </div>
            </div>
          ) : (
            <div className="ent-hero-copy">
              <strong>{ent.company.name}</strong>
              <small>
                {ent.company.sector} · Abonnement {planLabels[ent.plan]}
              </small>
              <button onClick={() => setEditing(true)}>
                <BadgeCheck size={14} /> Modifier l’entreprise
              </button>
            </div>
          )}
        </div>

        <div className="ent-stats">
          <article>
            <strong>{active.length}</strong>
            <small>livraisons en cours</small>
          </article>
          <article>
            <strong>{deliveries.length}</strong>
            <small>livraisons planifiées</small>
          </article>
          <article>
            <strong>{sla}%</strong>
            <small>taux de réussite (SLA)</small>
          </article>
        </div>

        <button className="ent-sub-card glass" onClick={() => navigate("/enterprise/subscription")}>
          <span className="ent-sub-card-icon">
            <BadgeCheck size={22} />
          </span>
          <span className="ent-sub-card-copy">
            <small>FORMULE ACTUELLE</small>
            <strong>{planLabels[ent.plan]}</strong>
            <span>
              {planPrices[ent.plan] === 0 ? "Gratuit" : `${formatMoney(planPrices[ent.plan])}/mois`}{" "}
              · gérer l’abonnement
            </span>
          </span>
          <ChevronRight size={20} />
        </button>

        <h2 className="form-title">Opérations</h2>
        <div className="profile-menu ent-menu">
          <MenuRow
            icon={Store}
            label="Points de dépôt"
            detail={`${ent.depots.length} dépôt${ent.depots.length > 1 ? "s" : ""} actif${ent.depots.length > 1 ? "s" : ""}`}
            onClick={() => navigate("/enterprise/depots")}
          />
          <MenuRow
            icon={Truck}
            label="Livraisons"
            detail={`${active.length} en cours · ${deliveries.length} au total`}
            onClick={() => navigate("/enterprise/deliveries")}
          />
        </div>

        <h2 className="form-title">Facturation du mois</h2>
        <div className="summary-card ent-billing">
          <div className="summary-line">
            <span>Abonnement {planLabels[ent.plan]}</span>
            <strong>{formatMoney(planPrices[ent.plan])}</strong>
          </div>
          <div className="summary-line">
            <span>
              Livraisons ({billed.length}) · {formatMoney(deliveryFee)}/course
              {billed.some((delivery) => delivery.priority === "express")
                ? ` + ${formatMoney(expressFee)} express`
                : ""}
            </span>
            <strong>
              {formatMoney(billed.reduce((sum, delivery) => sum + delivery.amount, 0))}
            </strong>
          </div>
          <div className="total-line">
            <span>Total estimé</span>
            <strong>{formatMoney(monthTotal)}</strong>
          </div>
          <p className="ent-sla-note">
            SLA de démonstration : {done.length} livrée{done.length > 1 ? "s" : ""} ·{" "}
            {failed.length} en échec. Les retards répétés peuvent entraîner des pénalités côté
            pilote.
          </p>
        </div>
        <DemoNotice>Aucun prélèvement réel · facturation fictive.</DemoNotice>
      </div>
    </div>
  );
}

export function SubscriptionPage() {
  const { state, dispatch } = useDemoApp();
  const navigate = useNavigate();
  const ent = state.enterprise;
  const [changed, setChanged] = useState<SubscriptionPlan | null>(null);
  const depotUsage = ent.depots.length;
  const deliveryUsage = ent.deliveries.filter((delivery) => delivery.status !== "cancelled").length;

  function choose(plan: SubscriptionPlan) {
    if (plan === ent.plan) return;
    dispatch({ type: "setPlan", payload: plan });
    setChanged(plan);
    window.setTimeout(() => setChanged(null), 2600);
  }

  const depotCap = depotLimit[ent.plan];
  const deliveryCap = deliveryLimit[ent.plan];

  return (
    <div>
      <PageHeader title="Abonnement" subtitle="Programme Partenaire NAKA" backTo="/enterprise" />
      <div className="page-pad">
        {changed && (
          <div className="ent-updated" role="status">
            <Check size={17} /> Formule {planLabels[changed]} activée avec succès.
          </div>
        )}

        <div className="ent-sub-hero glass">
          <span className="ent-hero-icon">
            <BadgeCheck size={24} />
          </span>
          <div>
            <small>VOTRE FORMULE</small>
            <strong>{planLabels[ent.plan]}</strong>
            <p>
              {planPrices[ent.plan] === 0
                ? "Accès de base au programme entreprise"
                : `${formatMoney(planPrices[ent.plan])} / mois`}
            </p>
          </div>
        </div>

        <h2 className="form-title">Choisir une formule</h2>
        <p className="ent-plan-note">
          Le programme débloque les livraisons planifiées avec pilotes NAKA et la traçabilité
          complète.
        </p>
        <div className="plan-grid">
          {(Object.keys(planPrices) as SubscriptionPlan[]).map((plan) => (
            <article key={plan} className={`plan-card glass ${ent.plan === plan ? "current" : ""}`}>
              <span className="plan-card-head">
                <strong>{planLabels[plan]}</strong>
                {ent.plan === plan && <small>ACTUEL</small>}
              </span>
              <span className="plan-price">
                {planPrices[plan] === 0 ? "Gratuit" : `${formatMoney(planPrices[plan])}/mois`}
              </span>
              <ul>
                {planFeatures[plan].map((feature) => (
                  <li key={feature}>
                    <Check size={12} /> {feature}
                  </li>
                ))}
              </ul>
              {ent.plan !== plan && (
                <button className="plan-choose" onClick={() => choose(plan)}>
                  Choisir {planLabels[plan]}
                </button>
              )}
            </article>
          ))}
        </div>

        <h2 className="form-title">Votre utilisation</h2>
        <div className="summary-card ent-billing">
          <div className="summary-line">
            <span>Points de dépôt</span>
            <strong>
              {depotUsage} / {depotCap >= 99 ? "∞" : depotCap}
            </strong>
          </div>
          <div className="summary-line">
            <span>Livraisons (hors annulées)</span>
            <strong>
              {deliveryUsage} / {deliveryCap >= 999 ? "∞" : deliveryCap}
            </strong>
          </div>
          {depotUsage >= depotCap || deliveryUsage >= deliveryCap ? (
            <p className="ent-sla-note">
              Vous atteignez une limite de votre formule. Passez à la formule supérieure pour
              débloquer plus de dépôts ou de livraisons.
            </p>
          ) : (
            <p className="ent-sla-note">
              Les dépassements de limites sont facturés selon le tarif de la formule supérieure.
            </p>
          )}
        </div>

        <button className="secondary-button full" onClick={() => navigate("/enterprise")}>
          Retour à l’espace entreprise
        </button>
        <DemoNotice>Paiement simulé · aucun débit réel n’est effectué.</DemoNotice>
      </div>
    </div>
  );
}

export function DepotsPage() {
  const { state, dispatch } = useDemoApp();
  const navigate = useNavigate();
  const ent = state.enterprise;
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<GeoPoint | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [hours, setHours] = useState("08:00 – 18:00");
  const [capacity, setCapacity] = useState("30 colis");
  const [error, setError] = useState("");

  const limit = depotLimit[ent.plan];
  const atLimit = ent.depots.length >= limit;
  const [depotToDelete, setDepotToDelete] = useState<Depot | null>(null);
  const markers = [
    ...ent.depots.map((depot) => ({
      point: depot.point,
      kind: "depot" as const,
      label: depot.name,
    })),
    ...(picked ? [{ point: picked, kind: "end" as const, label: "Nouveau point" }] : []),
  ];

  function chooseAddress(value: string) {
    setAddress(value);
    const coords = addressCoords[value];
    if (coords) setPicked({ lat: coords.lat, lng: coords.lng });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setError("Nommez le point de dépôt.");
    if (!picked) return setError("Positionnez le dépôt sur la carte ou choisissez une adresse.");
    const depot: Depot = {
      id: `dep-${uid().slice(0, 8)}`,
      name: name.trim(),
      address: address || "Position libre",
      point: picked,
      hours,
      capacity,
    };
    dispatch({ type: "addDepot", payload: depot });
    setAdding(false);
    setPicked(null);
    setName("");
    setAddress("");
    setError("");
  }

  return (
    <div>
      <PageHeader title="Points de dépôt" subtitle="Où les pilotes récupèrent les colis" />
      <div className="page-pad">
        <SuspendedMap markers={markers} onPick={adding ? setPicked : undefined} />
        {adding && (
          <p className="map-pick-hint">
            <MapPin size={14} /> Touchez la carte pour positionner le nouveau dépôt.
          </p>
        )}
        <div className="ent-section-head">
          <h2 className="form-title">Vos dépôts</h2>
          <button
            className="plan-choose"
            disabled={atLimit}
            onClick={() => setAdding((value) => !value)}
          >
            {adding ? "Fermer" : "Ajouter un dépôt"}
          </button>
        </div>
        {atLimit && !adding && (
          <p className="ent-limit-note">
            Limite de {limit} dépôt{limit > 1 ? "s" : ""} pour la formule {planLabels[ent.plan]}.
            <button onClick={() => navigate("/enterprise")}>Voir les abonnements</button>
          </p>
        )}

        {adding && (
          <form className="delivery-form ent-depot-form" onSubmit={submit}>
            <label className="form-field">
              <span>Nom du dépôt</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex. Dépôt Akpakpa"
              />
            </label>
            <label className="form-field">
              <span>Adresse</span>
              <select value={address} onChange={(event) => chooseAddress(event.target.value)}>
                <option value="">Position sur la carte</option>
                {[...demoAddresses, ...demoDepotAddresses].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <div className="ent-form-row">
              <label className="form-field">
                <span>Horaires d’ouverture</span>
                <input value={hours} onChange={(event) => setHours(event.target.value)} />
              </label>
              <label className="form-field">
                <span>Capacité</span>
                <select value={capacity} onChange={(event) => setCapacity(event.target.value)}>
                  {["10 colis", "30 colis", "50 colis", "Illimitée"].map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
            </div>
            {picked && (
              <p className="map-pick-hint ok">
                <Check size={14} /> Point positionné ({picked.lat.toFixed(4)},{" "}
                {picked.lng.toFixed(4)})
              </p>
            )}
            {error && <p className="form-error">{error}</p>}
            <button className="primary-button full" type="submit">
              Enregistrer le dépôt <ArrowRight size={18} />
            </button>
          </form>
        )}

        {ent.depots.length === 0 ? (
          <EmptyState
            icon={Store}
            title="Aucun dépôt"
            text="Ajoutez un point de dépôt pour permettre aux pilotes de récupérer vos colis."
          />
        ) : (
          <div className="order-list">
            {ent.depots.map((depot, index) => (
              <article
                key={depot.id}
                className="order-card"
                style={{ "--i": index } as CSSProperties}
              >
                <div className="order-card-head">
                  <span className="order-kind">
                    <span className="order-kind-icon kind-delivery">
                      <Store size={15} />
                    </span>
                    Dépôt NAKA
                  </span>
                  <button
                    className="icon-button ent-delete"
                    aria-label={`Supprimer ${depot.name}`}
                    onClick={() => setDepotToDelete(depot)}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
                <strong>{depot.name}</strong>
                <div className="mini-route">
                  <span />
                  <p>{depot.address}</p>
                  <span />
                  <p>
                    {depot.hours} · {depot.capacity}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
        <DemoNotice>Positionnement simulé sur la carte de démonstration.</DemoNotice>
      </div>
      <ConfirmSheet
        open={depotToDelete !== null}
        title="Supprimer ce dépôt ?"
        message={`Le point de dépôt « ${depotToDelete?.name ?? ""} » ne sera plus disponible pour vos prochaines livraisons.`}
        confirmLabel="Supprimer"
        danger
        onConfirm={() => {
          if (depotToDelete) {
            dispatch({ type: "removeDepot", payload: depotToDelete.id });
          }
          setDepotToDelete(null);
        }}
        onCancel={() => setDepotToDelete(null)}
      />
    </div>
  );
}

export function DeliveriesPage() {
  const { state } = useDemoApp();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<"all" | "active" | "planned" | "done" | "closed">("all");
  const deliveries = state.enterprise.deliveries;
  const depotName = (id: string) =>
    state.enterprise.depots.find((depot) => depot.id === id)?.name ?? "Dépôt";

  const filtered = deliveries.filter((delivery) => {
    if (filter === "active") return activeStatuses(delivery.status);
    if (filter === "planned") return delivery.status === "planned";
    if (filter === "done") return delivery.status === "delivered";
    if (filter === "closed") return delivery.status === "failed" || delivery.status === "cancelled";
    return true;
  });

  const atLimit =
    deliveries.filter((d) => d.status !== "cancelled").length >=
    deliveryLimit[state.enterprise.plan];

  return (
    <div>
      <PageHeader title="Livraisons" subtitle="Planification & suivi entreprise" />
      <div className="page-pad">
        <div className="filter-tabs">
          {(
            [
              ["all", "Toutes"],
              ["active", "En cours"],
              ["planned", "Planifiées"],
              ["done", "Terminées"],
              ["closed", "Clôturées"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              className={filter === key ? "active" : ""}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
        {filtered.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Aucune livraison"
            text="Aucune livraison ne correspond à ce filtre. Planifiez votre première livraison entreprise."
          />
        ) : (
          <div className="order-list">
            {filtered.map((delivery, index) => (
              <button
                key={delivery.id}
                className="order-card"
                style={{ "--i": index } as CSSProperties}
                onClick={() => navigate(`/enterprise/deliveries/${delivery.id}`)}
              >
                <div className="order-card-head">
                  <span className="order-kind">
                    <span className="order-kind-icon kind-delivery">
                      <Truck size={15} />
                    </span>
                    {delivery.id}
                    {delivery.priority === "express" && (
                      <span className="ent-express">
                        <Zap size={10} /> EXPRESS
                      </span>
                    )}
                  </span>
                  <EntStatusBadge status={delivery.status} />
                </div>
                <strong>{delivery.contents}</strong>
                <div className="mini-route">
                  <span />
                  <p>
                    {depotName(delivery.depotId)} → {delivery.recipientName}
                  </p>
                  <span />
                  <p>
                    {delivery.departAt} · avant {delivery.deliverBefore}
                  </p>
                </div>
                <div className="order-card-foot">
                  <small>{delivery.destination}</small>
                  <strong>{formatMoney(delivery.amount)}</strong>
                </div>
              </button>
            ))}
          </div>
        )}
        {atLimit ? (
          <p className="ent-limit-note">
            Limite de {deliveryLimit[state.enterprise.plan]} livraisons pour la formule{" "}
            {planLabels[state.enterprise.plan]}.
            <button onClick={() => navigate("/enterprise")}>Changer de formule</button>
          </p>
        ) : (
          <button
            className="primary-button full"
            onClick={() => navigate("/enterprise/deliveries/new")}
          >
            Planifier une livraison <ArrowRight size={18} />
          </button>
        )}
      </div>
    </div>
  );
}

export function NewDeliveryPage() {
  const { state, dispatch } = useDemoApp();
  const navigate = useNavigate();
  const ent = state.enterprise;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState({
    depotId: ent.depots[0]?.id ?? "",
    recipientName: "",
    recipientPhone: "",
    destination: "",
    contents: "",
    departAt: departSlots[2],
    deliverBefore: deadlineSlots[2],
    express: false,
  });
  const amount = deliveryFee + (draft.express ? expressFee : 0);

  if (ent.depots.length === 0) {
    return (
      <div>
        <PageHeader
          title="Planifier une livraison"
          subtitle="Dispatch automatique vers les pilotes"
        />
        <div className="page-pad">
          <EmptyState
            icon={Store}
            title="Aucun point de dépôt"
            text="Créez d’abord un dépôt pour indiquer aux pilotes où récupérer les colis."
          />
          <button className="primary-button full" onClick={() => navigate("/enterprise/depots")}>
            Gérer les dépôts <ArrowRight size={18} />
          </button>
        </div>
      </div>
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!draft.depotId) next.depotId = "Choisissez un dépôt.";
    if (!draft.recipientName.trim()) next.recipientName = "Indiquez le destinataire.";
    if (draft.recipientPhone.replace(/\D/g, "").length < 8)
      next.recipientPhone = "Numéro togolais invalide.";
    if (!draft.destination) next.destination = "Choisissez la destination.";
    if (!draft.contents.trim()) next.contents = "Décrivez le contenu du colis.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const delivery: ScheduledDelivery = {
      id: nextEntId(ent.deliveries),
      depotId: draft.depotId,
      recipientName: draft.recipientName.trim(),
      recipientPhone: draft.recipientPhone.trim(),
      destination: draft.destination,
      destinationPoint: addressCoords[draft.destination],
      contents: draft.contents.trim(),
      departAt: draft.departAt,
      deliverBefore: draft.deliverBefore,
      priority: draft.express ? "express" : "normal",
      status: "planned",
      amount,
      tracking: [
        {
          id: uid(),
          label: "Livraison planifiée",
          detail: `Créneau ${draft.departAt} · avant ${draft.deliverBefore}`,
          at: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
        },
      ],
    };
    dispatch({ type: "addDelivery", payload: delivery });
    navigate(`/enterprise/deliveries/${delivery.id}`, { replace: true });
  }

  return (
    <div>
      <PageHeader
        title="Planifier une livraison"
        subtitle="Dispatch automatique vers les pilotes"
      />
      <form className="page-pad delivery-form" onSubmit={submit}>
        <div className="delivery-intro">
          <Truck size={24} />
          <div>
            <strong>Livraison entreprise</strong>
            <p>Le pilote récupère le colis à votre dépôt puis le livre au destinataire.</p>
          </div>
        </div>
        <label className="form-field">
          <span>Point de dépôt</span>
          <select
            value={draft.depotId}
            onChange={(event) => setDraft({ ...draft, depotId: event.target.value })}
          >
            {ent.depots.map((depot) => (
              <option key={depot.id} value={depot.id}>
                {depot.name} · {depot.address}
              </option>
            ))}
          </select>
          {errors.depotId && <small className="form-error">{errors.depotId}</small>}
        </label>
        <div className="ent-form-row">
          <EntField
            label="Destinataire"
            value={draft.recipientName}
            onChange={(value) => setDraft({ ...draft, recipientName: value })}
            error={errors.recipientName}
            placeholder="Nom du client final"
          />
          <EntField
            label="Téléphone"
            value={draft.recipientPhone}
            onChange={(value) => setDraft({ ...draft, recipientPhone: value })}
            error={errors.recipientPhone}
            inputMode="tel"
            placeholder="+228 90 00 00 00"
          />
        </div>
        <label className="form-field">
          <span>Destination</span>
          <select
            value={draft.destination}
            onChange={(event) => setDraft({ ...draft, destination: event.target.value })}
          >
            <option value="">Choisir une adresse</option>
            {demoAddresses.map((address) => (
              <option key={address}>{address}</option>
            ))}
          </select>
          {errors.destination && <small className="form-error">{errors.destination}</small>}
        </label>
        <EntField
          label="Contenu du colis"
          value={draft.contents}
          onChange={(value) => setDraft({ ...draft, contents: value })}
          error={errors.contents}
          placeholder="Ex. Documents, plateau repas, échantillons…"
        />
        <div className="ent-form-row">
          <label className="form-field">
            <span>Départ souhaité</span>
            <select
              value={draft.departAt}
              onChange={(event) => setDraft({ ...draft, departAt: event.target.value })}
            >
              {departSlots.map((slot) => (
                <option key={slot}>{slot}</option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span>À livrer avant</span>
            <select
              value={draft.deliverBefore}
              onChange={(event) => setDraft({ ...draft, deliverBefore: event.target.value })}
            >
              {deadlineSlots.map((slot) => (
                <option key={slot}>{slot}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="service-choice">
          <button
            type="button"
            className={!draft.express ? "active" : ""}
            onClick={() => setDraft({ ...draft, express: false })}
          >
            <Package />
            <strong>Standard</strong>
            <small>{formatMoney(deliveryFee)}</small>
          </button>
          <button
            type="button"
            className={draft.express ? "active" : ""}
            onClick={() => setDraft({ ...draft, express: true })}
          >
            <Zap />
            <strong>Express</strong>
            <small>{formatMoney(amount)}</small>
          </button>
        </div>
        <div className="summary-card">
          <div className="total-line">
            <span>Tarif entreprise estimé</span>
            <strong>{formatMoney(amount)}</strong>
          </div>
        </div>
        <button className="primary-button full" type="submit">
          Planifier la livraison <ArrowRight size={18} />
        </button>
        <DemoNotice>Le dispatch vers un pilote NAKA est simulé localement.</DemoNotice>
      </form>
    </div>
  );
}

function EntField({
  label,
  value,
  onChange,
  error,
  placeholder,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
  inputMode?: "tel";
}) {
  return (
    <label className="form-field">
      <span>{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        inputMode={inputMode}
      />
      {error && <small className="form-error">{error}</small>}
    </label>
  );
}

export function DeliveryDetailPage() {
  const { deliveryId } = useParams();
  const navigate = useNavigate();
  const { state, dispatch } = useDemoApp();
  const delivery =
    state.enterprise.deliveries.find((item) => item.id === deliveryId) ??
    state.enterprise.deliveries[0];
  const depot = state.enterprise.depots.find((item) => item.id === delivery?.depotId);
  const [dispatching, setDispatching] = useState(false);
  const [dispatchError, setDispatchError] = useState("");
  const [proofOpen, setProofOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"fail" | "cancel" | null>(null);

  if (!delivery) {
    return (
      <div className="page-pad">
        <EmptyState
          icon={Package}
          title="Livraison introuvable"
          text="Cette livraison n’existe pas ou a été supprimée."
        />
        <button className="primary-button full" onClick={() => navigate("/enterprise/deliveries")}>
          Voir les livraisons
        </button>
      </div>
    );
  }

  const pilot = delivery.pilotName;
  const stepIndex = deliveryStepIndex(delivery.status);
  const closed = ["delivered", "failed", "cancelled"].includes(delivery.status);

  function sendPilotMessage(text: string) {
    dispatch({
      type: "addMessage",
      payload: {
        orderId: delivery.id,
        message: {
          id: uid(),
          text,
          sender: "driver",
          time: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
        },
      },
    });
  }

  function setStatus(
    status: ScheduledDelivery["status"],
    eventLabel: string,
    eventDetail?: string,
    chatText?: string,
    pilotName?: string,
    proof?: ScheduledDelivery["proof"],
  ) {
    dispatch({
      type: "setDeliveryStatus",
      payload: { id: delivery.id, status, eventLabel, eventDetail, pilotName, proof },
    });
    if (chatText) window.setTimeout(() => sendPilotMessage(chatText), 500);
  }

  function dispatchMission() {
    const busy = state.enterprise.deliveries.some(
      (item) => item.id !== delivery.id && activeStatuses(item.status),
    );
    if (busy) {
      setDispatchError("Une autre livraison est déjà en cours. Terminez-la d’abord.");
      return;
    }
    setDispatchError("");
    setDispatching(true);
    const pilot = pilotNames[Math.floor(Math.random() * pilotNames.length)];
    window.setTimeout(() => {
      setDispatching(false);
      setStatus(
        "assigned",
        "Pilote attribué",
        `${pilot} · dispatch NAKA`,
        `${pilot} a accepté la mission et se dirige vers le dépôt.`,
        pilot,
      );
    }, 1600);
  }

  function confirmPickup() {
    setStatus(
      "picked_up",
      "Colis récupéré au dépôt",
      depot?.name ?? "Dépôt",
      "Colis récupéré au dépôt, je pars vers le destinataire.",
    );
  }

  function failDelivery() {
    setConfirmAction("fail");
  }

  function cancelDelivery() {
    setConfirmAction("cancel");
  }

  const markers =
    delivery.status === "assigned" && depot
      ? [
          {
            point: { lat: depot.point.lat + 0.0015, lng: depot.point.lng + 0.001 },
            kind: "driver" as const,
          },
        ]
      : [];

  return (
    <div>
      <PageHeader
        title="Livraison entreprise"
        subtitle={delivery.id}
        backTo="/enterprise/deliveries"
      />
      <SuspendedMap
        compact
        pickup={depot?.point ?? null}
        destination={delivery.destinationPoint ?? null}
        markers={markers}
        movingMarker={delivery.status === "picked_up"}
      />
      <div className="sheet tracking-sheet">
        <div className="tracking-head">
          <div>
            <span className="eyebrow">PROGRAMME ENTREPRISE</span>
            <h2>
              {delivery.recipientName} · {delivery.destination}
            </h2>
          </div>
          <EntStatusBadge status={delivery.status} />
        </div>

        <div className="summary-card">
          <div className="summary-line">
            <span>Contenu</span>
            <strong>{delivery.contents}</strong>
          </div>
          <div className="summary-line">
            <span>Départ</span>
            <strong>{depot ? `${depot.name} · ${depot.address}` : "—"}</strong>
          </div>
          <div className="summary-line">
            <span>Créneau</span>
            <strong>
              {delivery.departAt} · avant {delivery.deliverBefore}
            </strong>
          </div>
          <div className="summary-line">
            <span>Destinataire</span>
            <strong>
              {delivery.recipientName} · {delivery.recipientPhone}
            </strong>
          </div>
          <div className="summary-line">
            <span>Priorité</span>
            <strong>{delivery.priority === "express" ? "Express" : "Standard"}</strong>
          </div>
          <div className="total-line">
            <span>Montant facturé</span>
            <strong>{formatMoney(delivery.amount)}</strong>
          </div>
        </div>

        {pilot && (
          <div className="driver-card">
            <UserAvatar className="driver-avatar" iconSize={20} />
            <div>
              <strong>{pilot}</strong>
              <small>Pilote NAKA · traçabilité active</small>
            </div>
          </div>
        )}

        <div className="timeline">
          {deliverySteps.map((step, index) => (
            <div key={step} className={index <= stepIndex ? "done" : ""}>
              <span>{index < stepIndex ? <Check size={13} /> : index + 1}</span>
              <p>{step}</p>
            </div>
          ))}
        </div>

        <h3 className="form-title">Historique horodaté</h3>
        <div className="ent-tracking">
          {delivery.tracking.map((event) => (
            <div key={event.id} className="ent-event">
              <span>
                <Check size={12} />
              </span>
              <div>
                <strong>{event.label}</strong>
                {event.detail && <small>{event.detail}</small>}
              </div>
              <time>{event.at}</time>
            </div>
          ))}
        </div>

        {delivery.status === "delivered" && delivery.proof && (
          <div className="ent-proof glass">
            <ShieldCheck size={20} />
            <div>
              <strong>Preuve de livraison enregistrée</strong>
              <small>
                {delivery.proof.method === "pin"
                  ? "Code PIN validé"
                  : delivery.proof.method === "photo"
                    ? `Photo : ${delivery.proof.value ?? "jointe"}`
                    : `Signature : ${delivery.proof.value ?? "recue"}`}{" "}
                · {delivery.proof.at}
              </small>
            </div>
          </div>
        )}

        {!closed && (
          <>
            {delivery.status === "planned" && (
              <button
                className="primary-button full"
                onClick={dispatchMission}
                disabled={dispatching}
              >
                {dispatching ? (
                  <>
                    <Search size={18} className="spin" /> Recherche d’un pilote…
                  </>
                ) : (
                  <>
                    Envoyer au dispatch NAKA <ArrowRight size={18} />
                  </>
                )}
              </button>
            )}
            {delivery.status === "assigned" && (
              <button className="primary-button full" onClick={confirmPickup}>
                <Check size={18} /> Confirmer la récupération au dépôt
              </button>
            )}
            {delivery.status === "picked_up" && (
              <button className="primary-button full" onClick={() => setProofOpen(true)}>
                <BadgeCheck size={18} /> Marquer comme livrée
              </button>
            )}
            {dispatchError && <p className="form-error ent-dispatch-error">{dispatchError}</p>}
            {["planned", "assigned"].includes(delivery.status) && (
              <button className="cancel-button full" onClick={cancelDelivery}>
                <X size={18} /> Annuler la livraison
              </button>
            )}
            {delivery.status === "picked_up" && (
              <button className="cancel-button full" onClick={failDelivery}>
                <X size={18} /> Signaler un échec
              </button>
            )}
          </>
        )}
        {closed && (
          <p className="ent-closed-note">
            {delivery.status === "delivered"
              ? "Livraison clôturée. Le récapitulatif reste disponible pour facturation."
              : delivery.status === "failed"
                ? "Cette livraison a été signalée en échec. Un avoir peut être demandé au support NAKA."
                : "Cette livraison a été annulée par l’entreprise."}
          </p>
        )}
        <EnterpriseChat delivery={delivery} />
        <DemoNotice>Suivi et conversation simulés · historisés pour la traçabilité.</DemoNotice>
      </div>

      {proofOpen && (
        <ProofSheet
          onClose={() => setProofOpen(false)}
          onConfirm={(proof) => {
            setProofOpen(false);
            setStatus(
              "delivered",
              "Livraison effectuée",
              `Preuve : ${proof.method === "pin" ? "code PIN" : proof.method === "photo" ? "photo" : "signature"}`,
              "Livraison effectuée, preuve enregistrée. Merci !",
              undefined,
              proof,
            );
          }}
        />
      )}

      <ConfirmSheet
        open={confirmAction !== null}
        title={
          confirmAction === "fail"
            ? "Signaler cette livraison en échec ?"
            : "Annuler cette livraison ?"
        }
        message={
          confirmAction === "fail"
            ? "Un incident sera enregistré dans le suivi et le support NAKA pourra intervenir."
            : "Cette livraison planifiée sera annulée immédiatement."
        }
        confirmLabel={confirmAction === "fail" ? "Signaler en échec" : "Annuler la livraison"}
        danger
        onConfirm={() => {
          if (confirmAction === "fail") {
            setStatus(
              "failed",
              "Livraison en échec",
              "Incident signalé par l’entreprise",
              "Je suis bloqué, je contacte le support NAKA.",
            );
          } else if (confirmAction === "cancel") {
            setStatus("cancelled", "Livraison annulée", "À la demande de l’entreprise");
          }
          setConfirmAction(null);
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}

function ProofSheet({
  onClose,
  onConfirm,
}: {
  onClose: () => void;
  onConfirm: (proof: ProofOfDelivery) => void;
}) {
  const [method, setMethod] = useState<ProofOfDelivery["method"]>("pin");
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const now = () => new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

  function confirm() {
    if (method === "pin" && !/^\d{4}$/.test(value)) {
      setError("Saisissez le code PIN à 4 chiffres communiqué par le destinataire.");
      return;
    }
    if (method !== "pin" && !value.trim()) {
      setError(
        method === "photo"
          ? "Joignez une photo de preuve (nom du fichier en démo)."
          : "Saisissez le nom du signataire.",
      );
      return;
    }
    onConfirm({ method, value: value.trim() || undefined, at: now() });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="bottom-sheet glass" onClick={(event) => event.stopPropagation()}>
        <div className="sheet-handle" />
        <span className="eyebrow">PREUVE DE LIVRAISON</span>
        <h2>Comment le destinataire confirme ?</h2>
        <p>La preuve est enregistrée dans l’historique de traçabilité.</p>
        <div className="proof-methods">
          {proofMethods.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              className={method === key ? "active" : ""}
              onClick={() => {
                setMethod(key);
                setValue("");
                setError("");
              }}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        {method === "pin" ? (
          <label className="form-field">
            <span>Code PIN du destinataire</span>
            <input
              value={value}
              onChange={(event) => setValue(event.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
              placeholder="••••"
              autoFocus
            />
            <small>Démo : saisissez n’importe quel code à 4 chiffres.</small>
          </label>
        ) : method === "photo" ? (
          <label className="form-field">
            <span>Photo de preuve</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(event) => setValue(event.target.files?.[0]?.name ?? "")}
            />
          </label>
        ) : (
          <label className="form-field">
            <span>Nom du signataire</span>
            <input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="Nom et prénom"
            />
          </label>
        )}
        {error && <p className="form-error">{error}</p>}
        <button className="primary-button full" onClick={confirm}>
          <Check size={18} /> Confirmer la livraison
        </button>
        <button className="secondary-button full" onClick={onClose}>
          Annuler
        </button>
      </div>
    </div>
  );
}

function EnterpriseChat({ delivery }: { delivery: ScheduledDelivery }) {
  const { state, dispatch } = useDemoApp();
  const [text, setText] = useState("");
  const messages = state.messages[delivery.id] ?? [];
  const canChat = activeStatuses(delivery.status);
  const closed = ["delivered", "failed", "cancelled"].includes(delivery.status);
  const bottomRef = useRef<HTMLDivElement>(null);
  const quick = [
    "Colis bien pris en charge ?",
    "Le destinataire est prévenu.",
    "Merci pour la réactivité.",
  ];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function send(value = text) {
    if (!value.trim() || !canChat) return;
    dispatch({
      type: "addMessage",
      payload: {
        orderId: delivery.id,
        message: {
          id: uid(),
          text: value.trim(),
          sender: "user",
          time: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
        },
      },
    });
    setText("");
    const reply = enterpriseBotReplies[Math.floor(Math.random() * enterpriseBotReplies.length)];
    window.setTimeout(
      () =>
        dispatch({
          type: "addMessage",
          payload: {
            orderId: delivery.id,
            message: {
              id: uid(),
              text: reply,
              sender: "driver",
              time: new Date().toLocaleTimeString("fr-FR", {
                hour: "2-digit",
                minute: "2-digit",
              }),
            },
          },
        }),
      900,
    );
  }

  return (
    <section className="ent-chat">
      <h3 className="form-title">
        <MessageCircle size={16} /> Discussion avec le pilote
      </h3>
      <p className="chat-notice">Canal de traçabilité obligatoire · historisé pour les litiges.</p>
      {closed ? (
        <div className="chat-empty">
          <MessageCircle />
          <p>La conversation est clôturée avec la livraison.</p>
        </div>
      ) : !canChat ? (
        <div className="chat-empty">
          <Clock3 />
          <p>Le chat s’active dès qu’un pilote est attribué à la mission.</p>
        </div>
      ) : (
        <>
          <div className="messages ent-messages">
            {messages.length === 0 && (
              <div className="chat-empty">
                <MessageCircle />
                <p>Échangez avec le pilote pour suivre la récupération et la livraison.</p>
              </div>
            )}
            {messages.map((message) => (
              <div key={message.id} className={`message ${message.sender}`}>
                <p>{message.text}</p>
                <small>{message.time}</small>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
          <div className="quick-replies">
            {quick.map((item) => (
              <button key={item} onClick={() => send(item)}>
                {item}
              </button>
            ))}
          </div>
          <div className="chat-composer">
            <input
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Écrire un message…"
              onKeyDown={(event) => event.key === "Enter" && send()}
            />
            <button onClick={() => send()} aria-label="Envoyer">
              <Send size={19} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
