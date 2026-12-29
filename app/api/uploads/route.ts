import { NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { createClient } from "@/lib/supabase/server";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_SIZE = 512 * 1024; // 512KB

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  // only logged-in people can upload
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Please log in.", 401);

  const form = await req.formData();
  const file = form.get("file") as File | null;

  if (!file) return fail("No file");
  if (!TYPES.includes(file.type) || file.size > MAX_SIZE) {
        return fail("Use a PNG, JPG or WEBP under 512KB");
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const url = await new Promise<string>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder: "localspace" }, (error, result) => {
          if (error || !result) return reject(error);
          resolve(result.secure_url);
        })
        .end(buffer);
    });
    return NextResponse.json({ url });
  } catch (error) {
    console.error("UPLOAD ERROR:", error);
    return fail("Upload failed. Try again.", 500);
  }
}