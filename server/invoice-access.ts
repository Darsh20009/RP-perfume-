export interface InvoiceOwner {
  userId?: unknown;
}

export interface InvoiceViewer {
  id?: unknown;
  _id?: unknown;
  role?: unknown;
  isAdmin?: unknown;
}

export function canReadInvoice(invoice: InvoiceOwner | null | undefined, viewer: InvoiceViewer | null | undefined): boolean {
  if (!invoice || !viewer) return false;
  if (viewer.role === "admin" || viewer.isAdmin === true) return true;
  const viewerId = String(viewer.id || viewer._id || "");
  return viewerId !== "" && String(invoice.userId || "") === viewerId;
}
