
import type { PaymentProvider as PaymentProviderType } from "../generated/prisma/client";
import type { PaymentProvider } from "./payment-provider.interface";

import { SimulatorProvider } from "./providers/simulator.provider";
import { ZarinpalProvider } from "./providers/zarinpal.provider";
import { IdpayProvider } from "./providers/idpay.provider";
import { PasargadProvider } from "./providers/pasargad.provider";
import { StripeProvider } from "./providers/stripe.provider";

export function getPaymentProvider(
  provider: PaymentProviderType,
): PaymentProvider {
  switch (provider) {
    case "MOCK":
      return new SimulatorProvider();

    case "ZARINPAL":
      return new ZarinpalProvider();

    case "IDPAY":
      return new IdpayProvider();

    case "PASARGAD":
      return new PasargadProvider();

    case "STRIPE":
      return new StripeProvider();

    case "OTHER":
      throw new Error("OTHER payment provider is not supported.");

    default: {
      const exhaustiveCheck: never = provider;
      throw new Error(`Unsupported payment provider: ${exhaustiveCheck}`);
    }
  }
}
