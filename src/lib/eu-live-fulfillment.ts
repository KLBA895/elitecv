import { euLiveDb } from "@/lib/eu-live";
import { generateAccessCode, hashAccessCode } from "@/lib/access-codes";
import { sendMail } from "@/lib/mailer";
import { fulfillEuOrderWithDependencies } from "@/lib/eu-fulfillment-core";

export async function fulfillEuLiveOrder(orderId: string) {
  return fulfillEuOrderWithDependencies(orderId, {
    db: euLiveDb(), sendMail, generateAccessCode, hashAccessCode,
    now: Date.now, contactTo: process.env.CONTACT_TO,
    smtpFromDE: process.env.SMTP_FROM_DE, smtpFromAT: process.env.SMTP_FROM_AT,
  });
}
