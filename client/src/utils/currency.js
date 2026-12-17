export const formatPaise = (paise) => {
  const value = Number(paise || 0) / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

export const parseRupeesToPaise = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  const scaled = num * 100;
  if (Math.abs(scaled - Math.round(scaled)) > 1e-6) return null;
  return Math.round(scaled);
};