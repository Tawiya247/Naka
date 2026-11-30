export type ServiceMode = "ride" | "delivery";
export type OrderKind = ServiceMode | "food";
export type PaymentMethod = "cash" | "mobile" | "wallet";
export type OrderStatus =
  | "pending"
  | "searching"
  | "assigned"
  | "in_progress"
  | "completed"
  | "cancelled";

export type Vehicle = {
  id: string;
  name: string;
  description: string;
  capacity: string;
  price: number;
  kind: "bike" | "tricycle" | "car";
  image?: string;
};

export type Order = {
  id: string;
  service: OrderKind;
  pickup: string;
  destination: string;
  date: string;
  amount: number;
  status: OrderStatus;
  vehicleId?: string;
  recipient?: string;
  parcel?: string;
  payment: PaymentMethod;
  carbonCertified?: boolean;
  restaurant?: string;
  rating?: {
    driver: number;
    chips: string[];
    comment?: string;
  };
};

export type FoodItem = {
  id: string;
  name: string;
  description: string;
  price: number;
  image?: string;
};

export type Restaurant = {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  delay: string;
  priceRange: string;
  tint: string;
  image?: string;
  items: FoodItem[];
};

export type ChatMessage = {
  id: string;
  text: string;
  sender: "user" | "driver";
  time: string;
};

export type Transaction = {
  id: string;
  label: string;
  amount: number;
  date: string;
};

export type GeoPoint = { lat: number; lng: number };

export type SubscriptionPlan = "free" | "pro" | "business";

export type EnterpriseCompany = {
  name: string;
  sector: string;
};

export type Depot = {
  id: string;
  name: string;
  address: string;
  point: GeoPoint;
  hours: string;
  capacity: string;
};

export type DeliveryStatus =
  | "planned"
  | "assigned"
  | "picked_up"
  | "delivered"
  | "failed"
  | "cancelled";

export type StatusEvent = {
  id: string;
  label: string;
  detail?: string;
  at: string;
};

export type ProofOfDelivery = {
  method: "pin" | "photo" | "signature";
  value?: string;
  at: string;
};

export type ScheduledDelivery = {
  id: string;
  depotId: string;
  recipientName: string;
  recipientPhone: string;
  destination: string;
  destinationPoint?: GeoPoint;
  contents: string;
  departAt: string;
  deliverBefore: string;
  priority: "normal" | "express";
  status: DeliveryStatus;
  pilotName?: string;
  tracking: StatusEvent[];
  proof?: ProofOfDelivery;
  amount: number;
};

export type EnterpriseAccount = {
  plan: SubscriptionPlan;
  company: EnterpriseCompany;
  depots: Depot[];
  deliveries: ScheduledDelivery[];
};

export type Profile = {
  name: string;
  phone: string;
};

export type AppState = {
  onboardingDone: boolean;
  serviceMode: ServiceMode;
  points: number;
  profile: Profile;
  walletBalance: number;
  transactions: Transaction[];
  orders: Order[];
  messages: Record<string, ChatMessage[]>;
  notifications: boolean;
  darkMode: boolean;
  enterprise: EnterpriseAccount;
};
