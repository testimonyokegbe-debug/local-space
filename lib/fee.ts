// Buyer pays localspace’s 0.75% and Paystack's fee, so the seller gets the full amount
export function onlineFees(items: number, delivery: number) {
  const base = items + delivery;
  const commission = Math.ceil((base * 75) / 10000); // 0.75% of the whole order
  const wanted = base + commission;

  // Paystack: 1.5% + ₦100 (₦100 waived under ₦2,500), capped at ₦2,000
  let charge = wanted / 0.985;
  if (charge >= 2500) charge = (wanted + 100) / 0.985;
  if (charge - wanted > 2000) charge = wanted + 2000;
  charge = Math.ceil(charge);

  return { commission, charge, serviceFee: charge - base };
}