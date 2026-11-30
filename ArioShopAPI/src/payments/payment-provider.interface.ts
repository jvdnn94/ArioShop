
export interface CreatePaymentRequest {
  paymentId: string;
  orderId: string;
  amount: string;
  callbackUrl: string;
}

export interface CreatePaymentResult {
  success: boolean;
  authority: string | null;
  paymentUrl: string | null;
  transactionId: string | null;
  errorMessage: string | null;
}

export interface VerifyPaymentRequest {
  paymentId: string;
  authority: string;
  amount: string;
}


export type VerifyPaymentResult =
  | {
      status: "SUCCESS";
      transactionId: string | null;
      referenceId: string | null;
      errorMessage: null;
    }
  | {
      status: "FAILED";
      transactionId: string | null;
      referenceId: string | null;
      errorMessage: string | null;
    }
  | {
      status: "UNKNOWN";
      transactionId: null;
      referenceId: null;
      errorMessage: string;
    };


export interface PaymentProvider {
  createPayment(
    request: CreatePaymentRequest,
  ): Promise<CreatePaymentResult>;

  verifyPayment(
    request: VerifyPaymentRequest,
  ): Promise<VerifyPaymentResult>;
}
