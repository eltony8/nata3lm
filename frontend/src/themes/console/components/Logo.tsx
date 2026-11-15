export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="10" fill="#70007C" />
      {/* Sleek geometric LMS mark */}
      <path
        d="M12 14C12 12.8954 12.8954 12 14 12H19C20.1046 12 21 12.8954 21 14V26C21 27.1046 20.1046 28 19 28H14C12.8954 28 12 27.1046 12 26V14Z"
        fill="white"
        fillOpacity="0.9"
      />
      <path
        d="M21 21L28 14M28 26L23.5 21.5"
        stroke="#E11D48"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
