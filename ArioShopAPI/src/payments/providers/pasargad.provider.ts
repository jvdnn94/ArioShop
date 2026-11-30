
import type {
  PaymentProvider,
  CreatePaymentRequest,
  CreatePaymentResult,
  VerifyPaymentRequest,
  VerifyPaymentResult,
} from "../payment-provider.interface";

export class PasargadProvider implements PaymentProvider {
  async createPayment(
    request: CreatePaymentRequest,
  ): Promise<CreatePaymentResult> {
    throw new Error("Pasargad payment provider is not implemented yet.");
  }

  async verifyPayment(
    request: VerifyPaymentRequest,
  ): Promise<VerifyPaymentResult> {
    throw new Error("Pasargad payment provider is not implemented yet.");
  }
}
