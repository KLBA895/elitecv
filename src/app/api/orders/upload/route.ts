import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { hashOrderAccessToken } from "@/lib/customer-access/order-token";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET = "elitecv-order-documents";
const MAX_FILES = 10;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_TOTAL_SIZE = 30 * 1024 * 1024;

const TYPES: Record<string, { mime: string; signature: string }> = {
  pdf: { mime: "application/pdf", signature: "pdf" },
  doc: { mime: "application/msword", signature: "doc" },
  docx: {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    signature: "zip"
  },
  txt: { mime: "text/plain", signature: "text" }
};

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, private",
      "Pragma": "no-cache",
      "Referrer-Policy": "no-referrer"
    }
  });
}

function validFile(bytes: Uint8Array, signature: string): boolean {
  if (signature === "pdf") {
    return new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-";
  }

  if (signature === "zip") {
    return bytes[0] === 0x50 && bytes[1] === 0x4B;
  }

  if (signature === "doc") {
    return bytes.length >= 8 &&
      bytes[0] === 0xD0 &&
      bytes[1] === 0xCF &&
      bytes[2] === 0x11 &&
      bytes[3] === 0xE0;
  }

  if (signature === "text") {
    if (bytes.includes(0)) return false;
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");

  try {
    if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
      return reply({ success: false, error: "Ungültiger Ursprung." }, 403);
    }
  } catch {
    return reply({ success: false }, 403);
  }

  const contentLength = Number(request.headers.get("content-length") || 0);

  if (contentLength > MAX_TOTAL_SIZE + 1024 * 1024) {
    return reply({ success: false, error: "Upload zu gross." }, 413);
  }

  try {
    const form = await request.formData();
    const token = form.get("token");
    const files = form.getAll("files");

    if (
      typeof token !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(token)
    ) {
      return reply({ success: false, error: "Ungültiger Zugang." }, 403);
    }

    if (files.length < 1 || files.length > MAX_FILES) {
      return reply({ success: false, error: "Ungültige Anzahl Dateien." }, 400);
    }

    const uploads = files.filter((item): item is File => item instanceof File);

    if (uploads.length !== files.length) {
      return reply({ success: false, error: "Ungültige Datei." }, 400);
    }

    const totalSize = uploads.reduce((sum, file) => sum + file.size, 0);

    if (
      totalSize <= 0 ||
      totalSize > MAX_TOTAL_SIZE ||
      uploads.some(file => file.size <= 0 || file.size > MAX_FILE_SIZE)
    ) {
      return reply({
        success: false,
        error: "Dateigrösse überschritten. Maximal 10 MB pro Datei und 30 MB insgesamt."
      }, 413);
    }

    const tokenHash = hashOrderAccessToken(token);

    const { data: access, error: accessError } = await supabaseAdmin
      .from("order_access_tokens")
      .select("order_id, expires_at, revoked_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (accessError) throw accessError;

    if (
      !access ||
      access.revoked_at ||
      new Date(access.expires_at).getTime() <= Date.now()
    ) {
      return reply({ success: false, error: "Zugriff verweigert." }, 403);
    }

    const { data: order, error: orderError } = await supabaseAdmin
      .from("service_orders")
      .select("id, payment_status, order_status")
      .eq("id", access.order_id)
      .maybeSingle();

    if (orderError) throw orderError;

    if (
      !order ||
      order.payment_status !== "pending" ||
      order.order_status !== "draft"
    ) {
      return reply({
        success: false,
        error: "Upload für diese Bestellung nicht möglich."
      }, 403);
    }

    const uploadedPaths: string[] = [];
    const documentRows: Array<{
      order_id: string;
      document_type: string;
      storage_path: string;
      status: "draft";
    }> = [];

    try {
      for (const file of uploads) {
        const extension = file.name.split(".").pop()?.toLowerCase() || "";
        const type = TYPES[extension];

        if (!type) {
          throw new Error("Nicht unterstütztes Dateiformat.");
        }

        const bytes = new Uint8Array(await file.arrayBuffer());

        if (!validFile(bytes, type.signature)) {
          throw new Error("Dateiinhalt stimmt nicht mit dem Dateiformat überein.");
        }

        const documentId = randomUUID();
        const storagePath = `${order.id}/${documentId}.${extension}`;

        const { error: storageError } = await supabaseAdmin.storage
          .from(BUCKET)
          .upload(storagePath, bytes, {
            contentType: type.mime,
            upsert: false
          });

        if (storageError) throw storageError;

        uploadedPaths.push(storagePath);

        documentRows.push({
          order_id: order.id,
          document_type: "customer_upload",
          storage_path: storagePath,
          status: "draft"
        });
      }

      const { error: metadataError } = await supabaseAdmin
        .from("order_documents")
        .insert(documentRows);

      if (metadataError) throw metadataError;

      return reply({
        success: true,
        uploadedCount: uploads.length
      });

    } catch (error) {
      if (uploadedPaths.length > 0) {
        await supabaseAdmin.storage
          .from(BUCKET)
          .remove(uploadedPaths);
      }

      throw error;
    }

  } catch (error) {
    console.error(
      "[EliteCV document upload]",
      error instanceof Error ? error.message : "Upload failed"
    );

    return reply({
      success: false,
      error: "Die Dokumente konnten nicht sicher gespeichert werden."
    }, 400);
  }
}