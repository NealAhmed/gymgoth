import { ImageResponse } from "next/og";
import { BrandIcon } from "@/lib/brand-icon";

export async function GET(_req: Request, ctx: RouteContext<"/pwa-icon/[size]">) {
  const { size } = await ctx.params;
  const px = size === "512" ? 512 : 192;
  return new ImageResponse(<BrandIcon px={px} />, { width: px, height: px });
}
