import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import Link from "next/link";
import { AvatarFace } from "@/components/avatar-face";
import { ProfileForm } from "@/components/profile-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { signOut } from "@/app/actions/profile";
import { getSession } from "@/lib/session";

async function SettingsContent() {
  const { profile, avatar, images, user } = await getSession();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Settings</h1>
      <Card>
        <CardHeader><CardTitle className="text-base">Your guide</CardTitle></CardHeader>
        <CardContent className="flex items-center gap-4">
          <AvatarFace src={images.portrait} name={avatar?.name} size={64} />
          <div className="flex-1">
            <p className="font-medium">{avatar?.name ?? "No guide yet"}</p>
            {avatar?.error && <p className="text-xs text-amber-400">{avatar.error}</p>}
          </div>
          <Link href="/settings/avatar" className={buttonVariants({ variant: "outline", size: "sm" })}>{avatar ? "Redesign" : "Create"}</Link>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Your gym</CardTitle></CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">Equipment, schedule and limits {avatar?.name ?? "your coach"} plans around.</p>
          <Link href="/log/workout/setup" className={buttonVariants({ variant: "outline", size: "sm" })}>Update</Link>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Profile, targets & AI</CardTitle></CardHeader>
        <CardContent><ProfileForm profile={profile} /></CardContent>
      </Card>
      <form action={signOut} className="space-y-1 text-center">
        <p className="text-xs text-muted-foreground">Signed in as {user.email}</p>
        <Button variant="ghost" type="submit">Sign out</Button>
      </form>
    </div>
  );
}

export default function SettingsPage() {
  return <Suspense fallback={<PageSkeleton />}><SettingsContent /></Suspense>;
}
