import { Logger } from '@nestjs/common';

export interface RazorpayOrderResult {
  id: string;
  isLive: boolean;
}

export interface RazorpayRefundResult {
  id: string | null;
  status: 'SUCCEEDED' | 'FAILED';
  raw?: any;
  error?: string;
}

export class RazorpayClient {
  private static readonly logger = new Logger(RazorpayClient.name);

  static isConfigured(): boolean {
    return Boolean(
      process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET,
    );
  }

  private static getAuthHeader(): string {
    const keyId = process.env.RAZORPAY_KEY_ID || '';
    const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
    return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
  }

  static async createOrder(params: {
    amountInRupees: number;
    currency: string;
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<RazorpayOrderResult> {
    if (!this.isConfigured()) {
      this.logger.warn(
        'RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set; using dev order reference',
      );
      return {
        id: `order_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`,
        isLive: false,
      };
    }

    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: this.getAuthHeader(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(params.amountInRupees * 100),
        currency: params.currency || 'INR',
        receipt: params.receipt,
        notes: params.notes || {},
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      this.logger.error(
        `Razorpay createOrder failed (${response.status}): ${errorText}`,
      );
      throw new Error(`Razorpay order creation failed (${response.status})`);
    }

    const data: any = await response.json();
    return {
      id: data.id,
      isLive: true,
    };
  }

  static async createRefund(params: {
    paymentId?: string | null;
    amountInRupees: number;
    idempotencyKey: string;
    notes?: Record<string, string>;
  }): Promise<RazorpayRefundResult> {
    if (!this.isConfigured()) {
      this.logger.warn(
        'RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set; using dev refund reference',
      );
      return {
        id: `REF-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`,
        status: 'SUCCEEDED',
      };
    }

    if (!params.paymentId) {
      this.logger.error(
        `Cannot execute live Razorpay refund without providerTransactionId (idempotencyKey=${params.idempotencyKey})`,
      );
      return {
        id: null,
        status: 'FAILED',
        error: 'Missing gateway payment ID for refund',
      };
    }

    try {
      const response = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(params.paymentId)}/refund`,
        {
          method: 'POST',
          headers: {
            Authorization: this.getAuthHeader(),
            'Content-Type': 'application/json',
            'Idempotency-Key': params.idempotencyKey,
          },
          body: JSON.stringify({
            amount: Math.round(params.amountInRupees * 100),
            notes: params.notes || {},
          }),
        },
      );

      const data: any = await response.json().catch(() => ({}));
      if (!response.ok) {
        this.logger.error(
          `Razorpay refund failed (${response.status}): ${JSON.stringify(data)}`,
        );
        return {
          id: null,
          status: 'FAILED',
          raw: data,
          error: data?.error?.description || `HTTP ${response.status}`,
        };
      }

      return {
        id: data.id,
        status: 'SUCCEEDED',
        raw: data,
      };
    } catch (err) {
      this.logger.error(
        `Razorpay refund request error: ${(err as Error).message}`,
      );
      return {
        id: null,
        status: 'FAILED',
        error: (err as Error).message,
      };
    }
  }
}
