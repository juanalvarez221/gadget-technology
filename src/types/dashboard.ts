export interface DashboardMetric {
  label: string;
  value: string | number;
  description: string;
  trend?: string;
}

export interface DashboardOrder {
  id: string;
  customer: string;
  product: string;
  amount: number;
  status: "pendiente" | "confirmado" | "enviado" | "entregado";
  date: string;
}

export interface DashboardConversation {
  id: string;
  customer: string;
  topic: string;
  lastMessage: string;
  channel: "whatsapp" | "asesoría" | "web";
  time: string;
}

export interface InventoryAlert {
  id: string;
  product: string;
  stock: number;
  threshold: number;
}
