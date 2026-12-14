"use client";

import React, { useState } from "react";
import { Stethoscope } from "lucide-react";

export function DoctorAvatar({
  src,
  name,
  pulsing = false,
  sizeClass = "h-20 w-20",
}: {
  src: string;
  name: string;
  pulsing?: boolean;
  sizeClass?: string;
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="relative inline-flex items-center justify-center">
      {pulsing && (
        <span
          className={`absolute inset-0 rounded-full bg-emerald-400/50 animate-ping`}
          aria-hidden="true"
        />
      )}
      <div
        className={`relative overflow-hidden rounded-full border-2 bg-gradient-to-br from-blue-50 to-emerald-50 ${
          pulsing ? "border-emerald-500 ring-4 ring-emerald-200" : "border-slate-200"
        } ${sizeClass}`}
      >
        {!imgError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={name}
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-blue-600">
            <Stethoscope className="h-8 w-8" />
          </div>
        )}
      </div>
    </div>
  );
}
