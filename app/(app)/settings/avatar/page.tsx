import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { redirect } from "next/navigation";
import { AvatarCreator } from "@/components/avatar-creator";
import { getSession } from "@/lib/session";

async function backToSettings() {
  "use server";
  redirect("/settings");
}

async function AvatarSettingsContent() {
  const { avatar, images } = await getSession();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Your health guide</h1>
      <AvatarCreator avatar={avatar} images={images} onDone={backToSettings} />
    </div>
  );
}

export default function AvatarSettingsPage() {
  return <Suspense fallback={<PageSkeleton />}><AvatarSettingsContent /></Suspense>;
}
