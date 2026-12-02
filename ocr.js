
/**
 * 모두의 약설명 - OCR 엔진
 * 한국어 + 영어 인식
 * 초기화 중복 방지 및 이미지 전처리 적용
 */

class OCREngine {
  constructor() {
    this.worker = null;
    this.workerPromise = null;
    this.progressCallback = null;
  }

  async initWorker(onProgress) {
    if (this.worker) return this.worker;

    if (onProgress) {
      this.progressCallback = onProgress;
    }

    // 초기화가 진행 중이면 기존 Promise를 기다림
    if (!this.workerPromise) {
      this.workerPromise = (async () => {
        if (
          typeof Tesseract === "undefined" ||
          typeof Tesseract.createWorker !== "function"
        ) {
          throw new Error(
            "Tesseract.js 라이브러리를 불러오지 못했습니다."
          );
        }

        const worker = await Tesseract.createWorker(
          ["kor", "eng"],
          1,
          {
            logger: (message) => {
              if (typeof this.progressCallback === "function") {
                this.progressCallback(message);
              }
            }
          }
        );

        this.worker = worker;
        return worker;

      })().catch((error) => {
        this.worker = null;
        this.workerPromise = null;
        throw error;
      });
    }

    return await this.workerPromise;
  }

  // 이미지 불러오기
  async loadImage(source) {
    if (source instanceof HTMLCanvasElement) {
      return source;
    }

    if (
      source instanceof HTMLImageElement &&
      source.complete &&
      source.naturalWidth > 0
    ) {
      return source;
    }

    const image =
      source instanceof HTMLImageElement
        ? source
        : new Image();

    image.decoding = "async";

    await new Promise((resolve, reject) => {
      image.onload = resolve;

      image.onerror = () => {
        reject(
          new Error("이미지를 불러오지 못했습니다.")
        );
      };

      if (!(source instanceof HTMLImageElement)) {
        image.src = source;
      }
    });

    return image;
  }

  // 이미지 전처리
  async preprocessImage(source) {
    const image = await this.loadImage(source);

    const originalWidth =
      image.naturalWidth || image.width;

    const originalHeight =
      image.naturalHeight || image.height;

    if (!originalWidth || !originalHeight) {
      throw new Error("이미지 크기를 확인할 수 없습니다.");
    }

    // 작은 이미지는 확대하고 너무 큰 이미지는 축소
    const scale = Math.min(
      2,
      2200 / Math.max(originalWidth, originalHeight)
    );

    const canvas = document.createElement("canvas");

    canvas.width = Math.max(
      1,
      Math.round(originalWidth * scale)
    );

    canvas.height = Math.max(
      1,
      Math.round(originalHeight * scale)
    );

    const context = canvas.getContext(
      "2d",
      { willReadFrequently: true }
    );

    if (!context) {
      throw new Error("이미지 처리 공간을 만들지 못했습니다.");
    }

    // 흰색 배경 적용
    context.fillStyle = "#ffffff";

    context.fillRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    context.drawImage(
      image,
      0,
      0,
      canvas.width,
      canvas.height
    );

    // 회색조 변환 및 대비 보정
    const imageData = context.getImageData(
      0,
      0,
      canvas.width,
      canvas.height
    );

    const pixels = imageData.data;

    for (let i = 0; i < pixels.length; i += 4) {
      const gray =
        0.299 * pixels[i] +
        0.587 * pixels[i + 1] +
        0.114 * pixels[i + 2];

      const value = Math.max(
        0,
        Math.min(255, (gray - 128) * 1.2 + 128)
      );

      pixels[i] = value;
      pixels[i + 1] = value;
      pixels[i + 2] = value;
      pixels[i + 3] = 255;
    }

    context.putImageData(imageData, 0, 0);

    return canvas;
  }

  // OCR 인식 실행
  async recognize(source, onProgress) {
    this.progressCallback = onProgress || null;

    try {
      const worker = await this.initWorker(onProgress);

      if (onProgress) {
        this.progressCallback = onProgress;
      }

      // 전처리된 이미지로 인식
      const processedImage =
        await this.preprocessImage(source);

      const result = await worker.recognize(
        processedImage
      );

      const text = (
        result.data.text || ""
      ).trim();

      return {
        rawText: text,

        confidence:
          result.data.confidence ?? 0,

        lines: result.data.lines
          ? result.data.lines
              .map(line => line.text.trim())
              .filter(Boolean)
          : [],

        parsedMedicines:
          this.extractMedicineCandidates(text)
      };

    } catch (error) {
      console.error("OCR 인식 실패:", error);
      throw error;

    } finally {
      this.progressCallback = null;
    }
  }

  // 의약품 데이터베이스와 비교
  extractMedicineCandidates(text) {
    if (
      !text ||
      typeof MEDICINE_DATABASE === "undefined"
    ) {
      return [];
    }

    return MEDICINE_DATABASE.filter((medicine) => {
      if (!medicine || !medicine.itemName) {
        return false;
      }

      const coreName = medicine.itemName
        .split("(")[0]
        .replace(
          /[0-9]|정|캡슐|밀리그람|액|연고/g,
          ""
        )
        .trim();

      return (
        (coreName.length >= 2 &&
          text.includes(coreName)) ||
        text.includes(medicine.itemName)
      );
    });
  }

  // OCR 엔진 종료
  async terminate() {
    if (this.worker) {
      await this.worker.terminate();
    }

    this.worker = null;
    this.workerPromise = null;
    this.progressCallback = null;
  }
}

// 브라우저 전역 객체 등록
if (typeof window !== "undefined") {
  window.OCREngine = new OCREngine();
}
