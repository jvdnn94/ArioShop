import type {
  PaymentProvider,
  CreatePaymentRequest,
  CreatePaymentResult,
  VerifyPaymentRequest,
  VerifyPaymentResult,
} from "../payment-provider.interface";

export class SimulatorProvider implements PaymentProvider {
  async createPayment(
    request: CreatePaymentRequest,
  ): Promise<CreatePaymentResult> {
    return {
      success: true,
      authority: `SIM-${request.paymentId}`,
      paymentUrl: `http://localhost:3000/mock-payment/${request.paymentId}`,
      transactionId: null,
      errorMessage: null,
    };
  }

  async verifyPayment(
    request: VerifyPaymentRequest,
  ): Promise<VerifyPaymentResult> {
    return {
      status: "SUCCESS",
      transactionId: `SIM-TXN-${request.paymentId}`,
      referenceId: `SIM-REF-${request.paymentId}`,
      errorMessage: null,
    };
  }
}
