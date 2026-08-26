"use client";
import {useEffect} from "react";
export function ThemeProvider({children}:{children:React.ReactNode}){useEffect(()=>{const saved=localStorage.getItem("metascope-theme");const dark=saved?saved==="dark":matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",dark)},[]);return <>{children}</>}
