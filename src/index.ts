#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { ParasutClient } from "./client.js";

const server = new McpServer({ name: "parasut-mcp", version: "1.0.0" });

function getClient(): ParasutClient {
  return new ParasutClient();
}

server.tool("list_contacts", "List contacts (customers/suppliers) in Parasut", {
  contact_type: z.enum(["customer", "supplier"]).optional().describe("Filter by contact type"),
  name: z.string().optional().describe("Search by name"),
  page: z.number().int().default(1).describe("Page number"),
  per_page: z.number().int().default(25).describe("Items per page"),
}, async (params) => {
  const client = getClient();
  const qs = new URLSearchParams({ "page[number]": String(params.page), "page[size]": String(params.per_page) });
  if (params.contact_type) qs.set("filter[contact_type]", params.contact_type);
  if (params.name) qs.set("filter[name]", params.name);
  const result = await client.request("GET", `/contacts?${qs}`);
  return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
});

server.tool("create_contact", "Create a new contact in Parasut", {
  name: z.string().describe("Contact name"),
  contact_type: z.enum(["customer", "supplier"]).describe("Contact type"),
  email: z.string().optional().describe("Email"),
  phone: z.string().optional().describe("Phone number"),
  tax_number: z.string().optional().describe("Tax number"),
  tax_office: z.string().optional().describe("Tax office"),
  city: z.string().optional().describe("City"),
  district: z.string().optional().describe("District"),
  address: z.string().optional().describe("Full address"),
}, async (params) => {
  const client = getClient();
  const body = {
    data: {
      type: "contacts",
      attributes: {
        name: params.name,
        contact_type: params.contact_type,
        email: params.email,
        phone: params.phone,
        tax_number: params.tax_number,
        tax_office: params.tax_office,
        city: params.city,
        district: params.district,
        address: params.address,
      },
    },
  };
  const result = await client.request("POST", "/contacts", body);
  return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
});

server.tool("list_sales_invoices", "List sales invoices in Parasut", {
  page: z.number().int().default(1).describe("Page number"),
  per_page: z.number().int().default(25).describe("Items per page"),
  issue_date_from: z.string().optional().describe("Start date (YYYY-MM-DD)"),
  issue_date_to: z.string().optional().describe("End date (YYYY-MM-DD)"),
}, async (params) => {
  const client = getClient();
  const qs = new URLSearchParams({ "page[number]": String(params.page), "page[size]": String(params.per_page) });
  if (params.issue_date_from) qs.set("filter[issue_date]", `${params.issue_date_from}...${params.issue_date_to ?? ""}`);
  const result = await client.request("GET", `/sales_invoices?${qs}`);
  return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
});

server.tool("create_sales_invoice", "Create a new sales invoice", {
  contact_id: z.string().describe("Contact ID for the customer"),
  issue_date: z.string().describe("Issue date (YYYY-MM-DD)"),
  due_date: z.string().optional().describe("Due date (YYYY-MM-DD)"),
  currency: z.enum(["TRL", "USD", "EUR", "GBP"]).default("TRL").describe("Currency"),
  description: z.string().optional().describe("Invoice description"),
  items: z.array(z.object({
    product_id: z.string().describe("Product ID"),
    quantity: z.number().describe("Quantity"),
    unit_price: z.number().describe("Unit price"),
    vat_rate: z.number().default(18).describe("VAT rate percentage"),
  })).describe("Invoice line items"),
}, async (params) => {
  const client = getClient();
  const body = {
    data: {
      type: "sales_invoices",
      attributes: {
        item_type: "invoice",
        issue_date: params.issue_date,
        due_date: params.due_date,
        currency: params.currency,
        description: params.description,
      },
      relationships: {
        contact: { data: { id: params.contact_id, type: "contacts" } },
        details: {
          data: params.items.map((item, i) => ({
            id: `tmp_${i}`,
            type: "sales_invoice_details",
            attributes: {
              quantity: item.quantity,
              unit_price: item.unit_price,
              vat_rate: item.vat_rate,
            },
            relationships: { product: { data: { id: item.product_id, type: "products" } } },
          })),
        },
      },
    },
  };
  const result = await client.request("POST", "/sales_invoices", body);
  return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
});

server.tool("list_purchase_bills", "List purchase bills in Parasut", {
  page: z.number().int().default(1).describe("Page number"),
  per_page: z.number().int().default(25).describe("Items per page"),
}, async (params) => {
  const client = getClient();
  const qs = new URLSearchParams({ "page[number]": String(params.page), "page[size]": String(params.per_page) });
  const result = await client.request("GET", `/purchase_bills?${qs}`);
  return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
});

server.tool("create_purchase_bill", "Create a new purchase bill", {
  contact_id: z.string().describe("Supplier contact ID"),
  issue_date: z.string().describe("Issue date (YYYY-MM-DD)"),
  due_date: z.string().optional().describe("Due date (YYYY-MM-DD)"),
  currency: z.enum(["TRL", "USD", "EUR", "GBP"]).default("TRL").describe("Currency"),
  description: z.string().optional().describe("Bill description"),
  net_total: z.number().describe("Net total amount"),
}, async (params) => {
  const client = getClient();
  const body = {
    data: {
      type: "purchase_bills",
      attributes: {
        item_type: "purchase_bill",
        issue_date: params.issue_date,
        due_date: params.due_date,
        currency: params.currency,
        description: params.description,
        net_total: params.net_total,
      },
      relationships: {
        supplier: { data: { id: params.contact_id, type: "contacts" } },
      },
    },
  };
  const result = await client.request("POST", "/purchase_bills", body);
  return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
});

server.tool("list_products", "List products/services in Parasut", {
  name: z.string().optional().describe("Search by product name"),
  page: z.number().int().default(1).describe("Page number"),
  per_page: z.number().int().default(25).describe("Items per page"),
}, async (params) => {
  const client = getClient();
  const qs = new URLSearchParams({ "page[number]": String(params.page), "page[size]": String(params.per_page) });
  if (params.name) qs.set("filter[name]", params.name);
  const result = await client.request("GET", `/products?${qs}`);
  return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
});

server.tool("create_e_invoice", "Create and send an e-invoice via Parasut", {
  sales_invoice_id: z.string().describe("Sales invoice ID to convert to e-invoice"),
  scenario: z.enum(["basic", "commercial"]).default("basic").describe("E-invoice scenario"),
  note: z.string().optional().describe("Additional note"),
}, async (params) => {
  const client = getClient();
  const body = {
    data: {
      type: "e_invoices",
      attributes: {
        scenario: params.scenario,
        note: params.note,
      },
      relationships: {
        invoice: { data: { id: params.sales_invoice_id, type: "sales_invoices" } },
      },
    },
  };
  const result = await client.request("POST", "/e_invoices", body);
  return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("[parasut-mcp] Server started. 8 tools available.");
}

main().catch((error) => { console.error("[parasut-mcp] Error:", error); process.exit(1); });
