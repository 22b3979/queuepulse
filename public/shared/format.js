// Display helpers shared by both interfaces.
export const tokenLabel = (token) => String(token).padStart(3, "0");

export const timeOf = (iso) =>
  iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "";

export function minutesAgo(iso) {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  return minutes < 1 ? "just now" : `${minutes} min ago`;
}

// "Ravi Kumar" -> "Ravi K." for the waiting-room privacy mode.
export function shortName(name) {
  const [first, ...rest] = name.split(" ");
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
}

// 9876543210 -> 98765 43210
export const prettyMobile = (mobile) => `${mobile.slice(0, 5)} ${mobile.slice(5)}`;
