export interface ParasutContact {
  id: string;
  type: string;
  attributes: {
    name: string;
    email?: string;
    phone?: string;
    taxNumber?: string;
    taxOffice?: string;
    contactType: "customer" | "supplier";
    city?: string;
    district?: string;
    address?: string;
  };
}

export interface ParasutSalesInvoice {
  id: string;
  type: string;
  attributes: {
    invoiceNo?: string;
    issueDate: string;
    dueDate?: string;
    netTotal: string;
    grossTotal: string;
    currency: string;
    description?: string;
  };
}

export interface ParasutPurchaseBill {
  id: string;
  type: string;
  attributes: {
    issueDate: string;
    dueDate?: string;
    netTotal: string;
    grossTotal: string;
    currency: string;
  };
}

export interface ParasutProduct {
  id: string;
  type: string;
  attributes: {
    name: string;
    code?: string;
    vatRate: string;
    salesPrice?: string;
    purchasePrice?: string;
    unit: string;
  };
}

export interface ParasutApiResponse {
  data: unknown;
  included?: unknown[];
  meta?: { [key: string]: unknown };
}
