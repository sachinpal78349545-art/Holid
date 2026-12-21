import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
import { uploadToCloudinary } from "./cloudinary";

// ✅ असली Firebase config (chalotalk-67106) — env vars की ज़रूरत नहीं
const firebaseConfig = {
  apiKey: "AIzaSyACJvjNecVmc-ooULC99pjlu6slWiQz_3o",
  authDomain: "chalotalk-67106.firebaseapp.com",
  databaseURL: "https://chalotalk-67106-default-rtdb.firebaseio.com",
  projectId: "chalotalk-67106",
  storageBucket: "chalotalk-67106.firebasestorage.app",
  messagingSenderId: "767922030084",
  appId: "1:767922030084:web:f8f1664a9685832faf5751",
  measurementId: "G-QV3K0F55YZ",
};

export const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);

export let analytics: Analytics | null = null;
if (typeof window !== "undefined") {
  isSupported()
    .then(supported => {
      if (supported) analytics = getAnalytics(app);
    })
    .catch(error => {
      console.warn("[Firebase] Analytics unavailable:", error);
    });
}

export interface UploadResult {
  url: string;
}

export async function directUpload(
  fileOrBlob: File | Blob,
  _path: string,
  _contentType?: string,
  onProgress?: (pct: number) => void,
): Promise<UploadResult> {
  const sizeKB = ((fileOrBlob.size || 0) / 1024).toFixed(1);
  console.log("[Upload] Cloudinary upload | size:", sizeKB, "KB");
  const url = await uploadToCloudinary(fileOrBlob, onProgress);
  console.log("[Upload] Cloudinary URL:", url.substring(0, 100));
  return { url };
}

export const uploadWithAppCheck = directUpload;

const storageRefs = new Map<string, string>();

export const storage = {
  ref: (path: string) => ({
    async uploadBytes(file: File): Promise<{ ref: { toString: () => string }; metadata: { fullPath: string } }> {
      const { url } = await directUpload(file, path);
      storageRefs.set(path, url);
      return {
        ref: { toString: () => path },
        metadata: { fullPath: path },
      };
    },
    async getDownloadURL(): Promise<string> {
      const url = storageRefs.get(path);
      if (url) return url;
      throw new Error(`No URL found for path: ${path}. Upload first.`);
    },
    toString: () => path,
  }),
};
