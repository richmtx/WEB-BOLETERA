const DOMINIO_STRIPE = 'checkout.stripe.com';

/** Solo se redirige a la página de cobro de Stripe, por https. */
export function esUrlDeStripe(url: unknown): url is string {
  if (typeof url !== 'string' || !URL.canParse(url)) return false;
  const { protocol, host, username, password } = new URL(url);
  return protocol === 'https:' && host === DOMINIO_STRIPE && !username && !password;
}
