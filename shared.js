import { createContext, useContext } from "react";
export const Context = createContext(),
  use = () => useContext(Context),
  money = (n) => "₹" + (n / 100).toFixed(2),
  date = (x) =>
    new Date(x).toLocaleDateString("en-IN", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
  time = (x) =>
    new Date(x).toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    }),
  sum = (xs, k) => xs.reduce((n, x) => n + x[k], 0);
