"use client";

import Image from "next/image";
import { useEffect, useMemo } from "react";

export function SpecialAchievementBlobImage({blob,alt,className="",sizes="160px"}:{blob:Blob;alt:string;className?:string;sizes?:string}) {
  const source=useMemo(()=>URL.createObjectURL(blob),[blob]);
  useEffect(()=>()=>URL.revokeObjectURL(source),[source]);
  return <Image className={className} src={source} alt={alt} width={1024} height={1024} sizes={sizes} unoptimized/>;
}
