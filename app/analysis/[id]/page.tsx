import { notFound } from "next/navigation";
import { db, withDbRetry } from "@/lib/db";
import { getImageUrl } from "@/lib/cloudinary";
import { AnalysisResult } from "@/components/analysis-result";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const analysis = await withDbRetry(() => db.analysis.findUnique({
    where: { id },
    include: { metadata: { orderBy: [{ category: "asc" }, { key: "asc" }] }, gps: true },
  }));
  if (!analysis) notFound();
  if (user && user.role !== "ADMIN" && analysis.userId !== user.id) {
    const guest = await withDbRetry(() => db.user.findUnique({ where: { email: "demo@metascope.local" }, select: { id: true } }));
    if (!guest || analysis.userId !== guest.id) notFound();
    await withDbRetry(() => db.analysis.update({ where: { id: analysis.id }, data: { userId: user.id } }));
    analysis.userId = user.id;
  }

  return <AnalysisResult authenticated={!!user} analysis={{...analysis, createdAt:analysis.createdAt.toISOString(),updatedAt:analysis.updatedAt.toISOString(),metadata:user?analysis.metadata.map(m=>({...m,value:String(m.value)})):[],gps:user?analysis.gps:null,imageUrl:analysis.storageKey?getImageUrl(analysis.storageKey):null}}/>;
}
