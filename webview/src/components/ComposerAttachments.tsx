import { FileText, Image as ImageIcon, Loader2, X } from "lucide-react";
import { t } from "../i18n";
import { ICON_INLINE, IconButton, TextInput } from "./ui";

/** One attached image (base64, no data: prefix). */
export interface ImageAttachment {
  data: string;
  mimeType: string;
  /**
   * 用户为这张图写的单行说明（多模态方案 C）。随 `sendPrompt.imageCaptions`
   * 发给宿主，写进转录并进入模型可见的图片清单；空/缺失表示无说明。
   */
  caption?: string;
}

export interface ComposerAttachmentsProps {
  attachments: Array<{ id: number; name: string; path: string }>;
  staging: Array<{ id: number; name: string }>;
  onRemoveAttachment: (id: number) => void;
}

/**
 * Non-image attachment chips plus staging placeholders — the row above the
 * context cards. Pure presentation; all state and callbacks live in Composer.
 */
export function ComposerAttachments({
  attachments,
  staging,
  onRemoveAttachment,
}: ComposerAttachmentsProps) {
  return (
    <>
      {/* non-image attachment chips + rejected-file note */}
      {(attachments.length > 0 || staging.length > 0) && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {staging.map((f) => (
            <span
              key={`stage-${f.id}`}
              className="card-lift inline-flex max-w-[min(260px,100%)] items-center gap-1 rounded-lg border border-dashed border-border bg-surface/80 px-1.5 py-1 text-ui-caption text-muted-foreground shadow-card"
              title={f.name}
              aria-label={t("暂存中…")}
            >
              <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
              <span className="truncate">{f.name}</span>
              <span className="shrink-0 text-ui-micro">{t("暂存中…")}</span>
            </span>
          ))}
          {attachments.map((f) => (
            <span
              key={f.id}
              className="card-lift inline-flex max-w-[min(260px,100%)] items-center gap-1 rounded-lg border border-border bg-surface/80 px-1.5 py-1 text-ui-caption text-foreground shadow-card"
              title={f.path}
            >
              <FileText className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">{f.name}</span>
              <IconButton
                icon={<X className={ICON_INLINE} />}
                label={t("移除")}
                size="sm"
                tone="danger"
                onClick={() => onRemoveAttachment(f.id)}
              />
            </span>
          ))}
        </div>
      )}
    </>
  );
}

export interface ComposerImagePreviewsProps {
  images: ImageAttachment[];
  onSetImageCaption: (index: number, caption: string) => void;
  onRemoveImage: (index: number) => void;
}

/**
 * Image previews with their optional one-line captions — the row below the
 * context cards (DOM order is part of the visual contract).
 */
export function ComposerImagePreviews({
  images,
  onSetImageCaption,
  onRemoveImage,
}: ComposerImagePreviewsProps) {
  return (
    <>
      {images.length > 0 && (
        <div className="mb-2 flex flex-col gap-1.5">
          {images.map((img, i) => (
            <div key={i} className="flex items-center gap-2">
              <span
                className="relative inline-flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-md border border-border"
                title={img.mimeType}
              >
                {img.data ? (
                  <img src={`data:${img.mimeType};base64,${img.data}`} alt="" className="size-full object-cover" />
                ) : (
                  <ImageIcon className="size-4 text-muted-foreground" />
                )}
                <button
                  className="absolute right-0 top-0 flex size-6 items-center justify-center rounded-bl-lg bg-black/55 text-white transition-colors hover:bg-black/75"
                  title={t("移除")}
                  aria-label={t("移除")}
                  onClick={() => onRemoveImage(i)}
                >
                  <X className="size-3.5" />
                </button>
              </span>
              {/* 说明是可选的单行文本；与图片同序号，发送时按顺序成为模型
                  看到的「第 N 张图是什么」清单。 */}
              <TextInput
                dense
                className="min-w-0 flex-1"
                value={img.caption ?? ""}
                onChange={(event) => onSetImageCaption(i, event.target.value)}
                placeholder={t("图片说明（可选，例如：报错弹窗）")}
                aria-label={t("第 {0} 张图片的说明", i + 1)}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}