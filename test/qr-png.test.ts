/**
 * QR/PNG 编码器搬迁的回归锁。
 *
 * golden 值在搬迁**之前**由旧 `renderQrPng`（qqbot-host.ts 内联实现）实跑
 * 固化：固定输入的 sha256 / 长度 / 前后 64 字符。搬迁后断言新纯函数
 * `encodeQrPng` 与旧实现的输出逐字节一致，宿主薄包装也走同一实现。
 */
import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { QR_DATA_URL_PREFIX, isQrDataUrl } from "../shared/messages.js";
import { encodeQrPng } from "../src/qq/qqbot/qr-png.js";
import { renderQrPng } from "../src/panel/qqbot-host.js";

const LONG_URL = `https://q.qq.com/qqbot/openclaw/connect.html?task_id=${"x".repeat(60)}&source=iflow-harness&_wv=2`;

/** 搬迁前实测的基线；width 从 IHDR 读出的像素边长。 */
const GOLDEN = [
  {
    content: "https://example.com/bind?token=abc123",
    sha256: "08a5c73a8b0debec2176be916dd66701d0bc4e9b3a22bd77d649e6a2c05e3d8d",
    length: 430,
    b64Length: 408,
    head: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAJQAAACUAQAAAABdRz",
    tail: "a8wz7EpDCj7Agqtt15oZHlcAmo2c2fIv9efZB9x5DoLwuYchAAAAAElFTkSuQmCC",
    width: 148,
  },
  {
    content: "hi",
    sha256: "dc62ffdf1c3d834b1845410850053c2c722134cdab44dadca0e67084bd2fbda4",
    length: 298,
    b64Length: 276,
    head: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHQAAAB0AQAAAAB84S",
    tail: "3pqquHaGicd7sPJsHfmWTj3xXOjK336ff9ovIECSAXdQ/YgAAAAASUVORK5CYII=",
    width: 116,
  },
  {
    content: LONG_URL,
    sha256: "0b4517dbdba48fb73507ee04556d291e5ff20645febe6b3b63ab2770efec271d",
    length: 790,
    b64Length: 768,
    head: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAANQAAADUAQAAAADMpT",
    tail: "Ff3y+gW2O6jfn1lJXVB6qbO72afrx76A/QEhW1xMnmWaRAAAAABJRU5ErkJggg==",
    width: 212,
  },
] as const;

function pngBytes(dataUrl: string): Buffer {
  expect(dataUrl.startsWith(QR_DATA_URL_PREFIX)).toBe(true);
  return Buffer.from(dataUrl.slice(QR_DATA_URL_PREFIX.length), "base64");
}

describe("qqbot QR/PNG 编码器（从 qqbot-host 抽离）", () => {
  it("golden: 固定输入输出与搬迁前内联实现逐字节一致", async () => {
    for (const g of GOLDEN) {
      const out = encodeQrPng(g.content);
      expect(createHash("sha256").update(out).digest("hex")).toBe(g.sha256);
      expect(out.length).toBe(g.length);
      expect(out.slice(QR_DATA_URL_PREFIX.length).length).toBe(g.b64Length);
      expect(out.startsWith(g.head)).toBe(true);
      expect(out.endsWith(g.tail)).toBe(true);
      // 宿主的 async 薄包装必须委托给同一实现，不能悄悄改渲染。
      await expect(renderQrPng(g.content)).resolves.toBe(out);
    }
  });

  it("PNG 魔数、IHDR 尺寸/位深/颜色类型与 IEND 都符合旧输出", () => {
    for (const g of GOLDEN) {
      const png = pngBytes(encodeQrPng(g.content));
      expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(png.readUInt32BE(8)).toBe(13); // IHDR 数据长度
      expect(png.subarray(12, 16).toString("ascii")).toBe("IHDR");
      expect(png.readUInt32BE(16)).toBe(g.width);
      expect(png.readUInt32BE(20)).toBe(g.width); // 正方形
      expect(png[24]).toBe(1); // bit depth 1
      expect(png[25]).toBe(0); // color type: grayscale
      expect(png[26]).toBe(0); // compression 0
      expect(png[27]).toBe(0); // filter 0
      expect(png[28]).toBe(0); // interlace 0
      const tail = png.subarray(-12);
      expect(tail.readUInt32BE(0)).toBe(0);
      expect(tail.subarray(4, 8).toString("ascii")).toBe("IEND");
      expect(tail.subarray(8).toString("hex")).toBe("ae426082");
      expect(isQrDataUrl(encodeQrPng(g.content))).toBe(true);
    }
  });

  it("纯函数：同输入同输出，不同内容不同输出", () => {
    const first = encodeQrPng("https://example.com/bind?token=abc123");
    expect(encodeQrPng("https://example.com/bind?token=abc123")).toBe(first);
    expect(encodeQrPng("https://example.com/bind?token=abc124")).not.toBe(first);
  });

  it("边界：空串报错、正好装满 v20 可用、再多一个字节报错", async () => {
    expect(() => encodeQrPng("")).toThrow(/为空/);
    await expect(renderQrPng("")).rejects.toThrow(/为空/);

    // ECC-L v20 数据码字 861 → 4 + 16 + 8n <= 861*8，最大 n=858。
    expect(() => encodeQrPng("x".repeat(858))).not.toThrow();
    expect(() => encodeQrPng("x".repeat(859))).toThrow(/过长/);
    await expect(renderQrPng("x".repeat(3000))).rejects.toThrow(/过长/);
  });
});
