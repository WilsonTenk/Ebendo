/** Simple line icons per category, used for tiles and for products without a photo. */
export function CategoryIcon({ category, className = "h-8 w-8" }: { category: string; className?: string }) {
  const common = {
    className,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    viewBox: "0 0 24 24",
    "aria-hidden": true,
  };
  switch (category) {
    case "tv-audio":
    case "electronics":
      return (
        <svg {...common}>
          <rect x="2.5" y="4" width="19" height="12.5" rx="1.5" />
          <path d="M8 20h8M12 16.5V20" />
        </svg>
      );
    case "fridges-laundry":
    case "appliances":
      return (
        <svg {...common}>
          <rect x="5.5" y="2.5" width="13" height="19" rx="1.5" />
          <path d="M5.5 9.5h13M8.5 5.5v2M8.5 12.5v3" />
        </svg>
      );
    case "kitchen": // kettle
      return (
        <svg {...common}>
          <path d="M6 9h10l1.5 11.5H4.5L6 9Z" />
          <path d="M8 9V6.5A1.5 1.5 0 0 1 9.5 5h3A1.5 1.5 0 0 1 14 6.5V9M16.2 11.5H19a1.5 1.5 0 0 1 1.5 1.5v2.5a3 3 0 0 1-3 3h-.6M6 9 3.5 6.5" />
        </svg>
      );
    case "cooking": // two-burner cooker
      return (
        <svg {...common}>
          <rect x="2.5" y="9" width="19" height="9" rx="1.5" />
          <path d="M6 18v2M18 18v2M7.5 13.5h.01M16.5 13.5h.01" />
          <path d="M5 9c0-1.5 1.2-2 2.5-2S10 7.5 10 9M14 9c0-1.5 1.2-2 2.5-2S19 7.5 19 9" />
        </svg>
      );
    case "cooling": // standing fan
      return (
        <svg {...common}>
          <circle cx="12" cy="8.5" r="6" />
          <path d="M12 8.5 9 5M12 8.5l4 -1M12 8.5l-.5 4M12 14.5V21M8 21h8" />
        </svg>
      );
    case "home-care": // iron
      return (
        <svg {...common}>
          <path d="M3 17.5h17.5c0-4.5-2.5-8-7-8H9" />
          <path d="M9 9.5 7.5 6h7l1 3.5M3 17.5 5 13h15" />
        </svg>
      );
    case "gas": // cylinder
      return (
        <svg {...common}>
          <path d="M9 3h6v3.5H9z" />
          <path d="M7 8.5A2 2 0 0 1 9 6.5h6a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V8.5ZM7 12h10" />
        </svg>
      );
    case "phones":
      return (
        <svg {...common}>
          <rect x="7" y="2.5" width="10" height="19" rx="2" />
          <path d="M11 18.5h2" />
        </svg>
      );
    case "furniture":
      return (
        <svg {...common}>
          <path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3" />
          <path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v4H3v-4ZM5 17v2M19 17v2" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z" />
          <path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" />
        </svg>
      );
  }
}
