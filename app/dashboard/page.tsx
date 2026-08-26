import Link from "next/link";
import {redirect} from "next/navigation";
import {Camera,FileImage,ImagePlus,MapPin,ScanLine,Users} from "lucide-react";
import {AppShell} from "@/components/app-shell";
import {AnalysisTable} from "@/components/analysis-table";
import {db,withDbRetry} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";

export const dynamic="force-dynamic";
export default async function Dashboard(){
  const user=await getCurrentUser();
  if(!user)redirect("/login?next=/dashboard");
  const access=user.role==="ADMIN"?{}:{userId:user.id};
  const monthStart=new Date();monthStart.setDate(1);monthStart.setHours(0,0,0,0);
  const data=await withDbRetry(()=>db.$transaction(async tx=>{
    const total=await tx.analysis.count({where:access});
    const aggregate=await tx.analysis.aggregate({where:access,_sum:{metadataCount:true}});
    const gpsCount=await tx.gPSData.count({where:{analysis:access}});
    const monthCount=await tx.analysis.count({where:{...access,createdAt:{gte:monthStart}}});
    const recent=await tx.analysis.findMany({where:access,take:8,orderBy:{createdAt:"desc"},include:{gps:{select:{id:true}},metadata:{where:{key:{in:["Make","Model","make","model"]}},select:{key:true,value:true}}}});
    const userCount=user.role==="ADMIN"?await tx.user.count():1;
    return {total,aggregate,gpsCount,monthCount,recent,userCount};
  }));
  const cards=[[ScanLine,"Total analyzed",data.total],[FileImage,"Metadata fields",data.aggregate._sum.metadataCount||0],[MapPin,"GPS locations",data.gpsCount],[user.role==="ADMIN"?Users:Camera,user.role==="ADMIN"?"Total users":"This month",user.role==="ADMIN"?data.userCount:data.monthCount]];
  return <AppShell title={user.role==="ADMIN"?"Admin overview":`Welcome, ${user.name}`} subtitle={user.role==="ADMIN"?"All users and analyses across MetaScope.":"Only your uploaded images and statistics are shown."} actions={<Link href="/analyze" className="btn btn-primary"><ImagePlus size={16}/> New analysis</Link>}><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([I,l,v]:any)=><div className="panel p-5" key={l}><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#5b5ce214] text-[var(--brand)]"><I size={18}/></span><div className="mt-5 text-2xl font-black">{Number(v).toLocaleString()}</div><div className="muted mt-1 text-xs font-semibold">{l}</div></div>)}</div><div className="panel mt-5 overflow-hidden"><div className="border-b border-[var(--line)] p-5"><h2 className="font-extrabold">Recent analyses</h2><p className="muted mt-1 text-xs">{user.role==="ADMIN"?"Uploads from every user":"Your latest uploads"}</p></div><AnalysisTable rows={data.recent}/></div></AppShell>
}
