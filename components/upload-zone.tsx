"use client";
import {useEffect,useRef,useState} from "react";
import {AlertCircle,ArrowRight,CheckCircle2,FileImage,LoaderCircle,UploadCloud,X} from "lucide-react";
import {useRouter} from "next/navigation";

const supportedMime=["image/jpeg","image/png","image/webp","image/heic","image/heif","image/tiff"];
const supportedName=/\.(jpe?g|png|webp|heic|heif|tiff?)$/i;

export function UploadZone({compact=false}:{compact?:boolean}){
  const input=useRef<HTMLInputElement>(null),router=useRouter();
  const [file,setFile]=useState<File|null>(null),[preview,setPreview]=useState(""),[previewing,setPreviewing]=useState(false);
  const [drag,setDrag]=useState(false),[loading,setLoading]=useState(false),[progress,setProgress]=useState(0),[error,setError]=useState("");

  useEffect(()=>{let active=true,url="";async function createPreview(){if(!file){setPreview("");return}setPreviewing(true);try{let blob:Blob=file;if(/\.(heic|heif)$/i.test(file.name)||["image/heic","image/heif"].includes(file.type)){const {default:heic2any}=await import("heic2any");const converted=await heic2any({blob:file,toType:"image/jpeg",quality:.86});blob=Array.isArray(converted)?converted[0]:converted}if(active){url=URL.createObjectURL(blob);setPreview(url)}}catch{if(active)setPreview("")}finally{if(active)setPreviewing(false)}}createPreview();return()=>{active=false;if(url)URL.revokeObjectURL(url)}},[file]);
  useEffect(()=>{if(!loading){setProgress(0);return}const timer=setInterval(()=>setProgress(p=>p>=92?p:Math.min(92,p+(p<35?7:p<70?4:1))),300);return()=>clearInterval(timer)},[loading]);

  function choose(list:FileList|null){const selected=list?.[0];setError("");if(!selected)return;const valid=supportedMime.includes(selected.type)||supportedName.test(selected.name.trim());if(!valid){setError("Unsupported image format");return}if(selected.size>25*1024*1024){setError("Image must be smaller than 25 MB");return}setFile(selected)}
  async function analyze(){if(!file)return;setLoading(true);setError("");try{const form=new FormData();form.append("file",file);const response=await fetch("/api/analyze",{method:"POST",body:form});const payload=await response.json();if(!response.ok||!payload.success)throw new Error(payload.error?.message||"Analysis failed");setProgress(100);setTimeout(()=>{router.push(`/analysis/${payload.data.id}`);router.refresh()},350)}catch(e){setError(e instanceof Error?e.message:"Analysis failed");setLoading(false)}}
  const stage=progress<30?"Encrypting image…":progress<65?"Uploading securely…":progress<93?"Extracting metadata…":"Analysis complete";
  return <div>
    <div onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);choose(e.dataTransfer.files)}} onClick={()=>!file&&input.current?.click()} className={`relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed p-6 text-center transition ${drag?"border-[var(--brand)] bg-[#5b5ce210]":"border-[var(--line)] bg-[var(--panel)]"} ${compact?"min-h-52":"min-h-72"}`}>
      <input ref={input} type="file" accept=".jpg,.jpeg,.png,.webp,.heic,.heif,.tif,.tiff,image/*" className="hidden" onChange={e=>choose(e.target.files)}/>
      {file?<>
        {!loading&&<button onClick={e=>{e.stopPropagation();setFile(null)}} className="absolute right-4 top-4 z-10 icon-button"><X size={16}/></button>}
        <div className="mb-4 flex h-32 w-full items-center justify-center">{previewing?<div className="text-center"><LoaderCircle className="mx-auto animate-spin text-[var(--brand)]" size={28}/><div className="muted mt-2 text-xs">Preparing HEIC preview…</div></div>:preview?<img src={preview} alt="Selected image preview" className="h-full max-w-[80%] rounded-xl object-contain"/>:<div className="text-center"><FileImage className="muted mx-auto" size={32}/><div className="muted mt-2 text-xs">Preview unavailable; analysis is still supported</div></div>}</div>
        <div className="max-w-full truncate font-bold">{file.name}</div><div className="muted mt-1 text-sm">{(file.size/1048576).toFixed(2)} MB · {loading?stage:"Ready to analyze"}</div>
        {!loading&&<div className="mt-3 flex items-center gap-1 text-xs font-semibold text-[var(--good)]"><CheckCircle2 size={14}/> Validation passed</div>}
        {loading&&<div className="mt-5 w-full max-w-sm"><div className="h-2 overflow-hidden rounded-full bg-[var(--panel2)]"><div className="h-full rounded-full bg-[var(--brand)] transition-all duration-300" style={{width:`${progress}%`}}/></div><div className="mt-2 flex justify-between text-[10px] font-bold"><span>{stage}</span><span>{progress}%</span></div></div>}
      </>:<><div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[#5b5ce214] text-[var(--brand)]"><UploadCloud size={26}/></div><div className="font-bold">Drop your image here</div><div className="muted mt-1 text-sm">or <span className="font-semibold text-[var(--brand)]">browse files</span> from your device</div><div className="muted mt-5 text-xs">JPG, PNG, WEBP, HEIC/HEIF or TIFF · Max 25 MB</div></>}
    </div>
    {error&&<div className="mt-3 flex items-center gap-2 rounded-xl bg-red-500/10 p-3 text-sm font-semibold text-red-600"><AlertCircle size={16}/>{error}</div>}
    {file&&<button onClick={analyze} disabled={loading||previewing} className="btn btn-primary mt-4 w-full disabled:cursor-wait disabled:opacity-70">{loading?<><LoaderCircle className="animate-spin" size={17}/>{stage}</>:<>Analyze metadata <ArrowRight size={16}/></>}</button>}
  </div>
}
