"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Loader2, Paperclip, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/primitives";

export interface UploadedFileResult {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  url: string;
}

interface MediaUploaderProps {
  folder:
    | "profiles"
    | "journal"
    | "albums"
    | "notes"
    | "gifts"
    | "capsules"
    | "places"
    | "memories"
    | "general";
  accept?: string;
  multiple?: boolean;
  label?: string;
  onUploaded: (files: UploadedFileResult[]) => void;
  existingUrls?: string[];
  onRemoveUrl?: (url: string) => void;
}

export function MediaUploader({
  folder,
  accept = "image/jpeg,image/png,image/webp,image/gif,image/avif",
  multiple = false,
  label = "Tải ảnh lên",
  onUploaded,
  existingUrls = [],
  onRemoveUrl,
}: MediaUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const uploadSingleFile = (file: File): Promise<UploadedFileResult> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", folder);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          setProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const json = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300 && json.ok) {
            resolve(json as UploadedFileResult);
          } else {
            reject(new Error(json.error || "Upload failed."));
          }
        } catch {
          reject(new Error("Unexpected response from upload server."));
        }
      };

      xhr.onerror = () => reject(new Error("Network error while uploading."));
      xhr.open("POST", "/api/storage/upload");
      xhr.send(formData);
    });

  const handleFilesSelected = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    setUploading(true);
    setProgress(5);
    const results: UploadedFileResult[] = [];

    try {
      const files = Array.from(fileList);
      for (let i = 0; i < files.length; i++) {
        const res = await uploadSingleFile(files[i]);
        results.push(res);
      }
      onUploaded(results);
      toast.success(
        files.length > 1
          ? `Đã tải lên ${files.length} tệp thành công.`
          : "Đã tải tệp lên thành công."
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể tải tệp lên."
      );
    } finally {
      setUploading(false);
      setProgress(0);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  const isAttachmentMode = accept.includes("pdf");

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={handleFilesSelected}
        className="hidden"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <Loader2 className="animate-spin" />
          ) : isAttachmentMode ? (
            <Paperclip />
          ) : (
            <ImagePlus />
          )}
          <span>{uploading ? `Đang tải (${progress}%)...` : label}</span>
        </Button>
        <span className="text-xs text-muted-foreground flex items-center gap-1">
          <UploadCloud className="size-3.5" />
          Tối đa 15MB
        </span>
      </div>

      {uploading && <Progress value={progress} className="h-2" />}

      {existingUrls.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {existingUrls.map((url) => (
            <div
              key={url}
              className="group relative aspect-square overflow-hidden rounded-xl border border-border bg-secondary/40"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt="Uploaded media"
                loading="lazy"
                className="size-full object-cover"
              />
              {onRemoveUrl && (
                <button
                  type="button"
                  onClick={() => onRemoveUrl(url)}
                  className="absolute right-1.5 top-1.5 rounded-lg bg-foreground/75 p-1 text-white opacity-90 transition-opacity hover:bg-destructive cursor-pointer"
                  title="Remove"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
