import type { SVGProps } from "react";

/**
 * Camiseta de tirantes (de baloncesto). La librería de iconos (lucide) solo trae
 * camisetas de manga corta; este icono sigue su mismo estilo (24×24, trazo 2,
 * `currentColor`) para poder usarse igual que cualquier icono de lucide.
 */
export function TankTopIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M8 2v3a4 4 0 0 0 8 0V2" />
      <path d="M8 2 7 5.5Q6.5 9 4 10v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10q-2.5-1-3-4.5L16 2" />
    </svg>
  );
}
