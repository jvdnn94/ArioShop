
import type {
  PaymentProvider,
  CreatePaymentRequest,
  CreatePaymentResult,
  VerifyPaymentRequest,
  VerifyPaymentResult,
} from "../payment-provider.interface";

export class ZarinpalProvider implements PaymentProvider {
  async createPayment(
    request: CreatePaymentRequest,
  ): Promise<CreatePaymentResult> {
    throw new Error("Zarinpal payment provider is not implemented yet.");
  }

  async verifyPayment(
    request: VerifyPaymentRequest,
  ): Promise<VerifyPaymentResult> {
    throw new Error("Zarinpal payment provider is not implemented yet.");
  }
}
