import { db } from '../db/index.ts';
import { clinicSettings, notifications } from '../db/schema.ts';

export type NotificationEventType =
  | 'submitted'
  | 'confirmed'
  | 'cancelled'
  | 'rescheduled';

export interface NotificationDispatchInput {
  appointmentId?: number | null;
  userId?: number | null;
  recipientName: string;
  recipientEmail: string;
  recipientPhone: string;
  bookingCode: string;
  serviceName: string;
  doctorName: string;
  appointmentDate: string;
  timeSlot: string;
  eventType: NotificationEventType;
  customNote?: string;
}

export interface ChannelDispatchResult {
  channel: 'in_app' | 'email' | 'whatsapp';
  deliveryStatus: 'delivered' | 'not_configured' | 'failed';
  detail: string;
}

function buildCopy(input: NotificationDispatchInput): { title: string; message: string } {
  const schedule = `${input.appointmentDate} at ${input.timeSlot} with ${input.doctorName}`;
  switch (input.eventType) {
    case 'submitted':
      return {
        title: `Appointment Request Received (${input.bookingCode})`,
        message: `Dear ${input.recipientName}, your request for ${input.serviceName} on ${schedule} is currently Pending review.`,
      };
    case 'confirmed':
      return {
        title: `Appointment Confirmed (${input.bookingCode})`,
        message: `Dear ${input.recipientName}, your ${input.serviceName} appointment on ${schedule} has been confirmed.`,
      };
    case 'cancelled':
      return {
        title: `Appointment Cancelled (${input.bookingCode})`,
        message: `Dear ${input.recipientName}, your ${input.serviceName} appointment scheduled for ${schedule} has been cancelled.${input.customNote ? ` Note: ${input.customNote}` : ''}`,
      };
    case 'rescheduled':
      return {
        title: `Appointment Rescheduled (${input.bookingCode})`,
        message: `Dear ${input.recipientName}, your ${input.serviceName} appointment has been rescheduled to ${schedule}.`,
      };
  }
}

export async function dispatchAppointmentNotifications(
  input: NotificationDispatchInput
): Promise<ChannelDispatchResult[]> {
  const results: ChannelDispatchResult[] = [];
  const { title, message } = buildCopy(input);

  let settingsRow: typeof clinicSettings.$inferSelect | undefined;
  try {
    const rows = await db.select().from(clinicSettings).limit(1);
    settingsRow = rows[0];
  } catch (err) {
    console.error('Failed to read clinic settings for notifications:', err);
  }

  const notifCfg = settingsRow?.notificationSettings ?? {
    emailFrom: 'appointments@narayandentalcare.in',
    whatsappBusinessNumber: '',
    sendOnSubmit: true,
    sendOnConfirm: true,
    sendOnCancel: true,
    sendOnReschedule: true,
  };

  const eventEnabled =
    (input.eventType === 'submitted' && notifCfg.sendOnSubmit) ||
    (input.eventType === 'confirmed' && notifCfg.sendOnConfirm) ||
    (input.eventType === 'cancelled' && notifCfg.sendOnCancel) ||
    (input.eventType === 'rescheduled' && notifCfg.sendOnReschedule);

  // 1. In-app patient portal notification (always persisted)
  try {
    await db.insert(notifications).values({
      appointmentId: input.appointmentId ?? null,
      userId: input.userId ?? null,
      recipientEmail: input.recipientEmail,
      recipientPhone: input.recipientPhone,
      channel: 'in_app',
      eventType: input.eventType,
      title,
      message,
      deliveryStatus: 'delivered',
      providerResponse: 'Stored in patient portal notification center.',
      isRead: false,
    });
    results.push({
      channel: 'in_app',
      deliveryStatus: 'delivered',
      detail: 'Recorded in patient portal notifications.',
    });
  } catch (err) {
    console.error('Failed to store in-app notification:', err);
    results.push({
      channel: 'in_app',
      deliveryStatus: 'failed',
      detail: 'Failed to store portal notification.',
    });
  }

  if (!eventEnabled) {
    return results;
  }

  // 2. Email delivery via Resend API (only confirmed if API returns 2xx)
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const emailFrom = process.env.EMAIL_FROM?.trim() || notifCfg.emailFrom;
  if (resendApiKey && emailFrom && input.recipientEmail) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [input.recipientEmail],
          subject: title,
          text: message,
        }),
      });
      const bodyText = await resp.text();
      const status = resp.ok ? 'delivered' : 'failed';
      await db.insert(notifications).values({
        appointmentId: input.appointmentId ?? null,
        userId: input.userId ?? null,
        recipientEmail: input.recipientEmail,
        recipientPhone: input.recipientPhone,
        channel: 'email',
        eventType: input.eventType,
        title,
        message,
        deliveryStatus: status,
        providerResponse: `HTTP ${resp.status}: ${bodyText.slice(0, 240)}`,
        isRead: true,
      });
      results.push({
        channel: 'email',
        deliveryStatus: status,
        detail: resp.ok
          ? 'Email confirmed sent by mail provider.'
          : `Email provider returned HTTP ${resp.status}.`,
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Network error';
      await db.insert(notifications).values({
        appointmentId: input.appointmentId ?? null,
        userId: input.userId ?? null,
        recipientEmail: input.recipientEmail,
        recipientPhone: input.recipientPhone,
        channel: 'email',
        eventType: input.eventType,
        title,
        message,
        deliveryStatus: 'failed',
        providerResponse: errMsg.slice(0, 240),
        isRead: true,
      });
      results.push({
        channel: 'email',
        deliveryStatus: 'failed',
        detail: 'Email gateway request failed.',
      });
    }
  } else {
    await db.insert(notifications).values({
      appointmentId: input.appointmentId ?? null,
      userId: input.userId ?? null,
      recipientEmail: input.recipientEmail,
      recipientPhone: input.recipientPhone,
      channel: 'email',
      eventType: input.eventType,
      title,
      message,
      deliveryStatus: 'not_configured',
      providerResponse: 'RESEND_API_KEY not configured on server.',
      isRead: true,
    });
    results.push({
      channel: 'email',
      deliveryStatus: 'not_configured',
      detail: 'Email gateway is not configured on this server; email was not dispatched.',
    });
  }

  // 3. WhatsApp Cloud API delivery (only confirmed if Meta Graph API returns 2xx)
  const waToken = process.env.WHATSAPP_API_TOKEN?.trim();
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const normalizedPhone = input.recipientPhone.replace(/[^\d]/g, '');

  if (waToken && waPhoneId && normalizedPhone.length >= 8) {
    try {
      const resp = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${waToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: normalizedPhone,
            type: 'text',
            text: { body: `${title}\n${message}` },
          }),
        }
      );
      const bodyText = await resp.text();
      const status = resp.ok ? 'delivered' : 'failed';
      await db.insert(notifications).values({
        appointmentId: input.appointmentId ?? null,
        userId: input.userId ?? null,
        recipientEmail: input.recipientEmail,
        recipientPhone: input.recipientPhone,
        channel: 'whatsapp',
        eventType: input.eventType,
        title,
        message,
        deliveryStatus: status,
        providerResponse: `HTTP ${resp.status}: ${bodyText.slice(0, 240)}`,
        isRead: true,
      });
      results.push({
        channel: 'whatsapp',
        deliveryStatus: status,
        detail: resp.ok
          ? 'WhatsApp message confirmed sent by WhatsApp Cloud API.'
          : `WhatsApp API returned HTTP ${resp.status}.`,
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Network error';
      await db.insert(notifications).values({
        appointmentId: input.appointmentId ?? null,
        userId: input.userId ?? null,
        recipientEmail: input.recipientEmail,
        recipientPhone: input.recipientPhone,
        channel: 'whatsapp',
        eventType: input.eventType,
        title,
        message,
        deliveryStatus: 'failed',
        providerResponse: errMsg.slice(0, 240),
        isRead: true,
      });
      results.push({
        channel: 'whatsapp',
        deliveryStatus: 'failed',
        detail: 'WhatsApp API request failed.',
      });
    }
  } else {
    await db.insert(notifications).values({
      appointmentId: input.appointmentId ?? null,
      userId: input.userId ?? null,
      recipientEmail: input.recipientEmail,
      recipientPhone: input.recipientPhone,
      channel: 'whatsapp',
      eventType: input.eventType,
      title,
      message,
      deliveryStatus: 'not_configured',
      providerResponse: 'WHATSAPP_API_TOKEN or WHATSAPP_PHONE_NUMBER_ID not configured on server.',
      isRead: true,
    });
    results.push({
      channel: 'whatsapp',
      deliveryStatus: 'not_configured',
      detail: 'WhatsApp Cloud API is not configured on this server; message was not dispatched.',
    });
  }

  return results;
}

export interface DoctorWhatsappAlertInput {
  appointmentId: number;
  bookingCode: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  serviceName: string;
  doctorName: string;
  appointmentDate: string;
  timeSlot: string;
  problemDescription?: string;
}

export async function dispatchDoctorWhatsappAlert(
  input: DoctorWhatsappAlertInput
): Promise<{
  doctorWhatsappUrl: string;
  doctorWhatsappDelivery: ChannelDispatchResult;
}> {
  let settingsRow: typeof clinicSettings.$inferSelect | undefined;
  try {
    const rows = await db.select().from(clinicSettings).limit(1);
    settingsRow = rows[0];
  } catch (err) {
    console.error('Failed to read clinic settings for doctor WhatsApp alert:', err);
  }

  const rawDoctorPhone =
    settingsRow?.notificationSettings?.whatsappBusinessNumber ||
    settingsRow?.whatsappNumber ||
    '+919412052400';
  const doctorDigits = rawDoctorPhone.replace(/[^\d]/g, '');

  const clinicName = settingsRow?.clinicName || 'Narayan Dental Care';
  const summaryLines = [
    `*${clinicName} · New Appointment Booking*`,
    `Booking ID: ${input.bookingCode}`,
    `Doctor: ${input.doctorName}`,
    `Service: ${input.serviceName}`,
    `Date & Slot: ${input.appointmentDate} at ${input.timeSlot}`,
    `Patient: ${input.patientName}`,
    `Phone: ${input.patientPhone}`,
    `Email: ${input.patientEmail}`,
  ];
  if (input.problemDescription?.trim()) {
    summaryLines.push(`Concern: ${input.problemDescription.trim()}`);
  }
  const messageText = summaryLines.join('\n');
  const doctorWhatsappUrl = `https://wa.me/${doctorDigits}?text=${encodeURIComponent(messageText)}`;

  const waToken = process.env.WHATSAPP_API_TOKEN?.trim();
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const title = `Doctor WhatsApp Booking Alert (${input.bookingCode})`;

  if (waToken && waPhoneId && doctorDigits.length >= 8) {
    try {
      const resp = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${waToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: doctorDigits,
            type: 'text',
            text: { body: messageText },
          }),
        }
      );
      const bodyText = await resp.text();
      const status = resp.ok ? 'delivered' : 'failed';
      await db.insert(notifications).values({
        appointmentId: input.appointmentId,
        userId: null,
        recipientEmail: '',
        recipientPhone: rawDoctorPhone,
        channel: 'whatsapp',
        eventType: 'doctor_alert',
        title,
        message: messageText,
        deliveryStatus: status,
        providerResponse: `Doctor Alert HTTP ${resp.status}: ${bodyText.slice(0, 220)}`,
        isRead: true,
      });

      return {
        doctorWhatsappUrl,
        doctorWhatsappDelivery: {
          channel: 'whatsapp',
          deliveryStatus: status,
          detail: resp.ok
            ? `Direct WhatsApp notification sent to ${input.doctorName}.`
            : `Doctor WhatsApp gateway returned HTTP ${resp.status}.`,
        },
      };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Network error';
      await db.insert(notifications).values({
        appointmentId: input.appointmentId,
        userId: null,
        recipientEmail: '',
        recipientPhone: rawDoctorPhone,
        channel: 'whatsapp',
        eventType: 'doctor_alert',
        title,
        message: messageText,
        deliveryStatus: 'failed',
        providerResponse: errMsg.slice(0, 240),
        isRead: true,
      });
      return {
        doctorWhatsappUrl,
        doctorWhatsappDelivery: {
          channel: 'whatsapp',
          deliveryStatus: 'failed',
          detail: 'Doctor WhatsApp Cloud API request failed; direct WhatsApp link ready.',
        },
      };
    }
  }

  await db.insert(notifications).values({
    appointmentId: input.appointmentId,
    userId: null,
    recipientEmail: '',
    recipientPhone: rawDoctorPhone,
    channel: 'whatsapp',
    eventType: 'doctor_alert',
    title,
    message: messageText,
    deliveryStatus: 'not_configured',
    providerResponse:
      'WHATSAPP_API_TOKEN or WHATSAPP_PHONE_NUMBER_ID not configured; direct wa.me handoff generated.',
    isRead: true,
  });

  return {
    doctorWhatsappUrl,
    doctorWhatsappDelivery: {
      channel: 'whatsapp',
      deliveryStatus: 'not_configured',
      detail: 'WhatsApp Cloud API is not configured for auto-send; direct WhatsApp booking message is ready below.',
    },
  };
}

