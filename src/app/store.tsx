import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";
import { initialState, pointsPerService } from "@/data/demo";
import type {
  AppState,
  ChatMessage,
  Depot,
  EnterpriseCompany,
  Order,
  Profile,
  ScheduledDelivery,
  ServiceMode,
  SubscriptionPlan,
  Transaction,
} from "@/models/types";

type Action =
  | { type: "completeOnboarding" }
  | { type: "setMode"; payload: ServiceMode }
  | { type: "setProfile"; payload: Profile }
  | { type: "addOrder"; payload: Order }
  | { type: "updateOrder"; payload: { id: string; patch: Partial<Order> } }
  | { type: "addMessage"; payload: { orderId: string; message: ChatMessage } }
  | { type: "recharge"; payload: Transaction }
  | { type: "toggleNotifications" }
  | { type: "toggleDarkMode" }
  | { type: "setPlan"; payload: SubscriptionPlan }
  | { type: "setCompany"; payload: EnterpriseCompany }
  | { type: "addDepot"; payload: Depot }
  | { type: "removeDepot"; payload: string }
  | { type: "addDelivery"; payload: ScheduledDelivery }
  | {
      type: "setDeliveryStatus";
      payload: {
        id: string;
        status: ScheduledDelivery["status"];
        eventLabel?: string;
        eventDetail?: string;
        pilotName?: string;
        proof?: ScheduledDelivery["proof"];
      };
    }
  | { type: "reset" };

type Store = { state: AppState; dispatch: React.Dispatch<Action> };
const StoreContext = createContext<Store | null>(null);
const STORAGE_KEY = "naka-client-demo-v1";

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState;
    const saved = JSON.parse(raw) as Partial<AppState>;
    return {
      ...initialState,
      ...saved,
      onboardingDone:
        typeof saved.onboardingDone === "boolean"
          ? saved.onboardingDone
          : initialState.onboardingDone,
      serviceMode:
        saved.serviceMode === "ride" || saved.serviceMode === "delivery"
          ? saved.serviceMode
          : initialState.serviceMode,
      points: typeof saved.points === "number" ? saved.points : initialState.points,
      walletBalance:
        typeof saved.walletBalance === "number" ? saved.walletBalance : initialState.walletBalance,
      notifications:
        typeof saved.notifications === "boolean" ? saved.notifications : initialState.notifications,
      darkMode: typeof saved.darkMode === "boolean" ? saved.darkMode : initialState.darkMode,
      profile: {
        ...initialState.profile,
        ...(saved.profile && typeof saved.profile === "object" ? saved.profile : {}),
      },
      transactions: Array.isArray(saved.transactions)
        ? saved.transactions
        : initialState.transactions,
      orders: Array.isArray(saved.orders) ? saved.orders : initialState.orders,
      messages:
        saved.messages && typeof saved.messages === "object" && !Array.isArray(saved.messages)
          ? saved.messages
          : initialState.messages,
      enterprise: (() => {
        const savedEnt = saved.enterprise;
        if (!savedEnt || typeof savedEnt !== "object") return initialState.enterprise;
        const base = initialState.enterprise;
        return {
          plan:
            savedEnt.plan === "free" || savedEnt.plan === "pro" || savedEnt.plan === "business"
              ? savedEnt.plan
              : base.plan,
          company: {
            ...base.company,
            ...(savedEnt.company && typeof savedEnt.company === "object" ? savedEnt.company : {}),
          },
          depots: Array.isArray(savedEnt.depots) ? savedEnt.depots : base.depots,
          deliveries: Array.isArray(savedEnt.deliveries) ? savedEnt.deliveries : base.deliveries,
        };
      })(),
    };
  } catch {
    return initialState;
  }
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "completeOnboarding":
      return { ...state, onboardingDone: true };
    case "setMode":
      return { ...state, serviceMode: action.payload };
    case "setProfile":
      return { ...state, profile: action.payload };
    case "addOrder":
      return {
        ...state,
        orders: [action.payload, ...state.orders],
        points: state.points + pointsPerService[action.payload.service],
      };
    case "updateOrder":
      return {
        ...state,
        orders: state.orders.map((order) =>
          order.id === action.payload.id ? { ...order, ...action.payload.patch } : order,
        ),
      };
    case "addMessage":
      return {
        ...state,
        messages: {
          ...state.messages,
          [action.payload.orderId]: [
            ...(state.messages[action.payload.orderId] ?? []),
            action.payload.message,
          ],
        },
      };
    case "recharge":
      return {
        ...state,
        walletBalance: state.walletBalance + action.payload.amount,
        transactions: [action.payload, ...state.transactions],
      };
    case "toggleNotifications":
      return { ...state, notifications: !state.notifications };
    case "toggleDarkMode":
      return { ...state, darkMode: !state.darkMode };
    case "setPlan":
      return {
        ...state,
        enterprise: { ...state.enterprise, plan: action.payload },
      };
    case "setCompany":
      return {
        ...state,
        enterprise: { ...state.enterprise, company: action.payload },
      };
    case "addDepot":
      return {
        ...state,
        enterprise: {
          ...state.enterprise,
          depots: [action.payload, ...state.enterprise.depots],
        },
      };
    case "removeDepot":
      return {
        ...state,
        enterprise: {
          ...state.enterprise,
          depots: state.enterprise.depots.filter((depot) => depot.id !== action.payload),
          deliveries: state.enterprise.deliveries.map((delivery) =>
            delivery.depotId === action.payload ? { ...delivery, depotId: "" } : delivery,
          ),
        },
      };
    case "addDelivery":
      return {
        ...state,
        enterprise: {
          ...state.enterprise,
          deliveries: [action.payload, ...state.enterprise.deliveries],
        },
      };
    case "setDeliveryStatus": {
      const { id, status, eventLabel, eventDetail, pilotName, proof } = action.payload;
      return {
        ...state,
        enterprise: {
          ...state.enterprise,
          deliveries: state.enterprise.deliveries.map((delivery) => {
            if (delivery.id !== id) return delivery;
            const tracking = eventLabel
              ? [
                  ...delivery.tracking,
                  {
                    id: `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                    label: eventLabel,
                    detail: eventDetail,
                    at: new Date().toLocaleTimeString("fr-FR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    }),
                  },
                ]
              : delivery.tracking;
            return {
              ...delivery,
              status,
              tracking,
              pilotName: pilotName ?? delivery.pilotName,
              proof: proof ?? delivery.proof,
            };
          }),
        },
      };
    }
    case "reset":
      return { ...initialState, onboardingDone: true };
  }
}

export function DemoAppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    document.documentElement.dataset.theme = state.darkMode ? "dark" : "light";
  }, [state]);

  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useDemoApp() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useDemoApp must be used inside DemoAppProvider");
  return store;
}
