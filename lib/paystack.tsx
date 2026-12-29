// Save as: lib/paystack.ts
const paystack = async (path: string, body?: object) => {
  const res = await fetch(`https://api.paystack.co${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  return res.json();
};

// checks the account with Paystack and creates the seller's subaccount
export async function createPayout(
  businessName: string,
  bankName: string,
  accountNumber: string
): Promise<{ code?: string; accountName?: string; error?: string }> {
  const banks = await paystack("/bank?country=nigeria&currency=NGN");
  const bank = banks.data?.find((b: { name: string }) => b.name === bankName);
  if (!bank) return { error: "Choose your bank from the list." };

  const found = await paystack(
    `/bank/resolve?account_number=${accountNumber}&bank_code=${bank.code}`
  );
  // test mode only allows a few real account lookups a day, so don't block there
  const testMode = process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_test_");
  if (!found.status && !testMode) {
    return { error: "Could not verify account. Check the bank and number." };
  }

  const result = await paystack("/subaccount", {
    business_name: businessName,
    settlement_bank: bank.code,
    account_number: accountNumber,
    percentage_charge: 0, // localspace commission
  });
  if (!result.status) {
    console.error("SUBACCOUNT ERROR:", result.message);
    return { error: result.message ?? "Could not verify account." };
  }

  return {
    code: result.data.subaccount_code,
    accountName: found.data?.account_name,
  };
}

// remove bank details before sending a store to the public
export function publicStore(store: Record<string, unknown>) {
  const { bank_name, account_number, paystack_subaccount, ...safe } = store;
  return safe;
}