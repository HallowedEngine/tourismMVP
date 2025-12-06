import nodemailer from 'nodemailer';
import { prisma } from '../utils/prisma.js';
import type { Campaign, Guest, Hotel } from '@prisma/client';

// Create transporter (configure based on environment)
const createTransporter = () => {
  if (process.env.NODE_ENV === 'development') {
    // Use ethereal email for development
    return nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

/**
 * Replace template placeholders with actual values
 */
function processTemplate(
  template: string,
  guest: Guest,
  hotel: Hotel,
  campaign: Campaign,
  discountText: string
): string {
  const replacements: Record<string, string> = {
    '{{GUEST_NAME}}': `${guest.firstName} ${guest.lastName}`.trim(),
    '{{GUEST_FIRST_NAME}}': guest.firstName,
    '{{GUEST_LAST_NAME}}': guest.lastName,
    '{{HOTEL_NAME}}': hotel.name,
    '{{DISCOUNT_RATE}}': discountText,
    '{{CAMPAIGN_CODE}}': campaign.code,
    '{{DIRECT_CHANNEL_INFO}}': buildDirectChannelInfo(hotel),
  };

  let result = template;
  for (const [placeholder, value] of Object.entries(replacements)) {
    result = result.replace(new RegExp(placeholder, 'g'), value);
  }

  return result;
}

/**
 * Build direct channel contact info string
 */
function buildDirectChannelInfo(hotel: Hotel): string {
  const parts: string[] = [];

  if (hotel.directBookingUrl) {
    parts.push(`Web: ${hotel.directBookingUrl}`);
  }
  if (hotel.directBookingPhone) {
    parts.push(`Tel: ${hotel.directBookingPhone}`);
  }
  if (hotel.directBookingEmail) {
    parts.push(`E-posta: ${hotel.directBookingEmail}`);
  }

  return parts.length > 0 ? parts.join('\n') : 'Lütfen otelle iletişime geçin';
}

/**
 * Send campaign emails to a list of guests
 */
export async function sendCampaignEmails(
  campaign: Campaign,
  guests: Guest[],
  hotel: Hotel,
  discountText: string
): Promise<{ sent: number; failed: number; errors: string[] }> {
  const transporter = createTransporter();
  const results = { sent: 0, failed: 0, errors: [] as string[] };

  for (const guest of guests) {
    if (!guest.email) continue;

    try {
      // Process template
      const htmlContent = processTemplate(
        campaign.template,
        guest,
        hotel,
        campaign,
        discountText
      );

      const subject = processTemplate(
        campaign.subject || 'Otelimizden özel teklif',
        guest,
        hotel,
        campaign,
        discountText
      );

      // Create message log first
      const messageLog = await prisma.messageLog.create({
        data: {
          hotelId: hotel.id,
          guestId: guest.id,
          campaignId: campaign.id,
          type: campaign.type === 'POST_CHECKOUT' ? 'POST_CHECKOUT' : 'CAMPAIGN',
          channel: 'EMAIL',
          subject,
          content: htmlContent,
          status: 'PENDING',
        },
      });

      // Send email
      await transporter.sendMail({
        from: process.env.SMTP_FROM || `"${hotel.name}" <noreply@tourism-mvp.com>`,
        to: guest.email,
        subject,
        text: htmlContent, // Plain text version
        html: htmlContent.replace(/\n/g, '<br>'), // Simple HTML version
      });

      // Update message log
      await prisma.messageLog.update({
        where: { id: messageLog.id },
        data: { status: 'SENT', sentAt: new Date() },
      });

      results.sent++;
    } catch (error) {
      results.failed++;
      results.errors.push(`Failed to send to ${guest.email}: ${(error as Error).message}`);

      // Log failure
      console.error(`Failed to send email to ${guest.email}:`, error);
    }
  }

  return results;
}

/**
 * Schedule post-checkout email for a guest
 */
export async function schedulePostCheckoutEmail(
  hotelId: string,
  guestId: string,
  campaignId: string,
  sendAfterDays: number = 1
): Promise<void> {
  const guest = await prisma.guest.findUnique({ where: { id: guestId } });
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  const hotel = await prisma.hotel.findUnique({ where: { id: hotelId } });

  if (!guest || !campaign || !hotel || !guest.email) {
    return;
  }

  // In production, this would use a job queue (Bull, etc.)
  // For MVP, we'll create a pending message log that can be processed by a cron job

  const scheduledDate = new Date();
  scheduledDate.setDate(scheduledDate.getDate() + sendAfterDays);

  await prisma.messageLog.create({
    data: {
      hotelId,
      guestId,
      campaignId,
      type: 'POST_CHECKOUT',
      channel: 'EMAIL',
      subject: campaign.subject || 'Konaklamanız için teşekkür ederiz',
      content: campaign.template,
      status: 'PENDING',
      // scheduledAt: scheduledDate, // Would add this field for production
    },
  });
}

/**
 * Process pending emails (would be called by a cron job)
 */
export async function processPendingEmails(): Promise<{ processed: number; sent: number; failed: number }> {
  const pendingMessages = await prisma.messageLog.findMany({
    where: {
      status: 'PENDING',
      channel: 'EMAIL',
    },
    include: {
      guest: true,
      hotel: true,
      campaign: true,
    },
    take: 100, // Process in batches
  });

  const results = { processed: pendingMessages.length, sent: 0, failed: 0 };
  const transporter = createTransporter();

  for (const message of pendingMessages) {
    if (!message.guest.email) {
      await prisma.messageLog.update({
        where: { id: message.id },
        data: { status: 'FAILED', errorMessage: 'No email address' },
      });
      results.failed++;
      continue;
    }

    try {
      // Process template if campaign exists
      let content = message.content;
      if (message.campaign) {
        content = processTemplate(
          content,
          message.guest,
          message.hotel,
          message.campaign,
          message.campaign.discountValue
            ? `%${message.campaign.discountValue}`
            : ''
        );
      }

      await transporter.sendMail({
        from: process.env.SMTP_FROM || `"${message.hotel.name}" <noreply@tourism-mvp.com>`,
        to: message.guest.email,
        subject: message.subject || 'Otelimizden mesaj',
        text: content,
        html: content.replace(/\n/g, '<br>'),
      });

      await prisma.messageLog.update({
        where: { id: message.id },
        data: { status: 'SENT', sentAt: new Date() },
      });

      results.sent++;
    } catch (error) {
      await prisma.messageLog.update({
        where: { id: message.id },
        data: {
          status: 'FAILED',
          errorMessage: (error as Error).message,
        },
      });
      results.failed++;
    }
  }

  return results;
}

/**
 * Get email statistics for a hotel
 */
export async function getEmailStats(hotelId: string, days: number = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const stats = await prisma.messageLog.groupBy({
    by: ['status'],
    where: {
      hotelId,
      createdAt: { gte: startDate },
    },
    _count: { id: true },
  });

  const result: Record<string, number> = {
    pending: 0,
    sent: 0,
    delivered: 0,
    opened: 0,
    failed: 0,
    total: 0,
  };

  for (const stat of stats) {
    const status = stat.status.toLowerCase();
    result[status] = stat._count.id;
    result.total += stat._count.id;
  }

  return result;
}
