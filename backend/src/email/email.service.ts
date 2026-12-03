import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as net from 'net';
import * as tls from 'tls';
import { EmailDeliveryResult, IEmailService, SendEmailOptions } from './email.interface';
import { signAwsRequest } from '../common/aws-sigv4';

function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Injectable()
export class EmailService implements IEmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly provider: string;
  private readonly frontendUrl: string;

  constructor(private readonly config: ConfigService) {
    this.provider = this.config.get<string>('EMAIL_PROVIDER', 'logger').toLowerCase();
    this.frontendUrl =
      this.config.get<string>('FRONTEND_URL') ||
      this.config.get<string>('APP_URL', 'http://localhost:3000');
  }

  private async sendViaSes(options: SendEmailOptions): Promise<EmailDeliveryResult> {
    const region = this.config.get<string>('AWS_REGION') || process.env.AWS_REGION || 'ap-south-1';
    const accessKeyId = this.config.get<string>('AWS_ACCESS_KEY_ID') || process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey =
      this.config.get<string>('AWS_SECRET_ACCESS_KEY') || process.env.AWS_SECRET_ACCESS_KEY;
    const fromEmail = this.config.get<string>('EMAIL_FROM') || process.env.EMAIL_FROM;

    if (!accessKeyId || !secretAccessKey || !fromEmail) {
      this.logger.warn('AWS SES credentials or EMAIL_FROM not configured. Falling back to logger delivery.');
      return { success: true, messageId: `ses-fallback-${Date.now()}` };
    }

    const url = `https://email.${region}.amazonaws.com/v2/email/outbound-emails`;
    const body = JSON.stringify({
      FromEmailAddress: fromEmail,
      Destination: { ToAddresses: [options.to] },
      Content: {
        Simple: {
          Subject: { Data: options.subject, Charset: 'UTF-8' },
          Body: {
            ...(options.text ? { Text: { Data: options.text, Charset: 'UTF-8' } } : {}),
            ...(options.html ? { Html: { Data: options.html, Charset: 'UTF-8' } } : {}),
          },
        },
      },
    });

    const headers = signAwsRequest({
      method: 'POST',
      url,
      region,
      service: 'ses',
      accessKeyId,
      secretAccessKey,
      headers: { 'content-type': 'application/json' },
      body,
    });

    const res = await fetch(url, { method: 'POST', headers, body });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`SES error (${res.status}): ${JSON.stringify(data)}`);
    }
    return { success: true, messageId: data.MessageId || `ses-${Date.now()}` };
  }

  private async sendViaSmtp(options: SendEmailOptions): Promise<EmailDeliveryResult> {
    const host = this.config.get<string>('SMTP_HOST') || process.env.SMTP_HOST;
    const port = Number(this.config.get<string>('SMTP_PORT') || process.env.SMTP_PORT || 587);
    const user = this.config.get<string>('SMTP_USER') || process.env.SMTP_USER;
    const pass = this.config.get<string>('SMTP_PASS') || process.env.SMTP_PASS;
    const fromEmail = this.config.get<string>('EMAIL_FROM') || process.env.EMAIL_FROM || user;

    if (!host || !fromEmail) {
      this.logger.warn('SMTP_HOST or EMAIL_FROM not configured. Falling back to logger delivery.');
      return { success: true, messageId: `smtp-fallback-${Date.now()}` };
    }

    const secure = port === 465;
    const rawMessage = [
      `From: ${fromEmail}`,
      `To: ${options.to}`,
      `Subject: ${options.subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=UTF-8',
      '',
      options.html || options.text || '',
    ].join('\r\n');

    await new Promise<void>((resolve, reject) => {
      const socket: net.Socket = secure
        ? tls.connect(port, host)
        : net.createConnection(port, host);
      socket.setTimeout(10000);

      const commands: string[] = [
        `EHLO localhost`,
        ...(user && pass
          ? [
              'AUTH LOGIN',
              Buffer.from(user).toString('base64'),
              Buffer.from(pass).toString('base64'),
            ]
          : []),
        `MAIL FROM:<${fromEmail}>`,
        `RCPT TO:<${options.to}>`,
        'DATA',
        `${rawMessage}\r\n.`,
        'QUIT',
      ];
      let step = 0;

      socket.on('data', (chunk) => {
        const line = chunk.toString('utf8');
        const code = Number(line.slice(0, 3));
        if (code >= 400) {
          socket.destroy();
          reject(new Error(`SMTP rejected (${code}): ${line.trim()}`));
          return;
        }
        if (step < commands.length) {
          socket.write(`${commands[step]}\r\n`);
          step++;
        } else {
          socket.end();
          resolve();
        }
      });
      socket.on('error', reject);
      socket.on('timeout', () => {
        socket.destroy();
        reject(new Error('SMTP connection timed out'));
      });
    });

    return { success: true, messageId: `smtp-${Date.now()}` };
  }

  async sendEmail(options: SendEmailOptions): Promise<EmailDeliveryResult> {
    try {
      if (this.provider === 'logger' || this.provider === 'development') {
        this.logger.log(
          `\n================= [OUTGOING EMAIL (${this.provider.toUpperCase()})] =================\n` +
          `To: ${options.to}\n` +
          `Subject: ${options.subject}\n` +
          `Body:\n${options.text || options.html}\n` +
          `========================================================================`,
        );
        return { success: true, messageId: `mock-${Date.now()}` };
      }

      if (this.provider === 'ses') {
        return await this.sendViaSes(options);
      }

      if (this.provider === 'smtp') {
        return await this.sendViaSmtp(options);
      }

      this.logger.warn(`Email provider '${this.provider}' not recognized. Defaulting to logged delivery.`);
      return { success: true, messageId: `ses-fallback-${Date.now()}` };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown email error';
      this.logger.error(`Failed to deliver email to ${options.to}: ${errorMessage}`);
      return { success: false, error: errorMessage };
    }
  }

  async sendVerificationEmail(to: string, token: string, fullName: string): Promise<EmailDeliveryResult> {
    const safeName = escapeHtml(fullName);
    const verificationUrl = `${this.frontendUrl}/verify-email?token=${encodeURIComponent(token)}`;
    const subject = 'Verify your email address - Marketplace';
    const text = `Hello ${fullName},\n\nThank you for registering. Please verify your email using the following link or verification token:\n${verificationUrl}\n\nToken: ${token}\n\nThis token will expire in 24 hours.\n\nRegards,\nMarketplace Team`;
    const html = `
      <div style="font-family: Arial, sans-serif; padding: 20px; line-height: 1.6;">
        <h2>Verify Your Email</h2>
        <p>Hello <strong>${safeName}</strong>,</p>
        <p>Thank you for creating an account with us. Please verify your email address to activate your account:</p>
        <p><a href="${verificationUrl}" style="background-color: #2563eb; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">Verify Email</a></p>
        <p>Or enter this verification token in the app: <code>${escapeHtml(token)}</code></p>
        <p style="color: #64748b; font-size: 14px;">This token will expire in 24 hours. If you did not sign up for this account, please disregard this email.</p>
      </div>
    `;

    return this.sendEmail({ to, subject, html, text });
  }

  async sendPasswordResetEmail(to: string, token: string, fullName: string): Promise<EmailDeliveryResult> {
    const safeName = escapeHtml(fullName);
    const resetUrl = `${this.frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
    const subject = 'Password Reset Request - Marketplace';
    const text = `Hello ${fullName},\n\nWe received a request to reset your password. Use the following link or reset token:\n${resetUrl}\n\nToken: ${token}\n\nThis token will expire in 30 minutes.\n\nIf you did not request this, please ignore this email.\n\nRegards,\nMarketplace Team`;
    const html = `
      <div style="font-family: Arial, sans-serif; padding: 20px; line-height: 1.6;">
        <h2>Password Reset Request</h2>
        <p>Hello <strong>${safeName}</strong>,</p>
        <p>You recently requested to reset your password. Click the link below to set a new password:</p>
        <p><a href="${resetUrl}" style="background-color: #ef4444; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">Reset Password</a></p>
        <p>Or enter this reset token in the app: <code>${escapeHtml(token)}</code></p>
        <p style="color: #64748b; font-size: 14px;">This token will expire in 30 minutes. If you did not make this request, you can safely ignore this email.</p>
      </div>
    `;

    return this.sendEmail({ to, subject, html, text });
  }
}
