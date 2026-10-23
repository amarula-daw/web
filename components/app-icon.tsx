import Image from "next/image"

/** Original transparent emblem from the app's Icon Composer source. */
export function AppIcon({ size = 26 }: { size?: number }) {
  return (
    <Image
      className="app-mark"
      src="/app-mark.png"
      alt=""
      width={size}
      height={size}
    />
  )
}
