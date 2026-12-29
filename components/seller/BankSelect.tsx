// Save in the same folder as your BusinessTab file
"use client";

import { useEffect, useState } from "react";

type Props = {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  className: string;
};

export default function BankSelect({ value, onChange, className }: Props) {
  const [banks, setBanks] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/banks")
      .then((res) => res.json())
      .then((data) =>
        setBanks([...new Set<string>(data.banks.map((b: { name: string }) => b.name))])
      )
      .catch(() => {});
  }, []);

  return (
    <select
      name="bankName"
      value={banks.includes(value) ? value : ""}
      onChange={onChange}
      className={`${className} [&>option]:text-gray-900`}
    >
      <option value="">Choose bank</option>
      {banks.map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </select>
  );
}