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
  cart: ["M3.5 12.5h17l-1.6 6.9a2 2 0 0 1-1.95 1.6h-9.9a2 2 0 0 1-1.95-1.6l-1.6-6.9Z"],
  menu: ["M3 6h18M3 12h18M3 18h18"],
  previous: ["M11 1 3 9l8 8"],
  next: ["m5 17 8-8-8-8"],
};

export function WebsiteIcon({
  name,
  width = 24,
  filled = false,
}: {
  name: IconName;
  width?: number;
  filled?: boolean;
}) {
  const arrow = name === "previous" || name === "next";
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      fill="none"
      width={width}
      viewBox={arrow ? "0 0 16 18" : "0 0 24 24"}
      className={`icon icon-${name}${arrow ? " icon--direction-aware" : " header__nav-icon"}`}
      data-filled={name === "cart" ? filled : undefined}
    >
      {name === "cart" ? (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path
            className="website-cart-handle"
            d="M6.5 12.5V10a5.5 5.5 0 0 1 11 0v2.5"
            strokeWidth="1.3"
          />
          <g className="website-cart-flowers" stroke="none">
            <path
              d="M9 12.5C4.8 12.5 2.1 10.9 1.5 7.5 5.2 7.5 8 9.4 9 12.5Zm6 0c.4-4.8 2.8-8 7-8.5 0 4.2-2.5 7.8-7 8.5Z"
              fill="#739578"
            />
            {[
              { transform: "translate(16.2 8.1) rotate(20) scale(1.08)", color: "#f1ae8c" },
              { transform: "translate(8.8 6.2) rotate(-12) scale(1.3)", color: "#df7c9c" },
            ].map(({ transform, color }) => (
              <g key={transform} transform={transform}>
                <g fill={color}>
                  {[0, 72, 144, 216, 288].map((angle) => (
                    <ellipse
                      key={angle}
                      cx="0"
                      cy="-1.9"
                      rx="1.55"
                      ry="2.25"
                      transform={`rotate(${angle})`}
                    />
                  ))}
                </g>
                <circle r="1.15" fill="#ffe0a0" />
              </g>
            ))}
          </g>
        </g>
      ) : null}
      {paths[name].map((path) => (
        <path
          key={path}
          d={path}
          stroke="currentColor"
          strokeWidth={arrow ? 1 : name === "cart" ? 1.3 : 1.5}
          strokeLinecap={arrow ? "square" : "round"}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
