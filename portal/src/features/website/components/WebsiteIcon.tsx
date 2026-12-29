type IconName = "account" | "search" | "cart" | "menu" | "previous" | "next";

const paths: Record<IconName, string[]> = {
  account: [
    "M16.125 8.75c-.184 2.478-2.063 4.5-4.125 4.5s-3.944-2.021-4.125-4.5c-.187-2.578 1.64-4.5 4.125-4.5 2.484 0 4.313 1.969 4.125 4.5Z",
    "M3.017 20.747C3.783 16.5 7.922 14.25 12 14.25s8.217 2.25 8.984 6.497",
  ],
  search: [
    "M10.364 3a7.364 7.364 0 1 0 0 14.727 7.364 7.364 0 0 0 0-14.727Z",
    "M15.857 15.858 21 21.001",
  ],
  cart: [
    "M4.75 8.25A.75.75 0 0 0 4 9L3 19.125c0 1.418 1.207 2.625 2.625 2.625h12.75c1.418 0 2.625-1.149 2.625-2.566L20 9a.75.75 0 0 0-.75-.75H4.75Zm2.75 0v-1.5a4.5 4.5 0 0 1 4.5-4.5v0a4.5 4.5 0 0 1 4.5 4.5v1.5",
  ],
  menu: ["M3 6h18M3 12h18M3 18h18"],
  previous: ["M11 1 3 9l8 8"],
  next: ["m5 17 8-8-8-8"],
};

export function WebsiteIcon({ name, width = 24 }: { name: IconName; width?: number }) {
  const arrow = name === "previous" || name === "next";
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      fill="none"
      width={width}
      viewBox={arrow ? "0 0 16 18" : "0 0 24 24"}
      className={`icon icon-${name}${arrow ? " icon--direction-aware" : " header__nav-icon"}`}
    >
      {paths[name].map((path) => (
        <path
          key={path}
          d={path}
          stroke="currentColor"
          strokeWidth={arrow ? 1 : 1.5}
          strokeLinecap={arrow ? "square" : "round"}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
