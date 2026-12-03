/** The app icon: a violet bat on near-black. Used by the PWA and Apple icons. */
export function BrandIcon({ px }: { px: number }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
      background: "radial-gradient(circle at 50% 40%, #4c1d95, #0a0a0a 70%)", fontSize: px * 0.5 }}>
      🦇
    </div>
  );
}
