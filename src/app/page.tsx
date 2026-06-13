import { redirect } from "next/navigation";
import { getBaseResume } from "@/lib/resume/store";

export const dynamic = "force-dynamic";

// 首页：有基础简历进简历库，没有则进引导创建
export default async function Home() {
  const base = await getBaseResume();
  if (!base) redirect("/onboarding");
  redirect("/resumes");
}
