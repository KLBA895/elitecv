export const MAX_FILES = 10;
export const MAX_FILE_SIZE = 10 * 1024 * 1024;
export const MAX_TOTAL_SIZE = 30 * 1024 * 1024;
export const TYPES = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
} as const;
export type Extension = keyof typeof TYPES;
export type Manifest = { slot: number; name: string; size: number; kind: "customer_upload" | "job_advertisement"; extension: Extension };
export function parseManifest(value: unknown): Manifest[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_FILES) throw new Error("Invalid files");
  const result = value.map((v, slot): Manifest => {
    if (!v || typeof v !== "object" || Object.keys(v).some(k => !["name","size","kind"].includes(k)) ||
        typeof v.name !== "string" || v.name.trim().length < 1 || v.name.length > 255 ||
        /[\\/\u0000-\u001f]/.test(v.name) ||
        !Number.isSafeInteger(v.size) || v.size < 1 || v.size > MAX_FILE_SIZE ||
        !["customer_upload","job_advertisement"].includes(v.kind)) throw new Error("Invalid file");
    const dot = v.name.lastIndexOf(".");
    if (dot < 1 || !v.name.slice(0,dot).trim()) throw new Error("Invalid file name");
    const extension = v.name.slice(dot+1).toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(TYPES, extension)) throw new Error("Invalid file type");
    if (extension === "txt" && v.kind !== "job_advertisement") throw new Error("Invalid file type");
    return {slot, name: v.name, size: v.size, kind: v.kind, extension: extension as Extension};
  });
  if (result.reduce((sum, item) => sum + item.size, 0) > MAX_TOTAL_SIZE) throw new Error("Upload too large");
  if (result.filter(v => v.kind === "job_advertisement").length > 1) throw new Error("Invalid job advertisement");
  return result;
}

export function validBytes(bytes: Uint8Array, extension: Extension): boolean {
  if (extension === "pdf") return new TextDecoder().decode(bytes.slice(0,5)) === "%PDF-";
  if (extension === "docx") return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  if (extension === "doc") return bytes.length >= 8 && bytes[0] === 0xd0 &&
    bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0 && bytes[4] === 0xa1 && bytes[5] === 0xb1 && bytes[6] === 0x1a && bytes[7] === 0xe1;
  try {
    return !bytes.includes(0) && Boolean(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  } catch { return false; }
}

// Confirm the reservation and its persisted document metadata before Stripe checkout.
// Magic-byte checks are format screening only; they are not antivirus or full parsing.
type ConfirmedIntent = {slot:number; confirmed_at:string|null; document_type:string; storage_path:string};
type StoredDocument = {document_type:string; storage_path:string; status:string; deleted_at:string|null};
export function validateConfirmedEuDocuments(
  orderId:string, expectedCount:number, jobSource:string|undefined, interview:boolean,
  intents:readonly ConfirmedIntent[], docs:readonly StoredDocument[]
): void {
  const validPath=(path:string)=>isEuReservedPath(orderId,path);
  if (!Number.isSafeInteger(expectedCount) || expectedCount < 0 || expectedCount > MAX_FILES ||
      intents.length !== expectedCount || docs.length !== expectedCount ||
      (jobSource==="upload" && !intents.some(row=>row.document_type==="job_advertisement")) ||
      (interview && !intents.some(row=>row.document_type==="customer_upload"))) throw new Error("EU documents not verified");
  const paths=new Set<string>();
  const slots=new Set<number>();
  for(const row of intents){
    if(!Number.isInteger(row.slot) || row.slot<0 || row.slot>=expectedCount || slots.has(row.slot) ||
       typeof row.confirmed_at!=="string" || !Number.isFinite(Date.parse(row.confirmed_at)) ||
       !["customer_upload","job_advertisement"].includes(row.document_type) || !validPath(row.storage_path) || paths.has(row.storage_path))
      throw new Error("EU documents not verified");
    paths.add(row.storage_path);slots.add(row.slot);
    const matches=docs.filter(d=>d.storage_path===row.storage_path && d.document_type===row.document_type && d.status==="draft" && d.deleted_at===null);
    if(matches.length!==1) throw new Error("EU document metadata mismatch");
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function euUploadTokenShape(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}
type AccessRow = {order_id: unknown; expires_at: unknown; revoked_at: unknown};
type OrderRow = {id: unknown; market: unknown; catalog_version: unknown; payment_status: unknown; order_status: unknown};
export function validEuUploadAccess(access: AccessRow | null, order: OrderRow | null, market: "DE" | "AT", now: number): boolean {
  return !!access && !!order && typeof access.order_id === "string" && UUID_PATTERN.test(access.order_id) &&
    order.id === access.order_id && order.market === market && order.catalog_version === "eu-2027-v2" &&
    order.payment_status === "pending" && order.order_status === "draft" && access.revoked_at === null &&
    typeof access.expires_at === "string" && Number.isFinite(Date.parse(access.expires_at)) &&
    Date.parse(access.expires_at) > now && Number.isFinite(now);
}

export function isEuReservedPath(orderId: string, path: unknown, extension?: string): boolean {
  if (!UUID_PATTERN.test(orderId) || typeof path !== "string" || !path.startsWith(orderId + "/")) return false;
  const match = /^eu-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|doc|docx|txt)$/.exec(path.slice(orderId.length+1));
  return !!match && (extension === undefined || match[1] === extension);
}

export type EuUploadIntent = {
  order_id: string; slot: number; original_name: string; expected_size: number;
  document_type: Manifest["kind"]; extension: Extension; storage_path: string; confirmed_at: string | null;
};
// Revalidate stored records before obtaining signed URLs, reading, deleting or confirming objects.
// A corrupted record may never address another customer's order path.
export function validateEuUploadIntents(orderId: string, expectedCount: number, rows: readonly EuUploadIntent[]): void {
  if (!Number.isSafeInteger(expectedCount) || expectedCount < 1 || expectedCount > MAX_FILES ||
      rows.length !== expectedCount) throw new Error("Invalid upload reservation count");
  const manifest = parseManifest(rows.map(r=>({name:r.original_name,size:r.expected_size,kind:r.document_type})));
  const paths = new Set<string>();
  for (const [i, row] of rows.entries()) {
    if (row.order_id !== orderId || row.slot !== i || row.extension !== manifest[i].extension ||
        !isEuReservedPath(orderId,row.storage_path,row.extension) || paths.has(row.storage_path) ||
        (row.confirmed_at !== null && (typeof row.confirmed_at !== "string" || !Number.isFinite(Date.parse(row.confirmed_at)))))
      throw new Error("Invalid upload reservation");
    paths.add(row.storage_path);
  }
}

/** Storage supplies object metadata; do not download oversized objects merely to check their size.
 * A missing key is different from missing permission, a missing bucket or transport failure.
 */
type StorageMetadataReader = {
  info(path: string): Promise<{data:unknown;error:unknown}>;
  exists(path: string): Promise<{data:unknown;error:unknown}>;
};
export async function inspectEuStoredObject(storage: StorageMetadataReader, path: string, expectedSize: number): Promise<"valid"|"invalid"|"missing"> {
  if (!Number.isSafeInteger(expectedSize) || expectedSize < 1 || expectedSize > MAX_FILE_SIZE)
    throw new Error("Invalid expected document size");
  const result = await storage.info(path);
  if (result.error) {
    // The SDK's exists method distinguishes a missing key from permissions/network errors.
    const existence = await storage.exists(path);
    if (existence.data === false) return "missing";
    throw new Error("Storage metadata unavailable");
  }
  if (!result.data || typeof result.data !== "object") throw new Error("Storage metadata unavailable");
  const size = (result.data as {size?:unknown}).size;
  if (typeof size !== "number" || !Number.isSafeInteger(size) || size < 0) throw new Error("Storage size unavailable");
  return size === expectedSize && size <= MAX_FILE_SIZE ? "valid" : "invalid";
}

export const EU_DOCUMENT_BUCKET = "elitecv-order-documents";
export async function verifyEuStoredFiles(storage: StorageMetadataReader, orderId: string, rows: readonly EuUploadIntent[]) {
  if (!rows.length) return;
  validateEuUploadIntents(orderId,rows.length,rows);
  for (const row of rows) {
    if (!row.confirmed_at || await inspectEuStoredObject(storage,row.storage_path,row.expected_size) !== "valid")
      throw new Error("Verified EU document is missing or has changed");
  }
}
