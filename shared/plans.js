export const freeLimit = 3;
export const prices = {
  month: { cents: 250, label: "Monthly", display: "$2.50" },
  year: { cents: 2500, label: "Annual", display: "$25" },
};
export const isPeriod = (value) => value === "month" || value === "year";
